"""/money and /export over HTTP."""

from __future__ import annotations

import asyncio
import logging
import uuid
from typing import Any

import asyncpg
from aiohttp import web

from bot.api.core import (
    CONFIG, POOL, ApiError, amount, bad, body, day, ident, missing, path_id, query_int, reply, text,
)
from bot.api.media import FILES
from bot.tools import money, money_export

log = logging.getLogger("bot.api")

MAX_NAME, MAX_NOTE, MAX_EMOJI = 60, 300, 16
KINDS = ("expense", "income")

_seed_lock = asyncio.Lock()
_render_lock = asyncio.Lock()


async def _scope(request: web.Request) -> tuple[asyncpg.Pool, int]:
    pool, user = request.app[POOL], request.app[CONFIG].user_id
    # Two panes loading at once must not both try to create the starter set.
    async with _seed_lock:
        await money.ensure_seeded(pool, user)
    return pool, user


def _account(row: Any) -> dict[str, Any]:
    return {"id": row["id"], "name": row["name"], "emoji": row["emoji"],
            "balance": row["balance"], "default": row["is_default"]}


async def _accounts(pool: asyncpg.Pool, user: int) -> list[dict[str, Any]]:
    return [_account(r) for r in await money.list_accounts(pool, user)]


async def _categories(pool: asyncpg.Pool, user: int) -> dict[str, Any]:
    return {
        kind: [{"id": r["id"], "name": r["name"], "emoji": r["emoji"]}
               for r in await money.list_categories(pool, user, kind)]
        for kind in KINDS
    }


async def overview(request: web.Request) -> web.Response:
    """Balances, this month's totals and spending by category."""
    pool, user = await _scope(request)
    start = money.today().replace(day=1)
    spent, earned, by_category = await money.month_stats(pool, user, start)
    accounts = await _accounts(pool, user)
    return reply({
        "currency": money.CURRENCY,
        "total": sum((a["balance"] for a in accounts), start=money.Decimal(0)),
        "accounts": accounts,
        "month": {
            "start": start, "spent": spent, "earned": earned, "net": earned - spent,
            "by_category": [{"name": r["name"] or "Uncategorized", "emoji": r["emoji"], "total": r["total"]}
                            for r in by_category],
        },
    })


async def account_list(request: web.Request) -> web.Response:
    """Accounts with their balances, default first."""
    return reply({"accounts": await _accounts(*await _scope(request))})


async def account_add(request: web.Request) -> web.Response:
    """Add an account. {name, opening_balance?, emoji?}"""
    data = await body(request)
    name, emoji = text(data, "name", MAX_NAME), text(data, "emoji", MAX_EMOJI, required=False)
    opening = amount(data, "opening_balance", signed=True, default=money.Decimal(0))
    pool, user = await _scope(request)
    try:
        await money.add_account(pool, user, name, opening, emoji)
    except asyncpg.UniqueViolationError:
        raise ApiError(409, "exists", "You already have an account with that name.") from None
    return reply({"accounts": await _accounts(pool, user)}, 201)


async def account_default(request: web.Request) -> web.Response:
    """Make an account the default one."""
    pool, user = await _scope(request)
    if await money.account_owned(pool, user, path_id(request)) is None:
        raise missing("account")
    await money.set_default_account(pool, user, path_id(request))
    return reply({"accounts": await _accounts(pool, user)})


async def account_delete(request: web.Request) -> web.Response:
    """Archive an account. It must be empty and not your last one."""
    pool, user = await _scope(request)
    result = await money.archive_account(pool, user, path_id(request))
    if result == "not_found":
        raise missing("account")
    if result != "ok":
        why = "Move its balance out first." if result == "not_empty" else "It is your only account."
        raise ApiError(409, result, f"That account can't be archived. {why}")
    return reply({"accounts": await _accounts(pool, user)})


async def category_list(request: web.Request) -> web.Response:
    """Spending and income categories."""
    return reply(await _categories(*await _scope(request)))


