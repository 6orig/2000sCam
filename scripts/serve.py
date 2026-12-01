#!/usr/bin/env python3
"""Live preview & APK download server for 2000sCam (binds 0.0.0.0:8080)."""

import http.server
import os
import socketserver

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB_DIR = os.path.join(ROOT, "web")
APK_PATH = os.path.join(ROOT, "releases", "2000sCam.apk")
PORT = int(os.environ.get("PORT", "8080"))


class CamHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=WEB_DIR, **kwargs)

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path in ("/2000sCam.apk", "/releases/2000sCam.apk") and os.path.exists(APK_PATH):
            size = os.path.getsize(APK_PATH)
            self.send_response(200)
            self.send_header("Content-Type", "application/vnd.android.package-archive")
            self.send_header("Content-Disposition", 'attachment; filename="2000sCam.apk"')
            self.send_header("Content-Length", str(size))
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            with open(APK_PATH, "rb") as f:
                self.wfile.write(f.read())
            return
        return super().do_GET()

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        super().end_headers()


class ReusableTCPServer(socketserver.TCPServer):
    allow_reuse_address = True


if __name__ == "__main__":
    with ReusableTCPServer(("0.0.0.0", PORT), CamHandler) as httpd:
        print(f"2000sCam Live Preview running on http://0.0.0.0:{PORT}")
        httpd.serve_forever()
