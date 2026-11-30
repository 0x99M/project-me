"""The HTTP API end to end, against a real Postgres.

Needs a throwaway database in TEST_DATABASE_URL (never DATABASE_URL: these tests
wipe what they touch) and is skipped without one.
"""

from __future__ import annotations

import asyncio
import os
import shutil
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

DSN = os.environ.get("TEST_DATABASE_URL")
pytestmark = pytest.mark.skipif(not DSN, reason="TEST_DATABASE_URL is not set")

from aiohttp import FormData  # noqa: E402
from aiohttp.test_utils import TestClient, TestServer  # noqa: E402

from bot import db  # noqa: E402
from bot.api import daily, media  # noqa: E402
from bot.api.app import ROUTES, create_app  # noqa: E402
from bot.api.config import ApiConfig, load_api_config  # noqa: E402
from bot.api.core import POOL  # noqa: E402
from bot.tools import calendar, money, recurring, todo  # noqa: E402

SECRET = "s" * 40
ME, OTHER = 111, 222
TABLES = "todo_item, money_txn, money_account, money_category, calendar_event, recurring_notification"


def run(scenario):
    async def go():
        pool = await db.create_pool(DSN)
        await db.migrate(pool)
        await pool.execute(f"TRUNCATE {TABLES} RESTART IDENTITY CASCADE")
        app = create_app(ApiConfig(SECRET, ME, DSN))
        async with TestClient(TestServer(app), headers={"Authorization": f"Bearer {SECRET}"}) as client:
            try:
                await scenario(client, pool)
            finally:
                await pool.close()

    asyncio.run(go())


async def call(client, method, path, body=None, *, want=200, **kwargs):
    async with client.request(method, path, json=body, **kwargs) as response:
        data = await response.json()
        assert response.status == want, (method, path, response.status, data)
        return data


# --- access ------------------------------------------------------------------


def test_every_route_refuses_without_the_secret():
    async def scenario(client, pool):
        paths = [(m, p) for m, p, _ in ROUTES] + [("GET", "/v1"), ("GET", "/nope"), ("GET", "/")]
        for method, path in paths:
            path = path.replace(r"{id:\d{1,18}}", "1").replace("{job}", "x")
            path = path.split("{ref")[0] + "1" if "{ref" in path else path
            for auth in ("", "Bearer ", "Bearer wrong", f"Basic {SECRET}", f"Bearer {SECRET}x",
                         f"Bearer {SECRET[:-1]}", "Bearer é"):
                await call(client, method, path, want=401, headers={"Authorization": auth})

    run(scenario)


def test_unknown_paths_and_health():
    async def scenario(client, pool):
        await call(client, "GET", "/nope", want=404)
        await call(client, "POST", "/v1/money", want=405)
        assert await call(client, "GET", "/healthz", headers={"Authorization": ""}) == {"ok": True}
        for path in ("/f/guess", "/u/guess"):
            async with client.get(path, headers={"Authorization": ""}) as response:
                assert response.status == 404
        async with client.get("/v1/todo") as response:
            assert response.headers["Cache-Control"] == "no-store"
            assert "Access-Control-Allow-Origin" not in response.headers

    run(scenario)


def test_index_lists_everything():
    async def scenario(client, pool):
        listed = (await call(client, "GET", "/v1"))["endpoints"]
        assert len(listed) == len(ROUTES) and all(e["what"] for e in listed)

    run(scenario)


def test_config_fails_closed(monkeypatch):
    monkeypatch.setattr("bot.api.config.load_dotenv", lambda: None)
    good = {"API_SECRET": SECRET, "API_USER_ID": "5", "DATABASE_URL": "postgres://x"}
    for key, value in {**good, "PORT": "1234"}.items():
        monkeypatch.setenv(key, value)
    assert load_api_config().user_id == 5
    assert SECRET not in repr(load_api_config())
    for key, value in [("API_SECRET", ""), ("API_SECRET", "short"), ("API_SECRET", "a b" * 20),
                       ("API_SECRET", "é" * 40), ("API_USER_ID", ""), ("API_USER_ID", "1,2"),
                       ("API_USER_ID", "0"), ("DATABASE_URL", ""), ("PORT", "x")]:
        with monkeypatch.context() as patch:
            patch.setenv(key, value)
            with pytest.raises(SystemExit):
                load_api_config()


