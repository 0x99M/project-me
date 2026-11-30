"""/todo, /calendar and /remind over HTTP."""

from __future__ import annotations

from datetime import datetime, time, timedelta, timezone
from typing import Any

from aiohttp import web

from bot.api.core import (
    CONFIG, POOL, ApiError, bad, boolean, body, integer, missing, moment, path_id, query_int, reply, text,
)
from bot.tools import calendar, recurring, todo

MAX_TODO, MAX_TITLE, MAX_REMIND = 300, 300, 1000

#: How far back the alert feed will look, and the most it returns at once.
FEED_MAX_AGE = timedelta(hours=24)
FEED_DEFAULT_AGE = timedelta(minutes=15)
FEED_LIMIT = 200


# --- to-do -------------------------------------------------------------------


async def _todo(request: web.Request) -> dict[str, Any]:
    day = todo.today()
    rows = await todo.list_today(request.app[POOL], request.app[CONFIG].user_id, day)
    items = [
        {"id": r["id"], "number": n, "text": r["text"], "done": r["done_today"]}
        for n, r in enumerate(rows, start=1)
    ]
    return {"day": day, "done": sum(i["done"] for i in items), "total": len(items), "items": items}


async def _todo_item(request: web.Request) -> int:
    item_id = path_id(request)
    if item_id not in {i["id"] for i in (await _todo(request))["items"]}:
        raise missing("to-do item")
    return item_id


async def todo_list(request: web.Request) -> web.Response:
    """Today's routine, in order, with what is ticked."""
    return reply(await _todo(request))


async def todo_add(request: web.Request) -> web.Response:
    """Add an item. {text}"""
    data = await body(request)
    await todo.add_item(request.app[POOL], request.app[CONFIG].user_id, text(data, "text", MAX_TODO))
    return reply(await _todo(request), 201)


async def todo_update(request: web.Request) -> web.Response:
    """Tick or untick an item for today. {done: true|false}"""
    done = boolean(await body(request), "done")
    item_id = await _todo_item(request)
    await todo.set_done(request.app[POOL], request.app[CONFIG].user_id, item_id, todo.today(), done)
    return reply(await _todo(request))


async def todo_delete(request: web.Request) -> web.Response:
    """Archive an item (its history is kept)."""
    item_id = await _todo_item(request)
    await todo.archive(request.app[POOL], request.app[CONFIG].user_id, item_id)
    return reply(await _todo(request))


async def todo_order(request: web.Request) -> web.Response:
    """Reorder the routine. {ids: [every item id, in the new order]}"""
    ids = (await body(request)).get("ids")
    current = [i["id"] for i in (await _todo(request))["items"]]
    # A partial list would leave the missing items at their parking positions.
    if (
        not isinstance(ids, list)
        or any(type(i) is not int for i in ids)
        or sorted(ids) != sorted(current)
    ):
        raise bad('"ids" must list every current item id exactly once.')
    await todo.set_order(request.app[POOL], request.app[CONFIG].user_id, ids)
    return reply(await _todo(request))


async def todo_stats(request: web.Request) -> web.Response:
    """Each item's last 30 days and current streak."""
    pool, user = request.app[POOL], request.app[CONFIG].user_id
    day = todo.today()
    dates = await todo.completion_dates(pool, user)
    rows = await todo.list_today(pool, user, day)
    return reply(
        {
            "window_days": todo.STATS_WINDOW_DAYS,
            "items": [
                {
                    "id": r["id"],
                    "text": r["text"],
                    "days_done": todo._window_count(dates.get(r["id"], []), day),
                    "streak": todo.current_streak(dates.get(r["id"], []), day),
                }
                for r in rows
            ],
        }
    )


# --- calendar ----------------------------------------------------------------


def _event(row: Any) -> dict[str, Any]:
    return {"id": row["id"], "title": row["title"], "starts_at": row["starts_at"], "location": row["location"]}


async def event_list(request: web.Request) -> web.Response:
    """Upcoming events, soonest first. ?limit=20"""
    limit = query_int(request, "limit", 20, 1, 200)
    rows = await calendar.list_upcoming(request.app[POOL], request.app[CONFIG].user_id, limit)
    return reply({"events": [_event(r) for r in rows]})


