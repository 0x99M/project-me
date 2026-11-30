# The bot as an HTTPS API

The bot's features without Telegram. It runs as its own process from the same image
and shares only the database with the bot, so both work on the same data at once.
It needs no bot token and sends nothing to Telegram. The bot's own loops still
deliver reminders there, including ones created here.

## Deploying (Railway)

A second service from `0x99M/project-me`, beside `telegram-bot`:

- Root Directory `telegram-bot`, Custom Start Command `python -m bot.api`,
  healthcheck path `/healthz`, **1 replica** (jobs, links and retry keys live in memory).
- Variables:
  ```
  API_SECRET=<openssl rand -hex 32>
  API_USER_ID=${{telegram-bot.TELEGRAM_ALLOWED_USER_IDS}}
  DATABASE_URL=${{Postgres.DATABASE_URL}}
  YOUTUBE_COOKIES_B64=${{telegram-bot.YOUTUBE_COOKIES_B64}}
  ```
  `API_USER_ID` must be a single ID. Leave the bot token out: the API never needs it.
- Generate a public domain. No sleep mode if panes should answer at once.

It refuses to start without the secret, the user ID or the database. The bot applies
the migrations; the API never changes the schema. To revoke access, change
`API_SECRET`.

## Calling it

`Authorization: Bearer <API_SECRET>` on everything except `/healthz` and the
temporary links. Anything else is 401, unknown paths included. Bodies and answers are
JSON. `GET /v1` lists every endpoint.

- **Money** is JOD with 3 decimals, and comes back as a **string** (`"12.500"`).
  Show it as it is; don't do sums on it as a float. Send a string or a number; more
  than 3 decimals is refused.
- **Times** are Asia/Riyadh (UTC+3) ISO strings. One sent without an offset means
  Riyadh time. Dates are `YYYY-MM-DD`; weekdays are 1 (Monday) to 7 (Sunday).
- **Errors** look like `{"error": {"code", "message"}}`, and `message` is fit to show.
- **Retries:** send an `Idempotency-Key` header with every POST, PUT, PATCH and
  DELETE: a new random value per user action, the same one when retrying it. A pane's
  call gives up after 10 s without knowing whether it landed; the key makes retrying
  safe, so a spend is never recorded twice. (`?idempotency_key=` works too.) Keys are
  remembered for a day, or until the service restarts.

| Method | Path | Body / query |
| --- | --- | --- |
| GET | `/v1/todo` | today's routine: `{day, done, total, items:[{id, number, text, done}]}` |
| POST | `/v1/todo` | `{text}` |
| PATCH | `/v1/todo/{id}` | `{done: true\|false}` for today |
| DELETE | `/v1/todo/{id}` | archives it |
| PUT | `/v1/todo/order` | `{ids: [all ids in order]}` |
| GET | `/v1/todo/stats` | 30-day counts and streaks |
| GET | `/v1/events` | `?limit=20` |
| POST | `/v1/events` | `{title, starts_at, location?}` or `{text: "interview at 14:00 03-10-2026"}` (DD-MM-YYYY) |
| DELETE | `/v1/events/{id}` | cancels it |
| GET | `/v1/reminders` | recurring reminders |
| POST | `/v1/reminders` | `{text, kind, ...}`: `daily` + `at`; `weekly` + `at`, `weekdays`; `interval` + `interval_minutes` (5-1440), `weekdays?`, `window_start?`, `window_end?` |
| PATCH | `/v1/reminders/{id}` | `{paused: true\|false}` |
| DELETE | `/v1/reminders/{id}` | |
| GET | `/v1/alerts` | `?since=` what came due since then (at most 24 h back) |
| GET | `/v1/money` | balances, this month's totals, spending by category |
| GET | `/v1/money/accounts` | |
| POST | `/v1/money/accounts` | `{name, opening_balance?, emoji?}` |
| POST | `/v1/money/accounts/{id}/default` | |
| DELETE | `/v1/money/accounts/{id}` | archives it; must be empty and not the last |
| GET | `/v1/money/categories` | `{expense: [...], income: [...]}` |
| POST | `/v1/money/categories` | `{name, kind: expense\|income, emoji?}` |
| DELETE | `/v1/money/categories/{id}` | archives it |
| GET | `/v1/money/transactions` | `?limit=30&period=2026-11`; a transfer is one row |
| POST | `/v1/money/transactions` | `{kind: expense\|income, amount, category? or category_id?, account_id?, note?, date?}` |
| DELETE | `/v1/money/transactions/{id}` | the `id` from the list, transfers included |
| POST | `/v1/money/transfers` | `{from_id, to_id, amount, note?, date?}` |
| GET | `/v1/money/report` | `?period=2026-11` or `2026`, in numbers |
| GET | `/v1/money/report/pdf` | `?period=`; answers with a temporary link |
| GET | `/v1/money/export/csv` | full history; answers with a temporary link |
| POST | `/v1/audio/youtube` | `{url}`; answers 202 with a job |
| POST | `/v1/audio/uploads` | a one-time page to upload a video (100 MB) and get its MP3 |
| GET | `/v1/audio/jobs/{id}` | `status` is working, done (with `url`) or failed (with `error`) |

