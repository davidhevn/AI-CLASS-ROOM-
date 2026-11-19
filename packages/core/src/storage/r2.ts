import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { StorageProvider, UploadInput, UploadResult } from "./types";

const accountId = process.env.R2_ACCOUNT_ID;
const accessKeyId = process.env.R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
const bucket = process.env.R2_BUCKET;
const publicBase = process.env.R2_PUBLIC_BASE_URL;

function requireR2Config() {
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error(
      "R2 is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET.",
    );
  }
  return { accountId, accessKeyId, secretAccessKey, bucket };
}

function client(requestChecksumCalculation?: "WHEN_REQUIRED") {
  const cfg = requireR2Config();
  const localEndpoint = process.env.QA_R2_ENDPOINT;
  if (localEndpoint) {
    const url = new URL(localEndpoint);
    if (
      process.env.VERCEL ||
      url.protocol !== "http:" ||
      url.hostname !== "127.0.0.1" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      throw new Error("QA R2 endpoint must be isolated on loopback");
    }
  }
  return new S3Client({
    forcePathStyle: Boolean(localEndpoint),
    region: "auto",
    requestChecksumCalculation,
    endpoint:
      localEndpoint ?? `https://${cfg.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
  });
}

/**
 * Create a short-lived upload URL for the isolated renderer. This is kept
 * separate from StorageProvider because the renderer pipeline deliberately
 * requires R2; local and Supabase storage must never be treated as a render
 * target by accident.
 */
export async function getR2PresignedPutUrl(
  key: string,
  contentType: string,
  expiresInSeconds = 60 * 30,
): Promise<string> {
  const cfg = requireR2Config();
  return getSignedUrl(
    client("WHEN_REQUIRED"),
    new PutObjectCommand({
      Bucket: cfg.bucket,
      Key: key,
      ContentType: contentType,
    }),
    { expiresIn: expiresInSeconds },
  );
}

export function isPrivateR2Configured(): boolean {
  return Boolean(
    accountId && accessKeyId && secretAccessKey && bucket && !publicBase,
  );
}

export function signSourceUpload(key: string, size: number): Promise<string> {
  const cfg = requireR2Config();
  return getSignedUrl(
    client("WHEN_REQUIRED"),
    new PutObjectCommand({
      Bucket: cfg.bucket,
      Key: key,
      ContentLength: size,
      IfNoneMatch: "*",
    }),
    {
      expiresIn: 300,
      signableHeaders: new Set(["content-length", "if-none-match"]),
    },
  );
}

/**
 * Create a private, browser-downloadable URL without proxying large videos
 * through the application server. The disposition is signed as part of the
 * request, so clients cannot turn arbitrary objects into forced downloads.
 */
export async function getR2PresignedDownloadUrl(
  key: string,
  fileName: string,
  expiresInSeconds = 60 * 5,
): Promise<string> {
  const cfg = requireR2Config();
  const fallbackName = fileName.replace(/[^\x20-\x7e]|["\\]/g, "_");
  const encodedName = encodeURIComponent(
    Buffer.from(fileName).toString("utf8"),
  ).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16)}`);
  return getSignedUrl(
    client(),
    new GetObjectCommand({
      Bucket: cfg.bucket,
      Key: key,
      ResponseContentDisposition: `attachment; filename="${fallbackName}"; filename*=UTF-8''${encodedName}`,
    }),
    { expiresIn: expiresInSeconds },
  );
}

export const r2Provider: StorageProvider = {
  name: "r2",
  async upload(input: UploadInput): Promise<UploadResult> {
    const cfg = requireR2Config();
    const body =
      input.body instanceof Blob
        ? Buffer.from(await input.body.arrayBuffer())
        : (input.body as Buffer | Uint8Array);
    await client().send(
      new PutObjectCommand({
        Bucket: cfg.bucket,
        Key: input.key,
        Body: body,
        ContentType: input.contentType,
      }),
    );
    const url = publicBase
      ? `${publicBase.replace(/\/$/, "")}/${input.key}`
      : await this.getSignedUrl(input.key);
    return { key: input.key, url, provider: "r2" };
  },
  async read(key) {
    const cfg = requireR2Config();
    const res = await client().send(
      new GetObjectCommand({ Bucket: cfg.bucket, Key: key }),
    );
    if (!res.Body) throw new Error(`R2 object ${key} has no body`);
    const chunks: Uint8Array[] = [];
    // @ts-expect-error AWS SDK v3 streams: Body is a Web ReadableStream
    for await (const c of res.Body) chunks.push(c as Uint8Array);
    const body = Buffer.concat(chunks.map((c) => Buffer.from(c)));
    return { body, contentType: res.ContentType };
  },
  async getSignedUrl(key, expiresInSeconds = 60 * 60) {
    const cfg = requireR2Config();
    return getSignedUrl(
      client(),
      new GetObjectCommand({ Bucket: cfg.bucket, Key: key }),
      { expiresIn: expiresInSeconds },
    );
  },
  async delete(key) {
    const cfg = requireR2Config();
    await client().send(
      new DeleteObjectCommand({ Bucket: cfg.bucket, Key: key }),
    );
  },
};
