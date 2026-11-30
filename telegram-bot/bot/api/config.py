"""API configuration: validated once at startup, and it fails closed."""

from __future__ import annotations

import os
from dataclasses import dataclass, field

from dotenv import load_dotenv

MIN_SECRET_LENGTH = 32


@dataclass(frozen=True)
class ApiConfig:
    #: Never shown in a repr, so it cannot reach a log by accident.
    secret: str = field(repr=False)
    #: Whose data this API serves: the Telegram user ID the rows were saved under.
    user_id: int
    database_url: str = field(repr=False)
    port: int = 8080
    #: Where temporary links point, e.g. "https://bot-api.up.railway.app".
    public_url: str | None = None


def _required(name: str) -> str:
    value = (os.environ.get(name) or "").strip()
    if not value:
        raise SystemExit(f"{name} is not set. The API refuses to start without it.")
    return value


def load_api_config() -> ApiConfig:
    load_dotenv()
    secret = _required("API_SECRET")
    if len(secret) < MIN_SECRET_LENGTH:
        raise SystemExit(f"API_SECRET must be at least {MIN_SECRET_LENGTH} characters.")
    # It travels in a header, so anything else could never match.
    if not secret.isascii() or not secret.isprintable() or " " in secret:
        raise SystemExit("API_SECRET must be printable ASCII with no spaces.")

    raw_user = _required("API_USER_ID")
    if not (raw_user.isascii() and raw_user.isdigit() and 0 < int(raw_user) < 2**63):
        raise SystemExit("API_USER_ID must be one numeric Telegram user ID.")

    raw_port = (os.environ.get("PORT") or "8080").strip()
    if not (raw_port.isdigit() and 0 < int(raw_port) < 65536):
        raise SystemExit("PORT is not a valid port number.")

    public = (os.environ.get("API_PUBLIC_URL") or "").strip().rstrip("/")
    if not public:
        domain = (os.environ.get("RAILWAY_PUBLIC_DOMAIN") or "").strip()
        public = f"https://{domain}" if domain else ""

    return ApiConfig(
        secret=secret,
        user_id=int(raw_user),
        database_url=_required("DATABASE_URL"),
        port=int(raw_port),
        public_url=public or None,
    )