def test_another_users_rows_are_invisible():
    async def scenario(client, pool):
        await money.ensure_seeded(pool, OTHER)
        account = (await money.list_accounts(pool, OTHER))[0]["id"]
        category = (await money.list_categories(pool, OTHER, "expense"))[0]["id"]
        txn = await money.add_txn(pool, OTHER, account, category, "expense", money.Decimal(5), None, money.today())
        group = await money.add_transfer(pool, OTHER, account, account, money.Decimal(5), None, money.today())
        await todo.add_item(pool, OTHER, "theirs")
        item = await pool.fetchval("SELECT id FROM todo_item")
        soon = datetime.now(timezone.utc) + timedelta(days=3)
        event, _ = await calendar.add_event(pool, OTHER, OTHER, "theirs", soon)
        rem = await recurring.add_notification(
            pool, OTHER, OTHER, "theirs", kind="interval", at_time=None, weekdays=None, interval_min=5,
            window_start=None, window_end=None, next_fire=soon)
        await pool.execute("UPDATE recurring_notification SET created_at = now() - interval '1 day'")
        await pool.execute("UPDATE calendar_reminder SET remind_at = now() - interval '1 minute'")
        before = await snapshot(pool)

        assert (await call(client, "GET", "/v1/todo"))["items"] == []
        assert (await call(client, "GET", "/v1/events"))["events"] == []
        assert (await call(client, "GET", "/v1/reminders"))["reminders"] == []
        assert (await call(client, "GET", "/v1/alerts"))["alerts"] == []
        assert (await call(client, "GET", "/v1/money/transactions"))["transactions"] == []
        await call(client, "GET", "/v1/money/export/csv", want=404)
        for method, path, body, want in [
            ("PATCH", f"/v1/todo/{item}", {"done": True}, 404),
            ("DELETE", f"/v1/todo/{item}", None, 404),
            ("PUT", "/v1/todo/order", {"ids": [item]}, 400),
            ("DELETE", f"/v1/events/{event}", None, 404),
            ("PATCH", f"/v1/reminders/{rem}", {"paused": True}, 404),
            ("DELETE", f"/v1/reminders/{rem}", None, 404),
            ("POST", f"/v1/money/accounts/{account}/default", None, 404),
            ("DELETE", f"/v1/money/accounts/{account}", None, 404),
            ("DELETE", f"/v1/money/categories/{category}", None, 404),
            ("DELETE", f"/v1/money/transactions/{txn}", None, 404),
            ("DELETE", f"/v1/money/transactions/{group}", None, 404),
            ("POST", "/v1/money/transactions", {"kind": "expense", "amount": 1, "account_id": account}, 400),
            ("POST", "/v1/money/transactions", {"kind": "expense", "amount": 1, "category_id": category}, 400),
            ("POST", "/v1/money/transfers", {"from_id": account, "to_id": account + 1, "amount": 1}, 400),
        ]:
            await call(client, method, path, body, want=want)
        mine = (await call(client, "GET", "/v1/money/accounts"))["accounts"][0]["id"]
        await call(client, "POST", "/v1/money/transfers", {"from_id": mine, "to_id": account, "amount": 1}, want=400)
        assert await snapshot(pool) == before

    async def snapshot(pool):
        return [
            [tuple(r) for r in await pool.fetch(f"SELECT * FROM {t.strip()} WHERE user_id = {OTHER} ORDER BY id")]
            for t in TABLES.split(",")
        ]

    run(scenario)


# --- features ----------------------------------------------------------------


