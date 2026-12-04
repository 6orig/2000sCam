#!/usr/bin/env python3
"""
HLcam Live Preview HTTP Server (0.0.0.0:8080).
Serves web/ assets and /HLcam.apk with permissive host/origin support for live browser preview.
"""

import http.server
import os
import socketserver

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB_DIR = os.path.join(ROOT, "web")
PORT = int(os.environ.get("PORT", "8080"))


class HLcamHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=WEB_DIR, **kwargs)

    def translate_path(self, path: str) -> str:
        clean = path.split("?", 1)[0].split("#", 1)[0]
        if clean in ("/HLcam.apk", "/releases/HLcam.apk"):
            return os.path.join(ROOT, "HLcam.apk")
        return super().translate_path(path)

    def end_headers(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def guess_type(self, path: str) -> str:
        if path.endswith(".apk"):
            return "application/vnd.android.package-archive"
        return super().guess_type(path)


class ReusableTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True


if __name__ == "__main__":
    with ReusableTCPServer(("0.0.0.0", PORT), HLcamHandler) as httpd:
        print(f"HLcam live preview listening on http://0.0.0.0:{PORT}")
        httpd.serve_forever()
