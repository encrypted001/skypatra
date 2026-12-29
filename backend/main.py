import asyncio
import json
import logging
import os
import re
import time
from collections import OrderedDict
from collections.abc import Awaitable, Callable
from contextlib import asynccontextmanager
from functools import lru_cache
from hashlib import sha256
from pathlib import Path
from tempfile import gettempdir
from typing import Literal

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response

@asynccontextmanager
async def lifespan(app: FastAPI):
    deadline = os.getenv("SKYPATRA_URLHAUS_CHECK_UNTIL", "")
    if os.getenv("RENDER") == "true" and re.fullmatch(r"[0-9]{10}", deadline):
        if 0 < int(deadline) - time.time() <= 300:
            if __package__:
                from .urlhaus_check import check
            else:
                from urlhaus_check import check
            try:
                marker = Path(gettempdir()) / f"skypatra-urlhaus-{deadline}"
                marker.touch(exist_ok=False)
                result = await asyncio.wait_for(asyncio.to_thread(check), timeout=95)
            except FileExistsError:
                result = "already_checked"
            except Exception:
                result = "failed"
            logging.getLogger("uvicorn.error").info("URLhaus private check: %s", result)
    yield


app = FastAPI(
    lifespan=lifespan,
    title="Skypatra.ai Metadata",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)

logging.getLogger("uvicorn.access").disabled = True
logger = logging.getLogger("uvicorn.error")

environment = os.getenv("SKYPATRA_ENV", "development")
if environment not in {"development", "test", "staging", "production"}:
    raise ValueError("Invalid SKYPATRA_ENV configuration.")
if os.getenv("RENDER") == "true" and environment not in {"staging", "production"}:
    raise ValueError("Render requires a staging or production environment.")

def configured_extension_origin(value: str) -> str:
    if re.fullmatch(
        r"(?:chrome-extension://[a-p]{32}|moz-extension://[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})",
        value,
    ):
        return value
    return ""


def parse_origins(value: str) -> list[str]:
    if not value.strip():
        return []
    entries = [configured_extension_origin(item.strip()) for item in value.split(",")]
    if len(entries) > 32 or not all(entries):
        raise ValueError("Invalid SKYPATRA_EXTENSION_ORIGIN configuration.")
    return list(dict.fromkeys(entries))


origins = parse_origins(os.getenv("SKYPATRA_EXTENSION_ORIGIN", ""))
if origins:
    app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET"])

# Per-process fixed windows. Only short-lived digests of the peer address are kept.
windows: OrderedDict[bytes, tuple[float, int]] = OrderedDict()


def limited(request: Request) -> bool:
    now = time.monotonic()
    while windows and next(iter(windows.values()))[0] <= now:
        windows.popitem(last=False)
    peer = request.client.host if request.client else "unknown"
    key = sha256(peer.encode()).digest()
    if key not in windows and len(windows) >= 4096:
        return True
    expires, count = windows.get(key, (now + 60, 0))
    if count >= 60:
        return True
    windows[key] = (expires, count + 1)
    return False


RELEASE = "0.14.0"
RULESET = "5.0.0"


