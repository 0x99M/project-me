"""The route table and the application around it."""

from __future__ import annotations

import asyncio

import asyncpg
from aiohttp import web

from bot.api import daily, ledger, media
from bot.api.config import ApiConfig
from bot.api.core import (
    CONFIG, IDEMPOTENCY, MAX_BODY_BYTES, POOL, Idempotency, guard, public, reply,
)

_ID = r"{id:\d{1,18}}"
_REF = r"{ref:\d{1,18}|[0-9a-fA-F-]{36}}"

#: GET /v1 is generated from this table, so it cannot drift out of date.
ROUTES = (
    ("GET", "/v1/todo", daily.todo_list),
    ("POST", "/v1/todo", daily.todo_add),
    ("PUT", "/v1/todo/order", daily.todo_order),
    ("GET", "/v1/todo/stats", daily.todo_stats),
    ("PATCH", f"/v1/todo/{_ID}", daily.todo_update),
    ("DELETE", f"/v1/todo/{_ID}", daily.todo_delete),
    ("GET", "/v1/events", daily.event_list),
    ("POST", "/v1/events", daily.event_add),
    ("DELETE", f"/v1/events/{_ID}", daily.event_delete),
    ("GET", "/v1/reminders", daily.reminder_list),
    ("POST", "/v1/reminders", daily.reminder_add),
    ("PATCH", f"/v1/reminders/{_ID}", daily.reminder_update),
    ("DELETE", f"/v1/reminders/{_ID}", daily.reminder_delete),
    ("GET", "/v1/alerts", daily.alerts),
    ("GET", "/v1/money", ledger.overview),
    ("GET", "/v1/money/accounts", ledger.account_list),
    ("POST", "/v1/money/accounts", ledger.account_add),
    ("POST", f"/v1/money/accounts/{_ID}/default", ledger.account_default),
    ("DELETE", f"/v1/money/accounts/{_ID}", ledger.account_delete),
    ("GET", "/v1/money/categories", ledger.category_list),
    ("POST", "/v1/money/categories", ledger.category_add),
    ("DELETE", f"/v1/money/categories/{_ID}", ledger.category_delete),
    ("GET", "/v1/money/transactions", ledger.txn_list),
    ("POST", "/v1/money/transactions", ledger.txn_add),
    ("DELETE", f"/v1/money/transactions/{_REF}", ledger.txn_delete),
    ("POST", "/v1/money/transfers", ledger.transfer_add),
    ("GET", "/v1/money/report", ledger.report),
    ("GET", "/v1/money/report/pdf", ledger.report_pdf),
    ("GET", "/v1/money/export/csv", ledger.export_csv),
    ("POST", "/v1/audio/youtube", media.youtube_start),
    ("POST", "/v1/audio/uploads", media.upload_link),
    ("GET", "/v1/audio/jobs/{job}", media.job_get),
)


async def index(request: web.Request) -> web.Response:
    """This list."""
    return reply({"endpoints": [
        {"method": method, "path": request.app.router.named_resources()[name].canonical,
         "what": (handler.__doc__ or "").strip()}
        for (method, _, handler), name in zip(ROUTES, _NAMES)
    ]})


_NAMES = tuple(handler.__name__ for _, _, handler in ROUTES)


@public
async def health(request: web.Request) -> web.Response:
    """For the host's health check. Says nothing about the data behind it."""
    try:
        await asyncio.wait_for(request.app[POOL].fetchval("SELECT 1"), 5)
    except Exception:  # noqa: BLE001 - any failure means the same thing here
        return reply({"ok": False}, 503)
    return reply({"ok": True})


async def _pool(app: web.Application):
    app[POOL] = await asyncpg.create_pool(app[CONFIG].database_url, min_size=1, max_size=5, command_timeout=9)
    yield
    await app[POOL].close()


async def _media(app: web.Application):
    async def sweeper() -> None:
        while True:
            await asyncio.sleep(60)
            app[media.JOBS].sweep()

    task = asyncio.create_task(sweeper())
    yield
    task.cancel()
    await app[media.JOBS].close()


def create_app(config: ApiConfig) -> web.Application:
    app = web.Application(middlewares=[guard], client_max_size=MAX_BODY_BYTES)
    app[CONFIG] = config
    app[IDEMPOTENCY] = Idempotency()
    app[media.FILES] = media.Files()
    app[media.JOBS] = media.Jobs(app[media.FILES])
    app.router.add_get("/v1", index)
    for (method, path, handler), name in zip(ROUTES, _NAMES):
        app.router.add_route(method, path, handler, name=name)
        if method == "GET":
            app.router.add_route("HEAD", path, handler)
    app.router.add_get("/healthz", health)
    app.router.add_get("/f/{token}", media.download)
    app.router.add_get("/u/{token}", media.upload_page)
    app.router.add_post("/u/{token}", media.upload_receive)
    app.cleanup_ctx.append(_pool)
    app.cleanup_ctx.append(_media)
    return app