def test_todo():
    async def scenario(client, pool):
        for name in ("pray", "قراءة", "run"):
            data = await call(client, "POST", "/v1/todo", {"text": f"  {name} "}, want=201)
        ids = [i["id"] for i in data["items"]]
        assert [i["text"] for i in data["items"]] == ["pray", "قراءة", "run"]
        for _ in range(2):  # ticking twice is one tick
            data = await call(client, "PATCH", f"/v1/todo/{ids[1]}", {"done": True})
        assert data["done"] == 1 and data["items"][1]["done"]
        assert (await call(client, "GET", "/v1/todo/stats"))["items"][1]["streak"] == 1
        data = await call(client, "PUT", "/v1/todo/order", {"ids": ids[::-1]})
        assert [i["id"] for i in data["items"]] == ids[::-1]
        for wrong in ([], ids[:2], ids + [ids[0]], ids[:2] + [999], "x", [True, 1, 2], None):
            await call(client, "PUT", "/v1/todo/order", {"ids": wrong}, want=400)
        assert (await call(client, "PATCH", f"/v1/todo/{ids[1]}", {"done": False}))["done"] == 0
        assert (await call(client, "DELETE", f"/v1/todo/{ids[0]}"))["total"] == 2
        await call(client, "DELETE", f"/v1/todo/{ids[0]}", want=404)

    run(scenario)


def test_money_exact_to_the_fils():
    async def scenario(client, pool):
        view = await call(client, "GET", "/v1/money")
        cash = view["accounts"][0]
        assert cash["default"] and view["total"] == "0.000" and view["currency"] == "JOD"
        bank = (await call(client, "POST", "/v1/money/accounts", {"name": "Bank", "opening_balance": "-5.5"},
                           want=201))["accounts"][1]
        assert bank["balance"] == "-5.500"
        await call(client, "POST", "/v1/money/accounts", {"name": "BANK"}, want=409)

        path = "/v1/money/transactions"
        got = await call(client, "POST", path, {"kind": "income", "amount": "1,000.125", "category": "salary"}, want=201)
        assert got["balance"] == "1000.125" and got["transaction"]["category"] == "Salary"
        # 0.1 three times, as JSON numbers: a float would leave 0.30000000000000004.
        for _ in range(3):
            got = await call(client, "POST", path, {"kind": "expense", "amount": 0.1, "category": "food"}, want=201)
        assert got["balance"] == "999.825"
        moved = await call(client, "POST", "/v1/money/transfers",
                           {"from_id": cash["id"], "to_id": bank["id"], "amount": "99.825", "note": "n"}, want=201)
        assert [a["balance"] for a in moved["accounts"]] == ["900.000", "94.325"]

        rows = (await call(client, "GET", path))["transactions"]
        assert [r["kind"] for r in rows] == ["transfer", "expense", "expense", "expense", "income"]
        assert (rows[0]["account"], rows[0]["to_account"]) == ("Cash", "Bank")
        assert rows[0]["id"] == moved["transfer_id"]
        assert len((await call(client, "GET", path + "?limit=2"))["transactions"]) == 2
        assert (await call(client, "GET", path + "?period=2001"))["transactions"] == []

        view = await call(client, "GET", "/v1/money")
        assert (view["month"]["spent"], view["month"]["earned"]) == ("0.300", "1000.125")
        report = await call(client, "GET", "/v1/money/report")
        assert report["net"] == "999.825" and report["count"] == 4
        year = await call(client, "GET", f"/v1/money/report?period={money.today().year}")
        assert year["months"][0]["income"] == "1000.125"

        await call(client, "DELETE", f"/v1/money/accounts/{bank['id']}", want=409)
        left = await call(client, "DELETE", f"{path}/{moved['transfer_id']}")
        assert [a["balance"] for a in left["accounts"]] == ["999.825", "-5.500"]
        assert await pool.fetchval("SELECT count(*) FROM money_txn WHERE transfer_group IS NOT NULL") == 0
        await call(client, "DELETE", f"{path}/{moved['transfer_id']}", want=404)
        await call(client, "DELETE", f"{path}/{rows[1]['id']}")
        assert (await call(client, "POST", f"/v1/money/accounts/{bank['id']}/default"))["accounts"][0]["name"] == "Bank"

    run(scenario)


