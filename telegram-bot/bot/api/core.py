"""What every endpoint shares: auth, errors, idempotency and input validation."""

from __future__ import annotations

import asyncio
import hashlib
import hmac
import json
import logging
import time
from dataclasses import dataclass, field
from datetime import date, datetime, timezone
from decimal import Decimal, InvalidOperation
from typing import Any

import asyncpg
from aiohttp import web

from bot.api.config import ApiConfig
from bot.tools.money import TIMEZONE

log = logging.getLogger("bot.api")

CONFIG: web.AppKey[ApiConfig] = web.AppKey("config", ApiConfig)
POOL: web.AppKey[asyncpg.Pool] = web.AppKey("pool", asyncpg.Pool)

#: Dotpane sends at most 256 KB; nothing here legitimately needs more.
MAX_BODY_BYTES = 256 * 1024
#: NUMERIC(14,3) holds eleven digits before the point.
MAX_AMOUNT = Decimal(10) ** 11
_FILS = Decimal("0.001")


class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status, self.code, self.message = status, code, message


def bad(message: str) -> ApiError:
    return ApiError(400, "invalid", message)


def missing(what: str) -> ApiError:
    return ApiError(404, "not_found", f"No such {what}.")


# --- responses ---------------------------------------------------------------


def _encode(value: Any) -> Any:
    # Money goes out as a string ("12.500"): a JSON number would become a float in
    # the pane, and 0.1 + 0.2 has no place in a ledger.
    if isinstance(value, Decimal):
        return f"{value:.3f}"
    if isinstance(value, datetime):
        return value.astimezone(TIMEZONE).isoformat()
    if isinstance(value, date):
        return value.isoformat()
    raise TypeError(f"cannot encode {type(value).__name__}")


def reply(data: Any, status: int = 200) -> web.Response:
    return web.json_response(
        data, status=status, dumps=lambda d: json.dumps(d, default=_encode, ensure_ascii=False)
    )


def _error(status: int, code: str, message: str) -> web.Response:
    return reply({"error": {"code": code, "message": message}}, status)


# --- request input -----------------------------------------------------------


def _no_constants(name: str) -> Any:
    raise ValueError(f"{name} is not a number")


async def body(request: web.Request) -> dict[str, Any]:
    raw = await request.read()
    if not raw.strip():
        return {}
    try:
        data = json.loads(raw, parse_float=Decimal, parse_constant=_no_constants)
    except (ValueError, RecursionError, InvalidOperation):
        raise bad("The body is not valid JSON.") from None
    if not isinstance(data, dict):
        raise bad("The body must be a JSON object.")
    return data


def text(data: dict[str, Any], key: str, limit: int, *, required: bool = True) -> str | None:
    value = data.get(key)
    if value is None or (isinstance(value, str) and not value.strip()):
        if required:
            raise bad(f'"{key}" is required.')
        return None
    if not isinstance(value, str):
        raise bad(f'"{key}" must be text.')
    value = value.strip()
    if len(value) > limit:
        raise bad(f'"{key}" is too long (at most {limit} characters).')
    # Postgres cannot store NUL, and a lone surrogate cannot be encoded at all.
    if "\x00" in value or any("\ud800" <= c <= "\udfff" for c in value):
        raise bad(f'"{key}" contains characters that cannot be stored.')
    return value


def integer(data: dict[str, Any], key: str, low: int, high: int, *, required: bool = True) -> int | None:
    value = data.get(key)
    if value is None:
        if required:
            raise bad(f'"{key}" is required.')
        return None
    if type(value) is not int or not low <= value <= high:
        raise bad(f'"{key}" must be a whole number from {low} to {high}.')
    return value


def ident(data: dict[str, Any], key: str, *, required: bool = True) -> int | None:
    return integer(data, key, 1, 2**63 - 1, required=required)


def boolean(data: dict[str, Any], key: str) -> bool:
    value = data.get(key)
    if type(value) is not bool:
        raise bad(f'"{key}" must be true or false.')
    return value


def amount(data: dict[str, Any], key: str, *, signed: bool = False, default: Decimal | None = None) -> Decimal:
    """A JOD amount from a string or a number, exact to the fils."""
    value = data.get(key)
    if value is None and default is not None:
        return default
    if type(value) not in (str, int, Decimal):
        raise bad(f'"{key}" must be an amount, e.g. "12.500".')
    try:
        number = Decimal(value.strip().replace(",", "")) if isinstance(value, str) else Decimal(value)
        if not number.is_finite() or abs(number) >= MAX_AMOUNT:
            raise bad(f'"{key}" is out of range.')
        rounded = number.quantize(_FILS)
    except (InvalidOperation, ValueError):
        raise bad(f'"{key}" must be an amount, e.g. "12.500".') from None
    # Say no rather than silently save a different amount than was sent.
    if rounded != number:
        raise bad(f'"{key}" can have at most 3 decimal places.')
    if not signed and rounded <= 0:
        raise bad(f'"{key}" must be more than zero.')
    return rounded


def day(data: dict[str, Any], key: str, default: date) -> date:
    value = data.get(key)
    if value is None:
        return default
    try:
        parsed = date.fromisoformat(value)
    except (TypeError, ValueError):
        raise bad(f'"{key}" must be a date, YYYY-MM-DD.') from None
    if not 2000 <= parsed.year <= 2100:
        raise bad(f'"{key}" is out of range.')
    return parsed


