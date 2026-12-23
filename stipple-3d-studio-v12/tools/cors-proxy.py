#!/usr/bin/env python3
"""STIPPLE v1.2 — tiny local CORS proxy for the AI 3D bridge (Tripo / Meshy).

Why this exists
  Tripo and Meshy both refuse direct browser cross-origin calls (CORS), and
  their result CDNs usually omit CORS headers too. This script runs on YOUR
  machine, forwards only the requests STIPPLE sends, and adds CORS headers so
  the browser accepts the reply.

Usage
  python3 tools/cors-proxy.py                 # listens on http://localhost:8787
  python3 tools/cors-proxy.py --port 9000
  python3 tools/cors-proxy.py --help

Then in STIPPLE → 01 SOURCE → AI 3D · 360° (API):
  Local proxy URL = http://localhost:8787

Protocol
  <proxy>/?url=<url-encoded absolute upstream URL>
  Method, Authorization / Content-Type headers and body are forwarded as-is.
  Only https:// targets are allowed (add --allow-local to test against
  http://127.0.0.1 mock servers). API keys are never logged or stored.
"""
import argparse
import json
import sys
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ALLOW_HEADERS = ("authorization", "content-type", "accept", "accept-language", "x-requested-with")
EXPOSE = "Retry-After, Location, Content-Type, Content-Length"


class ProxyServer(ThreadingHTTPServer):
    allow_local = False
    daemon_threads = True


class Handler(BaseHTTPRequestHandler):
    server_version = "StippleCorsProxy/1.2"
    protocol_version = "HTTP/1.1"

    # ── CORS headers ────────────────────────────────────────────────────
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
        req_headers = self.headers.get("Access-Control-Request-Headers") or "authorization, content-type"
        self.send_header("Access-Control-Allow-Headers", req_headers)
        self.send_header("Access-Control-Max-Age", "600")
        self.send_header("Access-Control-Expose-Headers", EXPOSE)

    def _send_json(self, code, payload):
        data = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self._cors()
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    # ── forwarding ──────────────────────────────────────────────────────
    def _handle(self):
        parsed = urllib.parse.urlsplit(self.path)
        if parsed.path not in ("/", ""):
            self._send_json(404, {"error": "Use /?url=<encoded https URL>", "proxy": "stipple-cors-proxy"})
            return
        qs = urllib.parse.parse_qs(parsed.query)
        target = (qs.get("url") or [""])[0].strip()
        if not target:
            self._send_json(400, {"error": "Missing ?url=<encoded upstream URL>", "proxy": "stipple-cors-proxy"})
            return
        t = urllib.parse.urlsplit(target)
        is_https = t.scheme == "https"
        is_local = self.server.allow_local and t.scheme == "http" and t.hostname in ("127.0.0.1", "localhost")
        if (not is_https and not is_local) or not t.netloc:
            self._send_json(403, {"error": "Only https:// upstream URLs are allowed (use --allow-local for http://127.0.0.1 tests)", "proxy": "stipple-cors-proxy"})
            return

        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length) if length > 0 else None

        headers = {}
        for h in ALLOW_HEADERS:
            v = self.headers.get(h)
            if v:
                headers[h] = v
        headers.setdefault("Accept", "*/*")
        if body is not None:
            headers["Content-Length"] = str(len(body))

        req = urllib.request.Request(target, data=body, headers=headers, method=self.command)
        opener = urllib.request.build_opener()
        try:
            resp = opener.open(req, timeout=180)
            status, rheaders, data = resp.status, resp.headers, resp.read()
        except urllib.error.HTTPError as e:
            status, rheaders, data = e.code, e.headers, e.read()
        except Exception as e:  # noqa: BLE001 — report any upstream failure cleanly
            self._send_json(502, {"error": "Upstream request failed: %s" % e, "proxy": "stipple-cors-proxy"})
            return

        self.send_response(status)
        self._cors()
        ct = rheaders.get("Content-Type")
        if ct:
            self.send_header("Content-Type", ct)
        for h in ("Retry-After", "Location", "Content-Disposition"):
            v = rheaders.get(h)
            if v:
                self.send_header(h, v)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        try:
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError):
            pass
        sys.stdout.write("· %-4s %s%s → %s (%d bytes)\n" % (self.command, t.hostname, t.path[:56], status, len(data)))
        sys.stdout.flush()

    do_GET = _handle
    do_POST = _handle
    do_PUT = _handle
    do_PATCH = _handle
    do_DELETE = _handle

    def log_message(self, fmt, *args):  # quiet: never logs headers / keys
        pass


def main():
    ap = argparse.ArgumentParser(description="STIPPLE v1.2 — local CORS proxy for Tripo / Meshy")
    ap.add_argument("--port", type=int, default=8787, help="port to listen on (default 8787)")
    ap.add_argument("--host", default="127.0.0.1", help="bind address (default 127.0.0.1 — local only)")
    ap.add_argument("--allow-local", action="store_true", help="also allow http://127.0.0.1 targets (QA)")
    args = ap.parse_args()

    srv = ProxyServer((args.host, args.port), Handler)
    srv.allow_local = args.allow_local
    print("STIPPLE CORS proxy v1.2  ·  http://%s:%d" % (args.host, args.port))
    print("Paste that URL into STIPPLE → 01 SOURCE → AI 3D · 360° (API) → Local proxy URL")
    print("Press Ctrl+C to stop. Only requests carrying ?url= are forwarded; keys are never logged.")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nstopped.")


if __name__ == "__main__":
    main()