def test_money_rejects_bad_amounts_and_saves_nothing():
    async def scenario(client, pool):
        wrong = [0, -1, "0", "-1", "", "abc", "NaN", "Infinity", "1e12", "1e999999", 1e30, "0.0001", 1.2345,
                 True, None, [], {}, "99999999999999", "1_000", "١٢x"]
        for value in wrong:
            if value == "1_000":
                continue  # Decimal accepts underscores; it means 1000
            for kind in ("expense", "income"):
                await call(client, "POST", "/v1/money/transactions", {"kind": kind, "amount": value}, want=400)
        base = {"kind": "expense", "amount": 1}
        for extra in [{"kind": "transfer_in"}, {"kind": None}, {"date": "yesterday"}, {"date": "9999-01-01"},
                      {"date": 5}, {"note": "x" * 301}, {"note": "a\u0000b"}, {"note": "\ud800"}, {"note": 5},
                      {"account_id": 2**63}, {"account_id": 999}, {"account_id": True}, {"category": "nope"},
                      {"category": "Salary"}, {"category": "Food", "category_id": 1}]:
            await call(client, "POST", "/v1/money/transactions", {**base, **extra}, want=400)
        for raw in (b"{", b"[]", b"\xff", b'{"amount": NaN}', b"[" * 100_000, b'"x"', b'{"amount":1e9999999999999999999}'):
            async with client.post("/v1/money/transactions", data=raw) as response:
                assert response.status == 400, raw[:20]
        async with client.post("/v1/money/transactions", data=b"x" * 300_000) as response:
            assert response.status == 413
        for query in ("limit=0", "limit=x", "limit=99999999999", "period=2026-13", "period=x", "period=1999", "limit=%D9%A1"):
            await call(client, "GET", f"/v1/money/transactions?{query}", want=400)
        assert await pool.fetchval("SELECT count(*) FROM money_txn") == 0

    run(scenario)


def test_first_panes_loading_together_seed_once():
    async def scenario(client, pool):
        await asyncio.gather(*[call(client, "GET", "/v1/money") for _ in range(12)])
        assert await pool.fetchval("SELECT count(*) FROM money_account") == 1

    run(scenario)


def test_a_retry_never_records_twice():
    async def scenario(client, pool):
        path, body = "/v1/money/transactions", {"kind": "expense", "amount": 7}
        key = {"Idempotency-Key": "abc"}
        answers = await asyncio.gather(*[call(client, "POST", path, body, want=201, headers=key) for _ in range(8)])
        assert len({str(a) for a in answers}) == 1
        assert await pool.fetchval("SELECT count(*) FROM money_txn") == 1
        await call(client, "POST", path, {**body, "amount": 8}, want=409, headers=key)
        # A refused request frees its key, and the query form works where headers can't.
        await call(client, "POST", path + "?idempotency_key=q", {**body, "amount": 0}, want=400)
        for _ in range(2):
            await call(client, "POST", path + "?idempotency_key=q", body, want=201)
        assert await pool.fetchval("SELECT count(*) FROM money_txn") == 2
        # Without a key, two calls are two spends.
        for _ in range(2):
            await call(client, "POST", path, body, want=201)
        assert await pool.fetchval("SELECT count(*) FROM money_txn") == 4
        # The key is no way around the secret.
        await call(client, "POST", path, body, want=401, headers={**key, "Authorization": "Bearer x"})

    run(scenario)


def test_a_hung_up_caller_still_gets_one_write():
    async def scenario(client, pool):
        real = money.add_txn

        async def slow(*args):
            await asyncio.sleep(0.4)
            return await real(*args)

        money.add_txn = slow
        try:
            path, body, key = "/v1/money/transactions", {"kind": "expense", "amount": 7}, {"Idempotency-Key": "k"}
            with pytest.raises(asyncio.TimeoutError):
                async with asyncio.timeout(0.1):
                    await call(client, "POST", path, body, headers=key)
            await call(client, "POST", path, body, want=201, headers=key)
        finally:
            money.add_txn = real
        assert await pool.fetchval("SELECT count(*) FROM money_txn") == 1

    run(scenario)


