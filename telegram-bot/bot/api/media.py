"""/youtube_audio and /video_audio over HTTP, and the temporary files they hand out.

A pane's call is cut off after 10 s and 2 MB, and can't upload more than 256 KB. So
conversions are jobs you poll, results are links that open in the browser, and a
video is uploaded through a one-time page rather than through the pane.
"""

from __future__ import annotations

import asyncio
import logging
import secrets
import shutil
import tempfile
import time
from dataclasses import dataclass, field
from html import escape
from pathlib import Path
from typing import Any
from urllib.parse import quote

from aiohttp import web

from bot.api.core import CONFIG, ApiError, bad, body, missing, public, reply, text
from bot.tools import video_audio as va
from bot.tools import youtube_audio as yt

log = logging.getLogger("bot.api")

FILE_TTL = 30 * 60
UPLOAD_TTL = 15 * 60
JOB_TTL = 60 * 60
MAX_FILES = 20
MAX_JOBS = 50
MAX_OPEN_UPLOADS = 5
_MB = 1024 * 1024

# Text playlists make ffmpeg open other files and addresses; a real video never
# starts like this.
_PLAYLIST_MARKS = (b"#EXTM3U", b"ffconcat", b"<?xml", b"<MPD", b"[playlist]")


def _link(request: web.Request, path: str) -> str:
    base = request.app[CONFIG].public_url or f"{request.scheme}://{request.host}"
    return f"{base}{path}"


@dataclass
class _File:
    path: Path
    name: str
    content_type: str
    expires: float


class Files:
    """Temporary downloads. Whoever holds a link can fetch it until it expires."""

    def __init__(self) -> None:
        self.dir = Path(tempfile.mkdtemp(prefix="botapi-"))
        self._files: dict[str, _File] = {}

    def sweep(self) -> None:
        now = time.monotonic()
        for token in [t for t, f in self._files.items() if f.expires <= now]:
            self._drop(token)

    def _drop(self, token: str) -> None:
        self._files.pop(token).path.unlink(missing_ok=True)

    def _register(self, name: str, content_type: str) -> tuple[str, Path]:
        self.sweep()
        while len(self._files) >= MAX_FILES:
            self._drop(next(iter(self._files)))
        token = secrets.token_urlsafe(32)
        path = self.dir / secrets.token_hex(16)
        self._files[token] = _File(path, name, content_type, time.monotonic() + FILE_TTL)
        return token, path

    def add_bytes(self, request: web.Request, data: bytes, name: str, content_type: str) -> dict[str, Any]:
        token, path = self._register(name, content_type)
        path.write_bytes(data)
        return {"url": _link(request, f"/f/{token}"), "filename": name, "bytes": len(data), "expires_in": FILE_TTL}

    def adopt(self, source: Path, name: str, content_type: str) -> str:
        token, path = self._register(name, content_type)
        shutil.move(source, path)
        return token

    def get(self, token: str) -> _File | None:
        self.sweep()
        return self._files.get(token)


@dataclass
class Job:
    id: str
    kind: str
    created: float
    state: dict[str, Any] = field(default_factory=lambda: {"phase": "starting", "percent": 0.0})
    status: str = "working"  # working | done | failed
    error: str | None = None
    token: str | None = None
    size: int = 0
    bitrate: int = 0


@dataclass
class Upload:
    expires: float
    used: bool = False
    job: Job | None = None


class Jobs:
    def __init__(self, files: Files) -> None:
        self.files = files
        self.jobs: dict[str, Job] = {}
        self.uploads: dict[str, Upload] = {}
        self.busy = False
        self._tasks: set[asyncio.Task] = set()

    def sweep(self) -> None:
        now = time.monotonic()
        for key in [k for k, j in self.jobs.items() if j.status != "working" and now - j.created > JOB_TTL]:
            del self.jobs[key]
        for key in [
            k for k, u in self.uploads.items()
            if now > u.expires and (not u.used or (u.job is not None and u.job.id not in self.jobs))
        ]:
            del self.uploads[key]
        self.files.sweep()

    def reserve(self) -> None:
        """One conversion at a time, as in the bot: ffmpeg would starve the API."""
        if self.busy:
            raise ApiError(409, "busy", "A conversion is already running. Wait for it to finish.")
        self.busy = True

    def start(self, kind: str, work) -> Job:
        """Run `work(job)` in the background. The caller has already reserved the slot."""
        self.sweep()
        while len(self.jobs) >= MAX_JOBS:
            del self.jobs[next(iter(self.jobs))]
        job = Job(secrets.token_urlsafe(12), kind, time.monotonic())
        self.jobs[job.id] = job
        task = asyncio.create_task(self._run(job, work))
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)
        return job

    async def _run(self, job: Job, work) -> None:
        try:
            await work(job)
            job.state.update(phase="done", percent=100.0)
            job.status = "done"
        except va.ConversionError as error:
            job.status, job.error = "failed", str(error).removeprefix("❌ ")
        except Exception:  # noqa: BLE001 - yt-dlp and ffmpeg raise many types
            log.exception("%s job failed", job.kind)
            job.status, job.error = "failed", "Download or conversion failed."
        except BaseException:
            job.status, job.error = "failed", "The server stopped."
            raise
        finally:
            self.busy = False

    async def close(self) -> None:
        for task in list(self._tasks):
            task.cancel()
        await asyncio.gather(*self._tasks, return_exceptions=True)
        shutil.rmtree(self.files.dir, ignore_errors=True)


