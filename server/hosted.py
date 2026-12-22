"""Serve the built frontend and the API from the same origin."""

from .main import app

app.frontend("/", directory="dist", fallback="index.html")