@app.middleware("http")
async def metadata_only(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    # Render readiness stays independent of the shared metadata budget.
    if (request.method, request.scope["path"]) != ("GET", "/health") and limited(request):
        return JSONResponse({"detail": "Retry later."}, status_code=429, headers={"Retry-After": "60"})
    if sum(len(k) + len(v) for k, v in request.scope["headers"]) > 8192:
        return JSONResponse({"detail": "Headers too large."}, status_code=431)
    if len(request.scope.get("raw_path", b"")) > 256:
        return JSONResponse({"detail": "Path too long."}, status_code=414)
    supplied_origins = request.headers.getlist("origin")
    if supplied_origins and (len(supplied_origins) != 1 or supplied_origins[0] not in origins):
        return JSONResponse({"detail": "Origin denied."}, status_code=403)
    # Reject declared request bodies without reading or reflecting them.
    lengths = request.headers.getlist("content-length")
    if request.headers.get("transfer-encoding") or lengths not in ([], ["0"]):
        return JSONResponse({"detail": "Request body is unsupported."}, status_code=400)
    if request.scope["query_string"]:
        return JSONResponse({"detail": "Query parameters are unsupported."}, status_code=400)
    if request.method == "GET":
        try:
            async with asyncio.timeout(3):
                async for chunk in request.stream():
                    if chunk:
                        return JSONResponse({"detail": "Request body is unsupported."}, status_code=400)
        except TimeoutError:
            return JSONResponse({"detail": "Request timed out."}, status_code=408)
    try:
        async with asyncio.timeout(5):
            response = await call_next(request)
    except TimeoutError:
        logger.warning("Metadata request exceeded handler deadline")
        return JSONResponse({"detail": "Service timed out."}, status_code=504)
    except Exception:
        logger.error("Metadata handler failed")
        return JSONResponse({"detail": "Service unavailable."}, status_code=503)
    return response


@app.middleware("http")
async def secure_responses(request: Request, call_next: Callable[[Request], Awaitable[Response]]) -> Response:
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
    return response


@app.get("/health")
async def health() -> dict[str, Literal["ok"]]:
    return {"status": "ok"}


@app.get("/api/v1/status")
async def status() -> dict[str, str]:
    return {
        "service": "aegrix-ai",
        "name": "Skypatra.ai",
        "version": RELEASE,
        "mode": "metadata-only",
    }


@app.get("/api/v1/rules/version")
async def rules_version() -> dict[str, str]:
    return {"version": RULESET}



@app.get("/api/v1/reputation")
@app.get("/api/v1/threats")
def threats() -> Response:
    # Bulk exact-host reputation. No browsing URL is sent to the service.
    return signed_artifact("threats.signed.json", "Threat list unavailable.")


@app.get("/api/v1/rules/signed")
def signed_rules() -> Response:
    return signed_artifact("rules.signed.json", "Signed rules unavailable.")


def signed_artifact(filename: str, unavailable: str) -> Response:
    # Optional public artifact. Signing keys stay outside this service.
    try:
        path = Path(__file__).with_name(filename)
        try:
            stat = path.stat()
        except FileNotFoundError:
            if filename != "threats.signed.json":
                raise
            raw, window = configured_reputation(os.environ.get("SKYPATRA_REPUTATION_ENVELOPE", ""))
        else:
            if stat.st_size > 65536:
                raise ValueError
            raw, window = read_artifact(path, stat.st_ino, stat.st_mtime_ns, stat.st_ctime_ns, stat.st_size)
        if window is not None and not window[0] <= time.time() * 1000 < window[1]:
            raise ValueError
        return Response(raw, media_type="application/json")
    except (OSError, ValueError, TypeError, RecursionError):
        return JSONResponse({"detail": unavailable}, status_code=404)


@lru_cache(maxsize=2)
def read_artifact(path: Path, inode: int, modified: int, changed: int, size: int) -> tuple[bytes, tuple[int, int] | None]:
    # The file identity and timestamps invalidate cached bytes on replacement.
    with path.open("rb") as source:
        raw = source.read(65537)
    if len(raw) != size or len(raw) > 65536:
        raise ValueError
    return validate_envelope(raw, path.name == "threats.signed.json")


@lru_cache(maxsize=1)
def configured_reputation(value: str) -> tuple[bytes, tuple[int, int] | None]:
    raw = value.encode()
    if not raw or len(raw) > 65536:
        raise ValueError
    return validate_envelope(raw, True)


def validate_envelope(raw: bytes, reputation: bool) -> tuple[bytes, tuple[int, int] | None]:
    pack = json.loads(raw.decode("utf-8"))
    if not isinstance(pack, dict) or set(pack) != {"data", "digest", "signature"}:
        raise ValueError
    if not isinstance(pack["data"], str):
        raise ValueError
    data = pack["data"].encode()
    if len(data) > 32768 or pack["digest"] != sha256(data).hexdigest():
        raise ValueError
    if not re.fullmatch(r"[0-9a-f]{128}", pack["signature"]):
        raise ValueError
    if not reputation:
        return raw, None
    document = json.loads(data)
    if (
        not isinstance(document, dict)
        or set(document) != {"version", "updated", "expires", "entries"}
        or type(document["version"]) is not int
        or document["version"] != 1
        or not isinstance(document["entries"], list)
        or len(document["entries"]) > 500
    ):
        raise ValueError
    updated, expires = document.get("updated"), document.get("expires")
    if type(updated) is not int or type(expires) is not int or not (
        0 <= updated < expires <= updated + 7 * 86400000
    ):
        raise ValueError
    return raw, (updated, expires)