def test_calendar():
    async def scenario(client, pool):
        day = (datetime.now(calendar.TIMEZONE) + timedelta(days=5)).strftime("%d-%m-%Y")
        got = await call(client, "POST", "/v1/events", {"text": f"interview at 14:00 {day}"}, want=201)
        assert got["event"]["title"] == "interview" and got["reminders"] == 2
        assert got["event"]["starts_at"].endswith("T14:00:00+03:00")
        assert await pool.fetchval("SELECT chat_id FROM calendar_event") == ME
        got = await call(client, "POST", "/v1/events",
                         {"title": "Call", "starts_at": "2099-01-02T09:30", "location": "Amman"}, want=201)
        assert got["event"]["starts_at"] == "2099-01-02T09:30:00+03:00"
        events = (await call(client, "GET", "/v1/events"))["events"]
        assert [e["title"] for e in events] == ["interview", "Call"]
        for wrong in ({"text": "hello"}, {"title": "x"}, {"title": "x", "starts_at": "soon"}, {},
                      {"title": "x", "starts_at": "0001-01-01T00:00"}, {"text": "x 10:00 01-01-9999"},
                      {"title": "x", "starts_at": 5}):
            await call(client, "POST", "/v1/events", wrong, want=400)
        await call(client, "DELETE", f"/v1/events/{events[0]['id']}")
        await call(client, "DELETE", f"/v1/events/{events[0]['id']}", want=404)

    run(scenario)


def test_reminders():
    async def scenario(client, pool):
        path = "/v1/reminders"
        made = [await call(client, "POST", path, body, want=201) for body in (
            {"text": "wake", "kind": "daily", "at": "7am"},
            {"text": "gym", "kind": "weekly", "at": "18:30", "weekdays": [5, 1, 1]},
            {"text": "water", "kind": "interval", "interval_minutes": 60, "window_start": "09:00", "window_end": "21:00"},
        )]
        assert [m["reminder"]["schedule"] for m in made] == [
            "Every day · 07:00", "Mon, Fri · 18:30", "Every day · every 1 hour · 09:00–21:00"]
        one = f"{path}/{made[0]['reminder']['id']}"
        paused = (await call(client, "PATCH", one, {"paused": True}))["reminder"]
        assert paused["paused"] and paused["next_at"] is None
        resumed = (await call(client, "PATCH", one, {"paused": False}))["reminder"]
        assert not resumed["paused"] and resumed["next_at"]
        for wrong in ({}, {"text": "x"}, {"text": "x", "kind": "daily"}, {"text": "x", "kind": "daily", "at": "25:00"},
                      {"text": "x", "kind": "weekly", "at": "7"}, {"text": "x", "kind": "weekly", "at": "7", "weekdays": [8]},
                      {"text": "x", "kind": "weekly", "at": "7", "weekdays": []},
                      {"text": "x", "kind": "interval"}, {"text": "x", "kind": "interval", "interval_minutes": 1},
                      {"text": "x", "kind": "interval", "interval_minutes": 60, "window_start": "09:00"},
                      {"text": "x", "kind": "interval", "interval_minutes": 60, "window_start": "21:00", "window_end": "09:00"}):
            await call(client, "POST", path, wrong, want=400)
        await call(client, "PATCH", one, {"paused": "yes"}, want=400)
        await call(client, "DELETE", one)
        assert len((await call(client, "GET", path))["reminders"]) == 2
        for _ in range(23):
            await call(client, "POST", path, {"text": "x", "kind": "daily", "at": "7"}, want=201)
        await call(client, "POST", path, {"text": "x", "kind": "daily", "at": "7"}, want=409)

    run(scenario)