FILES: web.AppKey[Files] = web.AppKey("files", Files)
JOBS: web.AppKey[Jobs] = web.AppKey("jobs", Jobs)


def _job_view(request: web.Request, job: Job) -> dict[str, Any]:
    view: dict[str, Any] = {
        "id": job.id, "kind": job.kind, "status": job.status,
        "phase": job.state["phase"], "percent": round(job.state.get("percent") or 0.0),
        "title": job.state.get("title"), "error": job.error,
    }
    if job.status == "done":
        alive = job.token is not None and request.app[FILES].get(job.token) is not None
        view.update(url=_link(request, f"/f/{job.token}") if alive else None,
                    bytes=job.size, bitrate_kbps=job.bitrate, expired=not alive)
    return view


def _safe_name(title: str) -> str:
    kept = "".join(c for c in title if c.isprintable() and c not in '\\/:*?"<>|').strip(" .")
    return f"{kept[:64] or 'audio'}.mp3"


def _finish(files: Files, job: Job, audio: Path, title: str, bitrate: int) -> None:
    job.size, job.bitrate = audio.stat().st_size, bitrate
    job.token = files.adopt(audio, _safe_name(title), "audio/mpeg")


def _pick_bitrate(duration: int) -> int:
    bitrate = yt.choose_bitrate(duration)
    if bitrate is None:
        raise va.ConversionError(f"That is {duration // 60} min long, which is too long to convert.")
    return bitrate


# --- YouTube -----------------------------------------------------------------


async def youtube_start(request: web.Request) -> web.Response:
    """Start turning a YouTube link into MP3. {url} Then poll the job."""
    raw = text(await body(request), "url", 2048)
    try:
        url = yt.parse_youtube_url(raw)
    except yt.InvalidYoutubeUrl as error:
        raise bad(str(error)) from None
    jobs = request.app[JOBS]

    async def work(job: Job) -> None:
        loop = asyncio.get_running_loop()
        try:
            info = await loop.run_in_executor(None, yt._fetch_metadata, url)
        except Exception as error:  # noqa: BLE001 - yt-dlp raises many types
            log.warning("metadata failed for %s: %s", url, error)
            raise va.ConversionError(yt._explain_failure(error)) from None
        if info.get("is_live") or info.get("live_status") in ("is_live", "is_upcoming"):
            raise va.ConversionError("That is a live stream. Try again once it has ended.")
        title = info.get("title") or "video"
        job.state["title"] = title
        bitrate = _pick_bitrate(int(info.get("duration") or 0))
        with tempfile.TemporaryDirectory(prefix="ytaudio-") as tmp:
            audio = await loop.run_in_executor(
                None, yt._download_audio, url, Path(tmp), job.state, bitrate
            )
            _finish(jobs.files, job, audio, title, bitrate)

    jobs.reserve()
    return reply({"job": _job_view(request, jobs.start("youtube", work))}, 202)


async def job_get(request: web.Request) -> web.Response:
    """A conversion's progress, and its download link once done."""
    request.app[JOBS].sweep()
    job = request.app[JOBS].jobs.get(request.match_info["job"])
    if job is None:
        raise missing("job")
    return reply({"job": _job_view(request, job)})


# --- video upload ------------------------------------------------------------


async def upload_link(request: web.Request) -> web.Response:
    """A one-time page for uploading a video (up to 100 MB) to turn into MP3."""
    jobs = request.app[JOBS]
    jobs.sweep()
    waiting = [k for k, u in jobs.uploads.items() if not u.used]
    for key in waiting[: max(0, len(waiting) - MAX_OPEN_UPLOADS + 1)]:
        del jobs.uploads[key]
    token = secrets.token_urlsafe(32)
    jobs.uploads[token] = Upload(time.monotonic() + UPLOAD_TTL)
    return reply({"url": _link(request, f"/u/{token}"), "expires_in": UPLOAD_TTL}, 201)


_PAGE = """<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">{head}<title>Video to MP3</title>
<style>body{{font:17px/1.5 system-ui,sans-serif;max-width:30rem;margin:12vh auto;padding:0 20px;
color-scheme:light dark}}button,input{{font:inherit;margin:.5rem 0}}button{{padding:.5rem 1.2rem}}</style>
</head><body><h1>Video to MP3</h1>{body}</body></html>"""


