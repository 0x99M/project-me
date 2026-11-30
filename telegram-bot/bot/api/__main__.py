"""Entry point: python -m bot.api"""

from __future__ import annotations

import logging

from aiohttp import web

from bot.api.app import create_app
from bot.api.config import load_api_config
from bot.cookies import load_cookie_file
from bot.tools.youtube_audio import set_cookie_file


def main() -> None:
    logging.basicConfig(format="%(asctime)s %(levelname)s %(name)s: %(message)s", level=logging.INFO)
    config = load_api_config()
    set_cookie_file(load_cookie_file())
    # aiohttp's own access log prints raw paths, and file links carry their key in
    # the path; the guard middleware logs the route template instead.
    web.run_app(create_app(config), host="0.0.0.0", port=config.port, access_log=None, print=None)


if __name__ == "__main__":
    main()