def moment(raw: Any, key: str) -> datetime:
    """An ISO date-time. Without an offset it means Riyadh time, as in the bot."""
    try:
        parsed = datetime.fromisoformat(raw)
    except (TypeError, ValueError):
        raise bad(f'"{key}" must be a date and time, e.g. 2026-12-03T14:00.') from None
    if not 2000 <= parsed.year <= 2100:
        raise bad(f'"{key}" is out of range.')
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=TIMEZONE)
    return parsed.astimezone(timezone.utc)


def path_id(request: web.Request) -> int:
    return int(request.match_info["id"])


def query_int(request: web.Request, key: str, default: int, low: int, high: int) -> int:
    raw = request.query.get(key)
    if raw is None:
        return default
    if not (raw.isascii() and raw.isdigit() and len(raw) < 10 and low <= int(raw) <= high):
        raise bad(f'"{key}" must be a whole number from {low} to {high}.')
    return int(raw)


# --- idempotency -------------------------------------------------------------


@dataclass
class _Saved:
    digest: bytes
    at: float
    done: asyncio.Event = field(default_factory=asyncio.Event)
    status: int = 0
    payload: bytes = b""


class Idempotency:
    """Remembers answers to keyed writes, so a retry never records a spend twice.

    A pane gives up after 10 s without knowing whether the write landed. In memory
    is enough: the API is one process, and a retry comes within seconds.
    """

    TTL = 24 * 3600
    MAX = 2000

    def __init__(self) -> None:
        self._saved: dict[tuple[str, str, str], _Saved] = {}

    async def run(self, request: web.Request, key: str, handler) -> web.StreamResponse:
        now = time.monotonic()
        for old in [k for k, v in self._saved.items() if v.done.is_set() and now - v.at > self.TTL]:
            del self._saved[old]
        slot = (key, request.method, request.path)
        digest = hashlib.sha256(await request.read()).digest()

        while (found := self._saved.get(slot)) is not None:
            if not hmac.compare_digest(found.digest, digest):
                raise ApiError(409, "idempotency_conflict", "That key was used for a different request.")
            if found.done.is_set():
                return web.Response(status=found.status, body=found.payload, content_type="application/json")
            await found.done.wait()  # the first attempt is still running

        while len(self._saved) >= self.MAX:
            oldest = next((k for k, v in self._saved.items() if v.done.is_set()), None)
            if oldest is None:
                raise ApiError(503, "busy", "Too many requests in flight.")
            del self._saved[oldest]
        entry = self._saved[slot] = _Saved(digest, now)
        # aiohttp lets a handler run on after its caller hangs up, so the write still
        # finishes and its answer is here for the retry.
        try:
            response = await handler(request)
            entry.status, entry.payload = response.status, bytes(response.body or b"")
        except BaseException:
            # A refused request changed nothing, so the same key may try again.
            self._saved.pop(slot, None)
            raise
        finally:
            entry.done.set()
        return response


IDEMPOTENCY: web.AppKey[Idempotency] = web.AppKey("idempotency", Idempotency)


# --- middleware --------------------------------------------------------------


def public(handler):
    """Mark a handler as reachable without the secret (it must guard itself)."""
    handler.is_public = True
    return handler


def _authorized(request: web.Request) -> bool:
    scheme, _, token = request.headers.get("Authorization", "").partition(" ")
    if scheme.lower() != "bearer":
        return False
    # Compared as bytes: compare_digest raises on non-ASCII str.
    given = token.strip().encode("utf-8", "surrogateescape")
    return hmac.compare_digest(given, request.app[CONFIG].secret.encode())


@web.middleware
async def guard(request: web.Request, handler) -> web.StreamResponse:
    """Auth first and by default: an unknown path is 401 to a stranger, not 404."""
    started = time.monotonic()
    resource = request.match_info.route.resource
    # The template, never the path: file and upload links carry their key in it.
    where = resource.canonical if resource is not None else "(unknown)"
    try:
        response = await _dispatch(request, handler)
    except ApiError as error:
        response = _error(error.status, error.code, error.message)
    except web.HTTPException as error:
        codes = {404: "not_found", 405: "method_not_allowed", 413: "too_large"}
        response = _error(error.status, codes.get(error.status, "http_error"), error.reason)
    except asyncio.CancelledError:
        raise
    except Exception:  # noqa: BLE001 - never leak a traceback or SQL to the caller
        log.exception("%s %s failed", request.method, where)
        response = _error(500, "server_error", "Something went wrong on the server.")

    if not response.prepared:
        response.headers.setdefault("Cache-Control", "no-store")
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
    log.info("%s %s %s %.0fms", request.method, where, response.status, (time.monotonic() - started) * 1000)
    return response


async def _dispatch(request: web.Request, handler) -> web.StreamResponse:
    real = request.match_info.handler
    if getattr(real, "is_public", False):
        return await handler(request)
    if not _authorized(request):
        raise ApiError(401, "unauthorized", "Send the API secret as: Authorization: Bearer <secret>")
    if request.method in ("POST", "PUT", "PATCH", "DELETE"):
        key = request.headers.get("Idempotency-Key") or request.query.get("idempotency_key")
        if key:
            if len(key) > 200:
                raise bad("The idempotency key is too long.")
            return await request.app[IDEMPOTENCY].run(request, key, handler)
    return await handler(request)
