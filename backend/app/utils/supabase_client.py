"""InsForge REST adapter preserving the existing Supabase-style call surface."""

from __future__ import annotations

from dataclasses import dataclass
from types import SimpleNamespace
from typing import Any
from urllib.parse import quote

import httpx

from app.config import get_settings

@dataclass
class APIResult:
    data: Any
    count: int | None = None


class InsForgeError(RuntimeError):
    """Raised when the InsForge API rejects an operation."""


def _raise_for_status(response: httpx.Response) -> None:
    if response.is_success:
        return
    try:
        payload = response.json()
        message = payload.get("message") or payload.get("detail") or payload.get("error")
    except Exception:
        message = response.text
    raise InsForgeError(f"InsForge API {response.status_code}: {message or 'request failed'}")


class QueryBuilder:
    def __init__(self, client: "InsForgeClient", table: str):
        self.client = client
        self.table = table
        self.method = "GET"
        self.params: list[tuple[str, str]] = []
        self.payload: Any = None
        self.prefer: list[str] = []
        self.want_single = False
        self.want_count = False

    def select(self, columns: str = "*", count: str | None = None) -> "QueryBuilder":
        self.method = "GET"
        self.params.append(("select", columns))
        self.want_count = count == "exact"
        return self

    def insert(self, values: dict | list[dict]) -> "QueryBuilder":
        self.method = "POST"
        self.payload = values if isinstance(values, list) else [values]
        self.prefer.append("return=representation")
        return self

    def upsert(self, values: dict | list[dict], on_conflict: str | None = None) -> "QueryBuilder":
        self.insert(values)
        self.prefer.append("resolution=merge-duplicates")
        if on_conflict:
            self.params.append(("on_conflict", on_conflict))
        return self

    def update(self, values: dict) -> "QueryBuilder":
        self.method = "PATCH"
        self.payload = values
        self.prefer.append("return=representation")
        return self

    def delete(self) -> "QueryBuilder":
        self.method = "DELETE"
        self.prefer.append("return=representation")
        return self

    def eq(self, column: str, value: Any) -> "QueryBuilder":
        return self._filter(column, "eq", value)

    def neq(self, column: str, value: Any) -> "QueryBuilder":
        return self._filter(column, "neq", value)

    def gt(self, column: str, value: Any) -> "QueryBuilder":
        return self._filter(column, "gt", value)

    def gte(self, column: str, value: Any) -> "QueryBuilder":
        return self._filter(column, "gte", value)

    def lt(self, column: str, value: Any) -> "QueryBuilder":
        return self._filter(column, "lt", value)

    def lte(self, column: str, value: Any) -> "QueryBuilder":
        return self._filter(column, "lte", value)

    def ilike(self, column: str, value: str) -> "QueryBuilder":
        return self._filter(column, "ilike", value)

    def in_(self, column: str, values: list[Any]) -> "QueryBuilder":
        encoded = ",".join(str(value) for value in values)
        self.params.append((column, f"in.({encoded})"))
        return self

    def order(self, column: str, desc: bool = False) -> "QueryBuilder":
        self.params.append(("order", f"{column}.{'desc' if desc else 'asc'}"))
        return self

    def limit(self, value: int) -> "QueryBuilder":
        self.params.append(("limit", str(value)))
        return self

    def range(self, start: int, end: int) -> "QueryBuilder":
        self.params.extend((("offset", str(start)), ("limit", str(max(0, end - start + 1)))))
        return self

    def single(self) -> "QueryBuilder":
        self.want_single = True
        self.limit(1)
        return self

    def _filter(self, column: str, operator: str, value: Any) -> "QueryBuilder":
        if value is None:
            rendered = "null"
        elif isinstance(value, bool):
            rendered = str(value).lower()
        else:
            rendered = str(value)
        self.params.append((column, f"{operator}.{rendered}"))
        return self

    def execute(self) -> APIResult:
        headers = self.client.headers.copy()
        if self.prefer:
            headers["Prefer"] = ",".join(self.prefer)
        response = self.client.http.request(
            self.method,
            f"/api/database/records/{quote(self.table, safe='')}",
            params=self.params,
            json=self.payload,
            headers=headers,
        )
        _raise_for_status(response)
        if response.status_code == 204 or not response.content:
            data: Any = []
        else:
            data = response.json()
        if self.want_single:
            data = data[0] if isinstance(data, list) and data else None
        count_header = response.headers.get("X-Total-Count")
        count = int(count_header) if self.want_count and count_header else None
        return APIResult(data=data, count=count)


class RPCBuilder:
    def __init__(self, client: "InsForgeClient", name: str, params: dict):
        self.client = client
        self.name = name
        self.params = params

    def execute(self) -> APIResult:
        response = self.client.http.post(
            f"/api/database/rpc/{quote(self.name, safe='')}",
            json=self.params,
            headers=self.client.headers,
        )
        _raise_for_status(response)
        return APIResult(data=response.json() if response.content else None)


