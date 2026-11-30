"""The bot's features as a private HTTPS API, for when Telegram is out of reach.

Runs as its own process (`python -m bot.api`) and shares only the database and the
query functions with the Telegram bot. It holds no Telegram token and runs no
reminder loop, so it can neither fight over getUpdates nor double-send a reminder.
"""