async def event_add(request: web.Request) -> web.Response:
    """Add an event. {title, starts_at, location?} or {text: "interview at 14:00 03-10-2026"}"""
    data = await body(request)
    sentence = text(data, "text", MAX_TITLE, required=False)
    if sentence is not None:
        parsed = calendar.parse_event(sentence)
        if parsed is None:
            raise bad("No date and time found. Try: interview at 14:00 03-10-2026")
        starts_at, title = parsed
        if not 2000 <= starts_at.year <= 2100:
            raise bad("That year is out of range.")
    else:
        title, starts_at = text(data, "title", MAX_TITLE), moment(data.get("starts_at"), "starts_at")
    location = text(data, "location", MAX_TITLE, required=False)
    user = request.app[CONFIG].user_id
    # In a private chat the chat ID is the user ID, so the bot still pings there too.
    event_id, reminders = await calendar.add_event(
        request.app[POOL], user, user, title, starts_at, location
    )
    row = {"id": event_id, "title": title, "starts_at": starts_at, "location": location}
    return reply({"event": _event(row), "reminders": reminders}, 201)


async def event_delete(request: web.Request) -> web.Response:
    """Cancel an event and its reminders."""
    row = await calendar.cancel_event(request.app[POOL], request.app[CONFIG].user_id, path_id(request))
    if row is None:
        raise missing("event")
    return reply({"canceled": row["title"]})


# --- recurring messages ------------------------------------------------------


def _hhmm(value: time | None) -> str | None:
    return value.strftime("%H:%M") if value else None


def _reminder(row: Any) -> dict[str, Any]:
    schedule = recurring._row_schedule(row)
    return {
        "id": row["id"],
        "text": row["text"],
        "kind": row["kind"],
        "schedule": recurring._describe(**schedule),
        "at": _hhmm(row["at_time"]),
        "weekdays": row["weekdays"],
        "interval_minutes": row["interval_min"],
        "window_start": _hhmm(row["window_start"]),
        "window_end": _hhmm(row["window_end"]),
        "paused": row["paused_at"] is not None,
        "next_at": None if row["paused_at"] is not None else row["next_fire_at"],
    }


async def _get_reminder(request: web.Request) -> Any:
    row = await recurring.get_notification(request.app[POOL], request.app[CONFIG].user_id, path_id(request))
    if row is None:
        raise missing("reminder")
    return row


async def reminder_list(request: web.Request) -> web.Response:
    """Every recurring reminder, paused ones included."""
    rows = await recurring.list_active(request.app[POOL], request.app[CONFIG].user_id)
    return reply({"reminders": [_reminder(r) for r in rows]})


def _time_field(data: dict[str, Any], key: str) -> time | None:
    raw = text(data, key, 10, required=False)
    if raw is None:
        return None
    parsed = recurring._parse_hhmm(raw)
    if parsed is None:
        raise bad(f'"{key}" must be a time, e.g. 07:30.')
    return parsed


def _schedule(data: dict[str, Any]) -> dict[str, Any]:
    kind = data.get("kind")
    if kind not in ("daily", "weekly", "interval"):
        raise bad('"kind" must be daily, weekly or interval.')
    days = data.get("weekdays")
    if days is not None:
        if not isinstance(days, list) or not days or any(type(d) is not int or not 1 <= d <= 7 for d in days):
            raise bad('"weekdays" must be a list of numbers, 1 (Monday) to 7 (Sunday).')
        days = sorted(set(days))
    at, start, end = (_time_field(data, k) for k in ("at", "window_start", "window_end"))
    minutes = integer(data, "interval_minutes", 5, 1440, required=kind == "interval")

    if kind != "interval":
        if at is None:
            raise bad('"at" is required, e.g. 07:30.')
        if kind == "weekly" and days is None:
            raise bad('"weekdays" is required for a weekly reminder.')
        return dict(kind=kind, at_time=at, weekdays=days if kind == "weekly" else None,
                    interval_min=None, window_start=None, window_end=None)
    if (start is None) != (end is None):
        raise bad('Send both "window_start" and "window_end", or neither.')
    if start is not None and start >= end:
        raise bad('"window_start" must be before "window_end".')
    return dict(kind=kind, at_time=None, weekdays=days, interval_min=minutes,
                window_start=start, window_end=end)