def _page(content: str, status: int = 200, *, refresh: bool = False) -> web.Response:
    html = _PAGE.format(head='<meta http-equiv="refresh" content="3">' if refresh else "", body=content)
    return web.Response(
        text=html, status=status, content_type="text/html",
        headers={"Content-Security-Policy":
                 "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"},
    )


_GONE = "<p>This link has expired or was already used. Ask for a new one.</p>"


def _upload(request: web.Request) -> Upload | None:
    request.app[JOBS].sweep()
    return request.app[JOBS].uploads.get(request.match_info["token"])


@public
async def upload_page(request: web.Request) -> web.Response:
    upload = _upload(request)
    if upload is None:
        return _page(_GONE, 404)
    if not upload.used:
        return _page('<p>Choose a video, up to 100 MB.</p><form method="post" enctype="multipart/form-data">'
                     '<input type="file" name="video" accept="video/*" required><br>'
                     "<button>Convert to MP3</button></form>")
    job = upload.job
    if job is None:
        return _page("<p>Uploading…</p>", refresh=True)
    if job.status == "working":
        return _page(f"<p>{escape(job.state['phase'].title())}… {job.state.get('percent') or 0:.0f}%</p>", refresh=True)
    if job.status == "failed":
        return _page(f"<p>{escape(job.error or 'It failed.')}</p>")
    if job.token is None or request.app[FILES].get(job.token) is None:
        return _page(_GONE, 404)
    return _page(f'<p><a href="/f/{escape(job.token)}">Download the MP3</a> '
                 f"({job.size / _MB:.1f} MB, {job.bitrate} kbps)</p>")


@public
async def upload_receive(request: web.Request) -> web.StreamResponse:
    upload, jobs = _upload(request), request.app[JOBS]
    if upload is None or upload.used:
        return _page(_GONE, 404)
    if jobs.busy:
        return _page("<p>Another conversion is running. Go back and try again in a minute.</p>", 409)
    jobs.reserve()
    upload.used = True
    folder = Path(tempfile.mkdtemp(prefix="vidaudio-"))
    started = False
    try:
        name = await _receive(request, folder / "source")

        async def work(job: Job) -> None:
            try:
                await _convert_video(jobs.files, job, folder, name)
            finally:
                shutil.rmtree(folder, ignore_errors=True)

        upload.job = jobs.start("video", work)
        started = True
    except (ConnectionError, TimeoutError):
        # The browser went away or stalled; the link is still good for another try.
        return _page("<p>The upload was interrupted. Go back and try again.</p>", 400)
    except (ValueError, va.ConversionError) as error:
        upload.used = False  # a wrong file shouldn't cost the link
        message = str(error) if isinstance(error, va.ConversionError) else "That upload was not readable."
        return _page(f"<p>{escape(message)}</p>", 400)
    finally:
        if not started:
            upload.used = False
            jobs.busy = False
            shutil.rmtree(folder, ignore_errors=True)
    # Post/redirect/get, so a refresh shows progress rather than uploading again.
    return web.Response(status=303, headers={"Location": request.path})


async def _receive(request: web.Request, target: Path) -> str:
    if request.content_type != "multipart/form-data":
        raise va.ConversionError("Choose a video first.")
    async with asyncio.timeout(UPLOAD_TTL):
        async for part in await request.multipart():
            if getattr(part, "name", None) != "video" or not part.filename:
                continue
            size = 0
            with target.open("wb") as out:
                while chunk := await part.read_chunk(256 * 1024):
                    size += len(chunk)
                    if size > va.MAX_VIDEO_BYTES:
                        raise va.ConversionError(f"That video is over {va.MAX_VIDEO_BYTES // _MB} MB.")
                    out.write(chunk)
            with target.open("rb") as probe:
                head = probe.read(256).lstrip(b"\xef\xbb\xbf \t\r\n")
            if not size or head.startswith(_PLAYLIST_MARKS):
                raise va.ConversionError("I could not read that file as a video.")
            return Path(part.filename).stem or "video"
    raise va.ConversionError("Choose a video first.")


async def _convert_video(files: Files, job: Job, folder: Path, name: str) -> None:
    job.state.update(phase="converting", title=name)
    duration, has_audio = await va._probe(folder / "source")
    if not has_audio:
        raise va.ConversionError("That video has no sound.")
    bitrate = _pick_bitrate(int(duration))
    await va._transcode(folder / "source", folder / "audio.mp3", bitrate, duration, job.state)
    _finish(files, job, folder / "audio.mp3", name, bitrate)


# --- downloads ---------------------------------------------------------------


@public
async def download(request: web.Request) -> web.StreamResponse:
    found = request.app[FILES].get(request.match_info["token"])
    if found is None:
        return _page(_GONE, 404)
    return web.FileResponse(
        found.path,
        headers={
            "Content-Type": found.content_type,
            "Content-Disposition": f"attachment; filename*=UTF-8''{quote(found.name, safe='')}",
            "Content-Security-Policy": "sandbox; default-src 'none'",
        },
    )