Links under `/f/` (files, 30 minutes) and `/u/` (upload pages, 15 minutes, one use)
open without the secret, so they can be opened from a pane. Whoever has the link can
use it until it expires. One conversion runs at a time; a second gets 409.

`/clean` has no counterpart: it only deletes Telegram messages.

## Using it from Dotpane

Dotpane's MCP server lets an agent (Claude Code, Cursor) **build panes**; the panes
then call this API with `dash.fetch`. It does not call outside tools itself.

1. Dotpane → Settings → AI agents: create a *Read and build* token (Max or Ultra), and
   `claude mcp add --transport http dotpane https://app.dotpane.com/api/v1/mcp --header "Authorization: Bearer <token>"`
2. Dotpane → Keys: add `BOT_API_SECRET` with the value of `API_SECRET`, allowed host =
   this API's hostname. The agent only ever sees the key's name.
3. Ask the agent for the panes, pointing it at this file.
4. On the canvas, in Edit, click each pane: pick the key under **Keys**, and under
   **Changes** switch the host on. Until then a pane an agent wrote can only read.

What a pane needs:

```json
{ "secrets": { "BOT_API_SECRET": { "label": "Bot API secret", "hosts": ["HOST"], "required": true } },
  "network": ["HOST"] }
```

```js
const HOST = 'HOST'; // the API's hostname
async function api(method, path, body) {
  const headers = { Authorization: 'Bearer {{secrets.BOT_API_SECRET}}' };
  if (method !== 'GET') headers['Idempotency-Key'] = crypto.randomUUID();
  if (body) headers['Content-Type'] = 'application/json';
  const res = await dash.fetch(`https://${HOST}/v1${path}`, {
    method, headers, body: body && JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error.message);
  return data;
}
```

Reminders, in place of Telegram's pushes:

```js
let since = await dash.storage.get('since');
dash.refresh(60, async () => {
  const feed = await api('GET', '/alerts' + (since ? `?since=${encodeURIComponent(since)}` : ''));
  for (const a of feed.alerts) await dash.alert({ title: a.title, body: a.body, key: a.key });
  since = feed.now;
  await dash.storage.set('since', since);
});
```

- **Alerts need the canvas open.** Dotpane runs nothing while every canvas is closed
  and pauses a pane that is off screen. The next run catches up on what was missed, up
  to 24 hours. Dotpane allows 10 alerts an hour per pane.
- Open a file or an upload page with `dash.openLink(url)` from a click. A pane can't
  download or upload by itself.
- Put the host and any text in the pane with `textContent`, never `innerHTML`.
- Don't use dash.fetch's `cache` here; the data changes as you use it.
- Keep these panes on a private canvas: whoever can use one can read what it shows.