async def reminder_add(request: web.Request) -> web.Response:
    """Add a recurring reminder. {text, kind: daily|weekly|interval, at?, weekdays?, interval_minutes?, window_start?, window_end?}"""
    data = await body(request)
    message, schedule = text(data, "text", MAX_REMIND), _schedule(data)
    pool, user = request.app[POOL], request.app[CONFIG].user_id
    # The list shows 25; a 26th would exist without being visible or manageable.
    if len(await recurring.list_active(pool, user)) >= recurring._LIST_LIMIT:
        raise ApiError(409, "limit", f"You already have {recurring._LIST_LIMIT} reminders. Delete one first.")
    next_fire = recurring.compute_next_fire(after=datetime.now(timezone.utc), **schedule)
    new_id = await recurring.add_notification(pool, user, user, message, next_fire=next_fire, **schedule)
    row = await recurring.get_notification(pool, user, new_id)
    return reply({"reminder": _reminder(row)}, 201)


async def reminder_update(request: web.Request) -> web.Response:
    """Pause or resume a reminder. {paused: true|false}"""
    paused = boolean(await body(request), "paused")
    row = await _get_reminder(request)
    pool, user = request.app[POOL], request.app[CONFIG].user_id
    if paused:
        await recurring.pause_notification(pool, user, row["id"])
    elif row["paused_at"] is not None:
        next_fire = recurring.compute_next_fire(
            after=datetime.now(timezone.utc), **recurring._row_schedule(row)
        )
        await recurring.resume_notification(pool, user, row["id"], next_fire)
    return reply({"reminder": _reminder(await _get_reminder(request))})


async def reminder_delete(request: web.Request) -> web.Response:
    """Delete a recurring reminder."""
    row = await _get_reminder(request)
    await recurring.cancel_notification(request.app[POOL], request.app[CONFIG].user_id, row["id"])
    return reply({"deleted": row["text"]})


# --- the alert feed ----------------------------------------------------------


async def alerts(request: web.Request) -> web.Response:
    """What came due since a moment, for a pane to alert on. ?since=<the last answer's "now">"""
    pool, user = request.app[POOL], request.app[CONFIG].user_id
    now = datetime.now(timezone.utc)
    raw = request.query.get("since")
    # "+" in an unescaped query string arrives as a space.
    since = now - FEED_DEFAULT_AGE if raw is None else moment(raw.replace(" ", "+"), "since")
    since = min(max(since, now - FEED_MAX_AGE), now)
    return reply({"now": now, "since": since, "alerts": await due_between(pool, user, since, now)})


async def due_between(pool, user: int, since: datetime, until: datetime) -> list[dict[str, Any]]:
    """Reminders due in (since, until].

    Worked out from the schedules, not from what the bot managed to send, so it
    holds even when Telegram is unreachable, and reading it changes nothing.
    """
    found: list[dict[str, Any]] = []
    for row in await pool.fetch(
        "SELECT r.id, r.kind, r.remind_at, e.title, e.location, e.starts_at "
        "FROM calendar_reminder r JOIN calendar_event e ON e.id = r.event_id "
        "WHERE e.user_id = $1 AND e.canceled_at IS NULL AND e.starts_at > $3 "
        "AND r.remind_at > $2 AND r.remind_at <= $3",
        user, since, until,
    ):
        when = "Tomorrow" if row["kind"] == "day" else "In 1 hour"
        place = f" · {row['location']}" if row["location"] else ""
        found.append({"key": f"cal:{row['id']}", "due_at": row["remind_at"], "source": "calendar",
                      "title": f"{when}: {row['title']}", "body": calendar._fmt_when(row["starts_at"]) + place})

    for row in await pool.fetch(
        f"SELECT {recurring._COLUMNS}, created_at FROM recurring_notification "
        "WHERE user_id = $1 AND canceled_at IS NULL AND paused_at IS NULL",
        user,
    ):
        schedule = recurring._row_schedule(row)
        cursor = max(since, row["created_at"])
        while (cursor := recurring.compute_next_fire(after=cursor, **schedule)) <= until:
            found.append({"key": f"rem:{row['id']}:{int(cursor.timestamp())}", "due_at": cursor,
                          "source": "reminder", "title": row["text"].splitlines()[0],
                          "body": recurring._describe(**schedule)})
    found.sort(key=lambda a: a["due_at"])
    for a in found:
        # dash.alert takes an 80-character title and a 300-character body.
        a["title"], a["body"] = calendar._truncate(a["title"], 80), calendar._truncate(a["body"], 300)
    return found[-FEED_LIMIT:]