def test_alerts_come_from_the_schedule_and_change_nothing():
    async def scenario(client, pool):
        now = datetime.now(timezone.utc)
        await call(client, "POST", "/v1/reminders", {"text": "water\nplease", "kind": "interval", "interval_minutes": 5}, want=201)
        await call(client, "POST", "/v1/events", {"title": "Meet", "starts_at": (now + timedelta(days=2)).isoformat()}, want=201)
        assert (await call(client, "GET", "/v1/alerts"))["alerts"] == []  # nothing due before it existed
        await pool.execute("UPDATE recurring_notification SET created_at = now() - interval '3 days'")
        await pool.execute("UPDATE calendar_reminder SET remind_at = now() - interval '2 minutes' WHERE kind = 'day'")
        state = "SELECT array_agg((sent_at)::text) FROM calendar_reminder"
        pointers = "SELECT next_fire_at, last_fired_at FROM recurring_notification"
        before = (await pool.fetchval(state), tuple(await pool.fetchrow(pointers)))

        hour = await call(client, "GET", "/v1/alerts", params={"since": (now - timedelta(hours=1)).isoformat()})
        rems = [a for a in hour["alerts"] if a["source"] == "reminder"]
        assert len(rems) == 12 and rems[0]["title"] == "water"
        assert [a["title"] for a in hour["alerts"] if a["source"] == "calendar"] == ["Tomorrow: Meet"]
        assert len({a["key"] for a in hour["alerts"]}) == 13
        # Polling from the last "now" continues exactly where it stopped.
        assert (await call(client, "GET", f"/v1/alerts?since={hour['now']}"))["alerts"] == []
        split = now - timedelta(minutes=30)
        first = await daily.due_between(pool, ME, now - timedelta(hours=1), split)
        second = await daily.due_between(pool, ME, split, now)
        whole = await daily.due_between(pool, ME, now - timedelta(hours=1), now)
        assert sorted(a["key"] for a in first + second) == sorted(a["key"] for a in whole)

        assert len((await call(client, "GET", "/v1/alerts?since=2001-01-01T00:00"))["alerts"]) == daily.FEED_LIMIT
        assert (await call(client, "GET", "/v1/alerts?since=2099-01-01T00:00"))["alerts"] == []
        await call(client, "GET", "/v1/alerts?since=x", want=400)
        assert before == (await pool.fetchval(state), tuple(await pool.fetchrow(pointers)))
        await pool.execute("UPDATE recurring_notification SET paused_at = now()")
        assert not [a for a in (await call(client, "GET", "/v1/alerts"))["alerts"] if a["source"] == "reminder"]

    run(scenario)


# --- files and conversions ---------------------------------------------------


def test_report_links_work_without_the_secret_then_expire():
    async def scenario(client, pool):
        await call(client, "POST", "/v1/money/transactions",
                   {"kind": "expense", "amount": 3, "note": "<script>قهوة</script>"}, want=201)
        pdf, sheet = await call(client, "GET", "/v1/money/report/pdf"), await call(client, "GET", "/v1/money/export/csv")
        for link, start in ((pdf, b"%PDF"), (sheet, b"\xef\xbb\xbfdate,")):
            path = "/f/" + link["url"].split("/f/")[1]
            async with client.get(path, headers={"Authorization": ""}) as response:
                data = await response.read()
                assert response.status == 200 and data.startswith(start) and len(data) == link["bytes"]
                assert response.headers["Content-Disposition"].startswith("attachment")
        client.app[media.FILES]._files[path[3:]].expires = 0
        async with client.get(path, headers={"Authorization": ""}) as response:
            assert response.status == 404
        for _ in range(media.MAX_FILES + 5):
            await call(client, "GET", "/v1/money/export/csv")
        assert len(list(client.app[media.FILES].dir.iterdir())) == media.MAX_FILES

    run(scenario)


async def finished(client, job):
    for _ in range(300):
        view = (await call(client, "GET", f"/v1/audio/jobs/{job}"))["job"]
        if view["status"] != "working":
            return view
        await asyncio.sleep(0.1)
    raise AssertionError("the job never finished")


