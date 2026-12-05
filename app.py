"""Lokales Grundgerüst der Abizeitung. Start: python app.py"""

import hashlib
import hmac
import os
import secrets
import sqlite3
import time
from contextlib import closing
from getpass import getpass
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from http.cookies import CookieError, SimpleCookie
from pathlib import Path
from urllib.parse import parse_qs, urlsplit


ROOT = Path(__file__).resolve().parent
DATABASE = ROOT / "daten" / "abizeitung.sqlite3"


def prepare_database(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(path)) as db:
        db.execute("""CREATE TABLE IF NOT EXISTS steckbriefe (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            wohnort TEXT,
            w_seminar TEXT NOT NULL,
            leistungsfach TEXT,
            lieblingscharakter TEXT,
            bestes_schulerlebnis TEXT,
            zukunftsplaene TEXT,
            geburtstag TEXT,
            lebensmotto TEXT
        )""")
        db.execute("""CREATE TABLE IF NOT EXISTS redaktionssitzungen (
            token_hash TEXT PRIMARY KEY, ablauf INTEGER NOT NULL
        )""")


def page(title, content):
    return f"""<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title} · Abizeitung</title>
  <link rel="stylesheet" href="/stil.css">
</head>
<body>
  <header><a href="/">Abizeitung</a><a href="#redaktion">Redaktion</a></header>
  <main><h1>{title}</h1>{content}</main>
</body>
</html>"""


class Handler(BaseHTTPRequestHandler):
    def session_key(self):
        cookies = SimpleCookie()
        try:
            cookies.load(self.headers.get("Cookie", ""))
        except CookieError:
            return ""
        token = cookies.get("abi_sitzung")
        return hashlib.sha256(token.value.encode()).hexdigest() if token else ""

    def render_home(self, error=False):
        content = "<p>Hier entsteht das Schülerformular für unsere Abizeitung.</p>"
        content += '<section id="redaktion"><h2>Redaktion</h2>'
        with closing(sqlite3.connect(self.server.database)) as db:
            signed_in = db.execute(
                "SELECT 1 FROM redaktionssitzungen WHERE token_hash = ? AND ablauf > ?",
                (self.session_key(), time.time()),
            ).fetchone()
            if signed_in:
                count = db.execute("SELECT COUNT(*) FROM steckbriefe").fetchone()[0]
                message = f"Eingegangene Steckbriefe: {count}" if count else "Noch keine Steckbriefe eingegangen."
                content += f'<p>{message}</p><form method="post" action="/"><button name="aktion" value="sperren">Abmelden</button></form>'
            else:
                if error:
                    content += '<p role="alert">Das Passwort stimmt nicht.</p>'
                content += """<form method="post" action="/">
                  <label for="passwort">Redaktionspasswort</label>
                  <input id="passwort" name="passwort" type="password" autocomplete="current-password" required>
                  <button name="aktion" value="anmelden">Freischalten</button>
                </form>"""
        self.reply(401 if error else 200, page("Dein Steckbrief", content + "</section>"))

    def reply(self, status, content, mime="text/html; charset=utf-8", headers=()):
        data = content.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        for name, value in headers:
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == "/":
            self.render_home()
        elif self.path == "/redaktion":
            self.reply(303, "", headers=[("Location", "/#redaktion")])
        elif self.path == "/stil.css":
            self.reply(200, (ROOT / "stil.css").read_text(encoding="utf-8"), "text/css; charset=utf-8")
        else:
            self.reply(404, "Seite nicht gefunden.")

    def do_POST(self):
        if self.path != "/":
            return self.reply(404, "Seite nicht gefunden.")
        origin = self.headers.get("Origin")
        if origin and urlsplit(origin).netloc != self.headers.get("Host"):
            return self.reply(403, "Anfrage abgelehnt.")
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 8192:
                raise ValueError
            data = parse_qs(self.rfile.read(size).decode(), max_num_fields=4)
        except ValueError:
            return self.reply(400, "Ungültige Eingabe.")
        action = data.get("aktion", [])
        if action == ["anmelden"]:
            password = data.get("passwort", [""])[0].encode()
            if not hmac.compare_digest(password, self.server.password):
                return self.render_home(error=True)
            token = secrets.token_urlsafe(32)
            lifetime = 8 * 60 * 60
            with closing(sqlite3.connect(self.server.database)) as db, db:
                db.execute("DELETE FROM redaktionssitzungen WHERE ablauf <= ? OR token_hash = ?", (time.time(), self.session_key()))
                db.execute("INSERT INTO redaktionssitzungen VALUES (?, ?)",
                           (hashlib.sha256(token.encode()).hexdigest(), int(time.time()) + lifetime))
        elif action == ["sperren"]:
            with closing(sqlite3.connect(self.server.database)) as db, db:
                db.execute("DELETE FROM redaktionssitzungen WHERE token_hash = ?", (self.session_key(),))
            token, lifetime = "", 0
        else:
            return self.reply(400, "Unbekannte Aktion.")
        cookie = f"abi_sitzung={token}; Path=/; HttpOnly; SameSite=Strict; Max-Age={lifetime}"
        self.reply(303, "", headers=[("Location", "/#redaktion"), ("Set-Cookie", cookie)])


def create_server(password, database=DATABASE, port=8000):
    if not password.strip():
        raise ValueError("Bitte ein Redaktionspasswort eingeben.")
    prepare_database(database)
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    with closing(sqlite3.connect(database)) as db, db:
        db.execute("DELETE FROM redaktionssitzungen")
    server.database = database
    server.password = password.encode()
    return server


if __name__ == "__main__":
    password = os.environ.get("ABI_REDAKTION_PASSWORT") or getpass("Redaktionspasswort für diesen Start: ")
    with create_server(password) as server:
        print("Abizeitung: http://127.0.0.1:8000", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
