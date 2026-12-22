import importlib
import sys

from fastapi.testclient import TestClient


def test_hosted_frontend_and_api(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'sandbox.db'}")
    monkeypatch.setenv("SESSION_SECRET", "test-only-session-secret")
    monkeypatch.setenv("SESSION_HTTPS_ONLY", "true")
    (tmp_path / "dist").mkdir()
    (tmp_path / "dist" / "index.html").write_text("<h1>VNORA</h1>")
    (tmp_path / "dist" / "asset.js").write_text("console.log('vnora')")
    for name in list(sys.modules):
        if name == "server" or name.startswith("server."):
            del sys.modules[name]
    hosted = importlib.import_module("server.hosted")

    with TestClient(hosted.app, base_url="https://testserver") as client:
        assert client.get("/dashboard", headers={"accept": "text/html"}).text == (
            "<h1>VNORA</h1>"
        )
        assert client.get("/asset.js").status_code == 200
        assert client.get("/missing.js").status_code == 404
        assert client.get("/api/state").status_code == 401
        response = client.post("/api/demo", json={"role": "hr"})
        assert response.status_code == 200
        assert "secure" in response.headers["set-cookie"].lower()

    importlib.import_module("server.store").engine.dispose()