class StorageBucket:
    def __init__(self, client: "InsForgeClient", bucket: str):
        self.client = client
        self.bucket = bucket

    def upload(self, path: str, file: bytes, file_options: dict | None = None) -> dict:
        content_type = (file_options or {}).get("content-type", "application/octet-stream")
        response = self.client.http.put(
            f"/api/storage/buckets/{quote(self.bucket, safe='')}/objects/{quote(path, safe='/')}",
            files={"file": (path.rsplit("/", 1)[-1], file, content_type)},
            headers=self.client.headers,
        )
        _raise_for_status(response)
        return response.json()

    def create_signed_url(self, path: str, expires_in: int) -> dict:
        del expires_in  # InsForge derives private-bucket expiry server-side.
        response = self.client.http.get(
            f"/api/storage/buckets/{quote(self.bucket, safe='')}/download-strategy/objects/"
            f"{quote(path, safe='/')}",
            headers=self.client.headers,
        )
        _raise_for_status(response)
        payload = response.json()
        return {"signedURL": payload.get("url"), "signed_url": payload.get("url")}

    def remove(self, paths: list[str]) -> list[dict]:
        removed = []
        for path in paths:
            response = self.client.http.delete(
                f"/api/storage/buckets/{quote(self.bucket, safe='')}/objects/"
                f"{quote(path, safe='/')}",
                headers=self.client.headers,
            )
            _raise_for_status(response)
            removed.append({"name": path})
        return removed


class StorageClient:
    def __init__(self, client: "InsForgeClient"):
        self.client = client

    def from_(self, bucket: str) -> StorageBucket:
        return StorageBucket(self.client, bucket)


class AuthAdmin:
    def __init__(self, client: "InsForgeClient"):
        self.client = client

    def sign_out(self, token: str, scope: str = "local") -> None:
        del scope
        response = self.client.http.post(
            "/api/auth/logout",
            headers={"Authorization": f"Bearer {token}"},
        )
        _raise_for_status(response)


class AuthClient:
    def __init__(self, client: "InsForgeClient"):
        self.client = client
        self.admin = AuthAdmin(client)

    def sign_up(self, credentials: dict) -> SimpleNamespace:
        options = credentials.get("options") or {}
        metadata = options.get("data") or {}
        response = self.client.http.post(
            "/api/auth/users",
            params={"client_type": "server"},
            headers=self.client.headers,
            json={
                "email": credentials["email"],
                "password": credentials["password"],
                "name": metadata.get("full_name"),
            },
        )
        _raise_for_status(response)
        payload = response.json()
        return self._auth_response(payload)

    def sign_in_with_password(self, credentials: dict) -> SimpleNamespace:
        response = self.client.http.post(
            "/api/auth/sessions",
            params={"client_type": "server"},
            headers=self.client.headers,
            json={"email": credentials["email"], "password": credentials["password"]},
        )
        _raise_for_status(response)
        return self._auth_response(response.json())

    def get_user(self, token: str) -> SimpleNamespace:
        response = self.client.http.get(
            "/api/auth/sessions/current",
            headers={"Authorization": f"Bearer {token}"},
        )
        _raise_for_status(response)
        return SimpleNamespace(user=self._user(response.json().get("user")))

    @classmethod
    def _auth_response(cls, payload: dict) -> SimpleNamespace:
        user = cls._user(payload.get("user"))
        session = SimpleNamespace(
            access_token=payload.get("accessToken"),
            refresh_token=payload.get("refreshToken"),
        )
        return SimpleNamespace(
            user=user,
            session=session,
            require_email_verification=payload.get("requireEmailVerification", False),
        )

    @staticmethod
    def _user(payload: dict | None) -> SimpleNamespace | None:
        if not payload:
            return None
        return SimpleNamespace(
            id=payload.get("id"),
            email=payload.get("email"),
            user_metadata=payload.get("profile") or {},
        )


class InsForgeClient:
    def __init__(self, base_url: str, key: str):
        if not base_url or not key:
            raise InsForgeError("INSFORGE_URL and the required InsForge key must be configured")
        self.http = httpx.Client(base_url=base_url.rstrip("/"), timeout=60)
        self.headers = {"Authorization": f"Bearer {key}"}
        self.auth = AuthClient(self)
        self.storage = StorageClient(self)

    def table(self, name: str) -> QueryBuilder:
        return QueryBuilder(self, name)

    def rpc(self, name: str, params: dict) -> RPCBuilder:
        return RPCBuilder(self, name, params)


_supabase_client: InsForgeClient | None = None
_supabase_admin: InsForgeClient | None = None


def get_supabase() -> InsForgeClient:
    """Get the InsForge anonymous client (kept under the legacy dependency name)."""
    global _supabase_client
    if _supabase_client is None:
        settings = get_settings()
        _supabase_client = InsForgeClient(settings.INSFORGE_URL, settings.INSFORGE_ANON_KEY)
    return _supabase_client


def get_supabase_admin() -> InsForgeClient:
    """Get the InsForge project-admin client."""
    global _supabase_admin
    if _supabase_admin is None:
        settings = get_settings()
        _supabase_admin = InsForgeClient(settings.INSFORGE_URL, settings.INSFORGE_API_KEY)
    return _supabase_admin