def test_youtube_job(monkeypatch, tmp_path):
    def fetch(url):
        return {"title": 'Nice: "song"/..', "duration": 10}

    def download(url, folder, state, bitrate):
        (folder / "a.mp3").write_bytes(b"ID3" + b"x" * 1000)
        return folder / "a.mp3"

    async def scenario(client, pool):
        monkeypatch.setattr(media.yt, "_fetch_metadata", fetch)
        monkeypatch.setattr(media.yt, "_download_audio", download)
        url = {"url": "https://youtu.be/dQw4w9WgXcQ"}
        started = await call(client, "POST", "/v1/audio/youtube", url, want=202)
        await call(client, "POST", "/v1/audio/youtube", url, want=409)
        view = await finished(client, started["job"]["id"])
        assert view["status"] == "done" and view["bytes"] == 1003
        async with client.get("/f/" + view["url"].split("/f/")[1], headers={"Authorization": ""}) as response:
            assert (await response.read()).startswith(b"ID3")
            assert "/" not in response.headers["Content-Disposition"].split("''")[1]

        for bad_url in ("http://169.254.169.254/", "https://evil.com/watch?v=dQw4w9WgXcQ", "", 5,
                        "https://youtube.com@evil.com/watch?v=x", "file:///etc/passwd"):
            await call(client, "POST", "/v1/audio/youtube", {"url": bad_url}, want=400)

        def blocked(url):
            raise RuntimeError("Sign in to confirm you're not a bot")

        for fake, word in ((blocked, "refusing"), (lambda u: {"is_live": True}, "live"),
                           (lambda u: {"duration": 10**6}, "too long")):
            monkeypatch.setattr(media.yt, "_fetch_metadata", fake)
            job = (await call(client, "POST", "/v1/audio/youtube", url, want=202))["job"]["id"]
            view = await finished(client, job)
            assert view["status"] == "failed" and word in view["error"], view
        await call(client, "GET", "/v1/audio/jobs/nope", want=404)

    run(scenario)


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="needs ffmpeg")
def test_video_upload(tmp_path):
    def make(name, *args):
        subprocess.run(["ffmpeg", "-v", "error", "-y", *args, str(tmp_path / name)], check=True)
        return (tmp_path / name).read_bytes()

    tone = ["-f", "lavfi", "-i", "sine=duration=3"]
    picture = ["-f", "lavfi", "-i", "testsrc=duration=3:size=1280x720:rate=30"]
    video = make("v.mp4", *tone, *picture, "-c:v", "mpeg4", "-b:v", "8M")
    silent = make("s.mp4", *picture, "-c:v", "mpeg4")
    assert len(video) > 300_000  # past the JSON body cap, which must not apply here

    async def scenario(client, pool):
        out = {"Authorization": ""}

        async def new():
            return "/u/" + (await call(client, "POST", "/v1/audio/uploads", want=201))["url"].split("/u/")[1]

        async def send(path, data, name="my <b>clip</b>.mp4", field="video"):
            form = FormData()
            form.add_field(field, data, filename=name, content_type="video/mp4")
            async with client.post(path, data=form, headers=out, allow_redirects=False) as response:
                return response.status, await response.text()

        async def settle():
            for _ in range(200):
                if not client.app[media.JOBS].busy:
                    return
                await asyncio.sleep(0.1)

        path = await new()
        assert (await send(path, video))[0] == 303
        await settle()
        async with client.get(path, headers=out) as response:
            page = await response.text()
            assert "script-src" not in page and "default-src 'none'" in response.headers["Content-Security-Policy"]
        link = page.split('href="')[1].split('"')[0]
        async with client.get(link, headers=out) as response:
            mp3 = await response.read()
        (tmp_path / "out.mp3").write_bytes(mp3)
        probe = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=format_name,duration",
                                "-of", "csv=p=0", str(tmp_path / "out.mp3")], capture_output=True, text=True).stdout
        assert probe.startswith("mp3,3."), probe
        assert (await send(path, video))[0] == 404  # one use

        path = await new()
        for trick in (b"#EXTM3U\nfile:///etc/passwd", b"\n ffconcat version 1.0\nfile '/etc/passwd'", b""):
            status, page = await send(path, trick)
            assert status == 400 and "not read that file" in page
        assert (await send(path, video, field="other"))[0] == 400
        async with client.post(path, data=b"x", headers=out) as response:
            assert response.status == 400
        assert (await send(path, silent))[0] == 303  # a wrong file did not burn the link
        await settle()
        async with client.get(path, headers=out) as response:
            assert "no sound" in await response.text()

        path, media.va.MAX_VIDEO_BYTES = await new(), 1000
        try:
            assert "over" in (await send(path, video))[1]
        finally:
            media.va.MAX_VIDEO_BYTES = 100 * 1024 * 1024
        assert not client.app[media.JOBS].busy
        assert not list(Path("/tmp").glob("vidaudio-*"))
        first = await new()
        for _ in range(media.MAX_OPEN_UPLOADS):
            await new()
        assert (await send(first, video))[0] == 404

    run(scenario)


def test_the_api_never_touches_telegram():
    """It must start with no bot token and no reminder loop of its own."""
    source = "".join(p.read_text() for p in (Path(__file__).parent.parent / "bot/api").glob("*.py"))
    for forbidden in ("reminder_loop", "recurring_loop", "run_polling", "TELEGRAM_BOT_TOKEN", "send_message", "db.migrate"):
        assert forbidden not in source
