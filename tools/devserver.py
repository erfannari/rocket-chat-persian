#!/usr/bin/env python3
"""Tiny static server + POST sink used while developing the theme.

GET  /<path>      -> serve files from the project root
POST /save?name=x -> write the raw request body to <project>/.capture/x
"""
import http.server
import os
import socketserver
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CAPTURE = ROOT / ".capture"
CAPTURE.mkdir(exist_ok=True)
PORT = 8899


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_POST(self):  # noqa: N802
        parsed = urllib.parse.urlparse(self.path)
        name = urllib.parse.parse_qs(parsed.query).get("name", ["capture.txt"])[0]
        name = os.path.basename(name)
        length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(length)
        target = CAPTURE / name
        target.write_bytes(body)
        self.send_response(200)
        self.send_header("Content-Type", "text/plain")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(str(target).encode())

    def do_OPTIONS(self):  # noqa: N802
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.end_headers()

    def log_message(self, fmt, *args):
        print(fmt % args, flush=True)


with socketserver.ThreadingTCPServer(("127.0.0.1", PORT), Handler) as httpd:
    httpd.allow_reuse_address = True
    print(f"serving {ROOT} on http://127.0.0.1:{PORT}", flush=True)
    httpd.serve_forever()