async def category_add(request: web.Request) -> web.Response:
    """Add a category. {name, kind: expense|income, emoji?}"""
    data = await body(request)
    name, emoji = text(data, "name", MAX_NAME), text(data, "emoji", MAX_EMOJI, required=False)
    if data.get("kind") not in KINDS:
        raise bad('"kind" must be expense or income.')
    pool, user = await _scope(request)
    try:
        await money.add_category(pool, user, data["kind"], name, emoji)
    except asyncpg.UniqueViolationError:
        raise ApiError(409, "exists", "You already have a category with that name.") from None
    return reply(await _categories(pool, user), 201)


async def category_delete(request: web.Request) -> web.Response:
    """Archive a category (past transactions keep it)."""
    pool, user = await _scope(request)
    if await money.category_by_id(pool, user, path_id(request)) is None:
        raise missing("category")
    await money.archive_category(pool, user, path_id(request))
    return reply(await _categories(pool, user))


# --- transactions ------------------------------------------------------------


async def _pick_account(pool: asyncpg.Pool, user: int, account_id: int | None) -> asyncpg.Record:
    row = (await money.default_account(pool, user) if account_id is None
           else await money.account_owned(pool, user, account_id))
    if row is None:
        raise bad("No such account." if account_id else "There is no default account; send account_id.")
    return row


async def _pick_category(pool: asyncpg.Pool, user: int, kind: str, data: dict[str, Any]) -> Any:
    category_id = ident(data, "category_id", required=False)
    name = text(data, "category", MAX_NAME, required=False)
    if category_id is not None and name is not None:
        raise bad('Send "category" or "category_id", not both.')
    if category_id is not None:
        row = await money.category_owned(pool, user, category_id, kind)
    elif name is not None:
        rows = await money.list_categories(pool, user, kind)
        row = next((r for r in rows if r["name"].casefold() == name.casefold()), None)
    else:
        return None
    if row is None:
        raise bad(f"No such {kind} category.")
    return row


async def txn_add(request: web.Request) -> web.Response:
    """Log spending or income. {kind: expense|income, amount, category? | category_id?, account_id?, note?, date?}"""
    data = await body(request)
    kind = data.get("kind")
    if kind not in KINDS:
        raise bad('"kind" must be expense or income.')
    value, note = amount(data, "amount"), text(data, "note", MAX_NOTE, required=False)
    on = day(data, "date", money.today())
    account_id = ident(data, "account_id", required=False)
    pool, user = await _scope(request)
    account = await _pick_account(pool, user, account_id)
    category = await _pick_category(pool, user, kind, data)
    txn_id = await money.add_txn(
        pool, user, account["id"], category["id"] if category else None, kind, value, note, on
    )
    return reply({
        "transaction": {"id": txn_id, "kind": kind, "amount": value, "date": on, "note": note,
                        "account": account["name"], "category": category["name"] if category else None},
        "balance": await money.account_balance(pool, account["id"]),
    }, 201)


async def transfer_add(request: web.Request) -> web.Response:
    """Move money between accounts. {from_id, to_id, amount, note?, date?}"""
    data = await body(request)
    source, target = ident(data, "from_id"), ident(data, "to_id")
    if source == target:
        raise bad("Pick two different accounts.")
    value, note = amount(data, "amount"), text(data, "note", MAX_NOTE, required=False)
    on = day(data, "date", money.today())
    pool, user = await _scope(request)
    await _pick_account(pool, user, source)
    await _pick_account(pool, user, target)
    group = await money.add_transfer(pool, user, source, target, value, note, on)
    return reply({"transfer_id": str(group), "accounts": await _accounts(pool, user)}, 201)


def _period(request: web.Request, default: str | None) -> money_export.Period | None:
    raw = request.query.get("period") or default
    if raw is None:
        return None
    period = money_export._parse_period(raw) if raw.isascii() else None
    if period is None:
        raise bad('"period" must be a month (2026-11) or a year (2026).')
    return period


