"""Local GPU adapter. Run with the existing MuseTalk Python interpreter."""
from datetime import datetime, timezone
import hashlib
import hmac
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import threading
import time
import uuid
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = Path(os.environ["MUSETALK_ROOT"]).resolve(strict=True)
SECRET = os.environ["MUSETALK_WORKER_SECRET"]
QA_AVATAR = os.environ.get("MUSETALK_QA_AVATAR")
AVATAR = Path(QA_AVATAR).resolve() if QA_AVATAR else None
FFMPEG = ROOT / "qa-bin" / "ffmpeg.exe"
MAX_IMAGE_BYTES = 10 * 1024 * 1024
MAX_AUDIO_BYTES = 50 * 1024 * 1024
GPU = threading.Lock()
ATOMIC_AUTH = os.environ.get("VIDEO_AVATAR_ATOMIC_AUTH") == "true"
CLAIM_URL = os.environ.get("MUSETALK_CLAIM_URL")
CLAIM_SECRET = os.environ.get("VIDEO_AVATAR_CLAIM_SECRET", "")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def authorization_request(data):
    if not CLAIM_URL or len(CLAIM_SECRET) < 32:
        raise ValueError("Claim unavailable")
    body = json.dumps(data, separators=(",", ":")).encode()
    timestamp = str(time.time_ns() // 1_000_000)
    signature = hmac.new(CLAIM_SECRET.encode(), timestamp.encode() + b"." + body, hashlib.sha256).hexdigest()
    request = Request(CLAIM_URL, data=body, headers={
        "Content-Type": "application/json",
        "X-AI-Classroom-Timestamp": timestamp,
        "X-AI-Classroom-Signature": "v1=" + signature,
    })
    with build_opener(NoRedirect()).open(request, timeout=8) as response:
        return json.loads(response.read(2048)) if response.status != 204 else {}


ARTIFACT_ROOT = Path(os.environ.get("MUSETALK_ARTIFACT_ROOT", str(ROOT / "claim-artifacts")))
FFPROBE = os.environ.get("MUSETALK_FFPROBE", str(FFMPEG.with_name("ffprobe.exe")))
MAX_ARTIFACT_BYTES = 128 * 1024 * 1024


def verify_artifact(path):
    if not 0 < path.stat().st_size <= MAX_ARTIFACT_BYTES:
        raise ValueError("Invalid artifact size")
    probe = subprocess.run([FFPROBE, "-v", "error", "-show_streams", "-of", "json", str(path)],
                           capture_output=True, check=True, timeout=20)
    streams = json.loads(probe.stdout)["streams"]
    codecs = {(stream.get("codec_type"), stream.get("codec_name")) for stream in streams
              if math.isfinite(float(stream.get("duration") or 0))
              and float(stream.get("duration") or 0) > 0}
    if not {("video", "h264"), ("audio", "aac")} <= codecs:
        raise ValueError("Artifact streams missing or invalid")


def validate_completion(event, job, claim):
    if (event.get("outputId") != job or event.get("claimId") != claim
            or event.get("action") != "event" or event.get("state") != "SUCCEEDED"
            or event.get("exitCode") != 0):
        raise ValueError("Artifact completion binding mismatch")
    for field in ("outputId", "claimId", "executionId", "assetId"):
        uuid.UUID(event[field])
    if (not isinstance(event.get("version"), int) or event["version"] < 1
            or len(event.get("sha256", "")) != 64
            or any(c not in "0123456789abcdef" for c in event["sha256"])):
        raise ValueError("Invalid asset binding")


def persist_artifact(output, job, claim, completion=None):
    # The durable binding is mandatory: a bare MP4 cannot establish provenance.
    if not completion:
        raise ValueError("Artifact completion binding is required")
    validate_completion(completion, job, claim)
    verify_artifact(output)
    target = ARTIFACT_ROOT / job / (claim + ".mp4")
    target.parent.mkdir(parents=True, exist_ok=True)
    record = target.with_suffix(".json")
    # Exclusive reservation also prevents a second execution overwriting metadata.
    reservation = target.with_suffix(".lock")
    with reservation.open("x", encoding="utf-8") as lock:
        lock.write(completion["executionId"])
        lock.flush()
        os.fsync(lock.fileno())
    temporary = target.with_suffix(".tmp")
    pending_record = record.with_suffix(".json.tmp")
    try:
        if target.exists() or record.exists():
            raise ValueError("Artifact already exists for this claim")
        with output.open("rb") as source, temporary.open("xb") as destination:
            shutil.copyfileobj(source, destination)
            destination.flush()
            os.fsync(destination.fileno())
        digest = hashlib.sha256(temporary.read_bytes()).hexdigest()
        with pending_record.open("x", encoding="utf-8") as pending:
            json.dump({**completion, "artifactSha256": digest}, pending)
            pending.flush()
            os.fsync(pending.fileno())
        os.replace(pending_record, record)
        os.replace(temporary, target)
    finally:
        temporary.unlink(missing_ok=True)
        pending_record.unlink(missing_ok=True)
        reservation.unlink(missing_ok=True)
    return target, digest


def replay_artifact_completion(artifact, job, claim, payload):
    record = artifact.with_suffix(".json")
    if not record.exists():
        raise ValueError("Artifact provenance missing; reconciliation required")
    event = json.loads(record.read_text(encoding="utf-8"))
    validate_completion(event, job, claim)
    if event["artifactSha256"] != hashlib.sha256(payload).hexdigest():
        raise ValueError("Artifact checksum mismatch")
    verify_artifact(artifact)
    authorization_request(event)
    # Keep immutable provenance for all subsequent authenticated recovery reads.


JOBS = {}


def run_async_inference(job, image, audio, started):
    def stage(name):
        print(json.dumps({"job": job, "stage": name, "utc": datetime.now(timezone.utc).isoformat(), "elapsedMs": round((time.monotonic() - started) * 1000)}), flush=True)

    try:
        stage("async_inference_started")
        with tempfile.TemporaryDirectory(prefix="qa-job-", dir=ROOT) as tmp:
            work = Path(tmp)
            (work / "audio.wav").write_bytes(audio)
            if image:
                from io import BytesIO
                from PIL import Image
                with Image.open(BytesIO(image)) as portrait:
                    rgb = portrait.convert("RGB")
                    w, h = rgb.size
                    max_dim = 960
                    if max(w, h) > max_dim:
                        scale = max_dim / max(w, h)
                        w, h = int(w * scale), int(h * scale)
                    w = max(2, w - (w % 2))
                    h = max(2, h - (h % 2))
                    if (w, h) != rgb.size:
                        rgb = rgb.resize((w, h), Image.Resampling.LANCZOS)
                    rgb.save(work / "avatar.png")
            else:
                shutil.copyfile(AVATAR, work / "avatar.png")

            config = {
                "lecture": {
                    "video_path": (work / "avatar.png").relative_to(ROOT).as_posix(),
                    "audio_path": (work / "audio.wav").relative_to(ROOT).as_posix(),
                }
            }
            (work / "task.json").write_text(json.dumps(config), encoding="utf-8")
            result = work / "results"
            command = [
                os.sys.executable, "-m", "scripts.inference",
                "--ffmpeg_path", str(FFMPEG.parent),
                "--inference_config", str(work / "task.json"),
                "--result_dir", result.relative_to(ROOT).as_posix(),
                "--unet_model_path", "models/musetalkV15/unet.pth",
                "--unet_config", "models/musetalkV15/musetalk.json",
                "--version", "v15", "--batch_size", "4", "--use_float16",
            ]
            stage("subprocess_start")
            with (work / "inference.log").open("wb") as log:
                child = subprocess.Popen(
                    command, cwd=ROOT, env={**os.environ, "PYTHONUTF8": "1"},
                    stdout=log, stderr=subprocess.STDOUT,
                )
                stage(f"subprocess_pid_{child.pid}")
                deadline = time.monotonic() + 2400
                while child.poll() is None:
                    remaining = deadline - time.monotonic()
                    if remaining <= 0:
                        child.kill()
                        raise subprocess.TimeoutExpired(command, 2400)
                    try:
                        child.wait(timeout=min(10, remaining))
                    except subprocess.TimeoutExpired:
                        continue
                exit_code = child.returncode
            stage(f"subprocess_exit_{exit_code}")
            output = result / "v15" / "avatar_audio.mp4"
            if exit_code or not output.is_file() or not output.stat().st_size:
                stage("failed")
                JOBS[job] = {"status": "failed", "error": f"inference_failed_exit_{exit_code}"}
                return

            artifact_target = ARTIFACT_ROOT / (job + ".mp4")
            artifact_target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(output, artifact_target)
            stage("output_verified")
            JOBS[job] = {"status": "ready", "path": artifact_target}
    except Exception as e:
        stage(f"exception_{type(e).__name__}")
        JOBS[job] = {"status": "failed", "error": str(e)}
    finally:
        GPU.release()
        stage("gpu_lock_released")


class Handler(BaseHTTPRequestHandler):
    def respond(self, status, payload, mime="application/json", claim_id=None):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(payload)))
        if claim_id:
            self.send_header("X-AI-Classroom-Claim", claim_id)
        self.end_headers()
        self.wfile.write(payload)

    def authorized(self):
        return hmac.compare_digest(self.headers.get("Authorization", ""), "Bearer " + SECRET)

    def do_GET(self):
        if not self.authorized():
            self.respond(401, b'{"error":"unauthorized"}')
            return
        parts = urlsplit(self.path).path.split("/")
        if len(parts) >= 4 and parts[1:3] == ["v1", "jobs"]:
            job = parts[3]
            job_info = JOBS.get(job)
            if not job_info:
                self.respond(404, b'{"error":"job_not_found"}')
                return
            if len(parts) == 4:
                payload = json.dumps({"job": job, "status": job_info["status"]}).encode()
                self.respond(200, payload, "application/json")
                return
            if len(parts) == 5 and parts[4] == "result":
                if job_info["status"] != "ready" or "path" not in job_info:
                    self.respond(409, b'{"error":"job_not_ready"}')
                    return
                p = job_info["path"]
                data = p.read_bytes()
                self.respond(200, data, "video/mp4")
                return
        if len(parts) == 5 and parts[1:3] == ["v1", "artifacts"]:
            try:
                job, claim = (str(uuid.UUID(value)) for value in parts[3:])
                artifact = ARTIFACT_ROOT / job / (claim + ".mp4")
                if not 0 < artifact.stat().st_size <= MAX_ARTIFACT_BYTES:
                    raise ValueError("Invalid artifact size")
                payload = artifact.read_bytes()
                replay_artifact_completion(artifact, job, claim, payload)
            except (ValueError, OSError, KeyError, subprocess.SubprocessError):
                self.respond(404, b'{"error":"artifact_unavailable"}')
                return
            self.respond(200, payload, "video/mp4", claim)
            return
        if self.path != "/health":
            self.respond(404, b'{"error":"not_found"}')
            return
        self.respond(200, b'{"status":"available"}')

    def do_POST(self):
        if not self.authorized():
            self.respond(401, b'{"error":"unauthorized"}')
            return
        if urlsplit(self.path).path != "/v1/render":
            self.respond(404, b'{"error":"not_found"}')
            return
        content_type = self.headers.get_content_type()
        if content_type not in ("audio/wav", "application/octet-stream"):
            self.respond(415, b'{"error":"expected_wav"}')
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            image_size = int(self.headers.get("X-AI-Classroom-Image-Size", "0"))
        except ValueError:
            length = image_size = 0
        if content_type == "application/octet-stream" and not 1 <= image_size <= MAX_IMAGE_BYTES:
            self.respond(422, b'{"error":"invalid_image_size"}')
            return
        if content_type == "audio/wav" and (image_size or not AVATAR):
            self.respond(422, b'{"error":"avatar_required"}')
            return
        if not 44 <= length - image_size <= MAX_AUDIO_BYTES:
            self.respond(413, b'{"error":"invalid_size"}')
            return
        if not GPU.acquire(blocking=False):
            self.respond(503, b'{"error":"gpu_busy"}')
            return
        started = time.monotonic()
        job = self.headers.get("X-AI-Classroom-Job")
        try:
            job = str(uuid.UUID(job or ""))
        except ValueError:
            job = str(uuid.uuid4())

        def stage(name):
            print(json.dumps({"job": job, "stage": name, "utc": datetime.now(timezone.utc).isoformat(), "elapsedMs": round((time.monotonic() - started) * 1000)}), flush=True)

        try:
            stage("request_received")
            stage("gpu_lock_acquired")
            self.connection.settimeout(15)
            image = self.rfile.read(image_size)
            audio = self.rfile.read(length - image_size)
            if len(image) != image_size or len(audio) != length - image_size or audio[:4] != b"RIFF" or audio[8:12] != b"WAVE":
                GPU.release()
                self.respond(422, b'{"error":"invalid_wav"}')
                return

            JOBS[job] = {"status": "processing", "started": time.time()}
            thread = threading.Thread(target=run_async_inference, args=(job, image, audio, started), daemon=True)
            thread.start()
            stage("async_job_dispatched")
            self.respond(202, json.dumps({"job": job, "status": "processing"}).encode(), "application/json")
        except Exception as e:
            GPU.release()
            self.respond(500, json.dumps({"error": str(e)}).encode())


if __name__ == "__main__":
    if len(SECRET) < 32:
        raise ValueError("MUSETALK_WORKER_SECRET must contain at least 32 characters")
    if AVATAR is not None and (not AVATAR.is_file() or AVATAR.suffix.lower() != ".png"):
        raise ValueError("MUSETALK_QA_AVATAR must be an authorized local PNG")
    ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("MUSETALK_PORT", "8765"))), Handler).serve_forever()