async def txn_list(request: web.Request) -> web.Response:
    """Transactions, newest first, a transfer as one row. ?limit=30&period=2026-11"""
    limit = query_int(request, "limit", 30, 1, 500)
    period = _period(request, None)
    pool, user = await _scope(request)
    rows = await pool.fetch(
        """
        SELECT t.id, t.kind, t.amount, t.note, t.occurred_on, t.transfer_group,
               a.name AS account, b.name AS to_account, c.name AS category, c.emoji
        FROM money_txn t
        JOIN money_account a ON a.id = t.account_id
        LEFT JOIN money_category c ON c.id = t.category_id
        LEFT JOIN money_txn o ON o.transfer_group = t.transfer_group
                             AND o.user_id = t.user_id AND o.kind = 'transfer_in'
        LEFT JOIN money_account b ON b.id = o.account_id
        WHERE t.user_id = $1 AND t.kind <> 'transfer_in'
          AND ($2::date IS NULL OR t.occurred_on >= $2)
          AND ($3::date IS NULL OR t.occurred_on < $3)
        ORDER BY t.occurred_on DESC, t.created_at DESC, t.id DESC LIMIT $4
        """,
        user, period.start if period else None, period.end if period else None, limit,
    )
    return reply({"transactions": [
        {
            # What DELETE takes: a number for spending and income, a UUID for a transfer.
            "id": str(r["transfer_group"]) if r["transfer_group"] else r["id"],
            "kind": "transfer" if r["transfer_group"] else r["kind"],
            "amount": r["amount"], "date": r["occurred_on"], "note": r["note"],
            "account": r["account"], "to_account": r["to_account"],
            "category": r["category"], "emoji": r["emoji"],
        }
        for r in rows
    ]})


async def txn_delete(request: web.Request) -> web.Response:
    """Delete a spend, an income or a transfer (both halves)."""
    raw = request.match_info["ref"]
    pool, user = await _scope(request)
    if raw.isdigit():
        sql, key = "DELETE FROM money_txn WHERE id = $1 AND user_id = $2 AND transfer_group IS NULL", int(raw)
    else:
        try:
            key = uuid.UUID(raw)
        except ValueError:
            raise missing("transaction") from None
        sql = "DELETE FROM money_txn WHERE transfer_group = $1 AND user_id = $2"
    if await pool.execute(sql, key, user) == "DELETE 0":
        raise missing("transaction")
    return reply({"deleted": raw, "accounts": await _accounts(pool, user)})


# --- reports -----------------------------------------------------------------


async def report(request: web.Request) -> web.Response:
    """A month or year in numbers. ?period=2026-11 (default: this month)"""
    period = _period(request, money.today().strftime("%Y-%m"))
    pool, user = await _scope(request)
    data = await money_export._collect(pool, user, period)

    def cats(rows: Any) -> list[dict[str, Any]]:
        return [{"name": r["name"] or "Uncategorized", "total": r["total"]} for r in rows]

    answer = {
        "label": period.label, "start": period.start, "end": period.end, "currency": money.CURRENCY,
        "income": data["income"], "expense": data["expense"], "net": data["income"] - data["expense"],
        "count": data["count"], "expense_categories": cats(data["exp_cats"]),
        "income_categories": cats(data["inc_cats"]),
    }
    if period.is_year:
        answer["months"] = [
            {"month": m, "income": income, "expense": expense}
            for m, (income, expense) in sorted(data["monthly"].items())
        ]
    return reply(answer)


async def report_pdf(request: web.Request) -> web.Response:
    """A temporary link to the PDF report. ?period=2026-11"""
    period = _period(request, money.today().strftime("%Y-%m"))
    pool, user = await _scope(request)
    data = await money_export._collect(pool, user, period)
    async with _render_lock:
        try:
            pdf = await asyncio.get_running_loop().run_in_executor(None, money_export.build_pdf, data)
        except Exception:  # noqa: BLE001 - WeasyPrint raises many types
            log.exception("report failed for %s", period.filename)
            raise ApiError(500, "render_failed", "The PDF could not be made.") from None
    return reply(request.app[FILES].add_bytes(request, pdf, f"{period.filename}.pdf", "application/pdf"))


async def export_csv(request: web.Request) -> web.Response:
    """A temporary link to the full history as CSV."""
    pool, user = await _scope(request)
    rows = await money_export._all_transactions(pool, user)
    if not rows:
        raise ApiError(404, "empty", "There are no transactions yet.")
    name = f"money-history-{money.today().isoformat()}.csv"
    return reply(request.app[FILES].add_bytes(request, money_export.build_csv(rows), name, "text/csv"))
