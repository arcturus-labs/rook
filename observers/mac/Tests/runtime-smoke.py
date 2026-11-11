#!/usr/bin/env python3
"""Native executable smoke against disposable loopback HTTP, not a Rook service.

Run after `swift build --package-path observers/mac -c release` in an active GUI
session with an eligible app focused. Never contacts the production service.
"""
import http.server
import json
import os
from pathlib import Path
import subprocess
import tempfile
import threading
import time

executable = Path(__file__).resolve().parents[1] / ".build/release/rook-mac-observer"


def smoke(redirect=False):
    reports = []
    redirects_followed = []

    class Handler(http.server.BaseHTTPRequestHandler):
        def do_POST(self):
            data = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            assert self.path == "/rook/environments/activate"
            assert set(data) in ({"environment_id", "metadata"}, {"environment_id", "metadata", "capabilities"})
            assert int(self.headers["Content-Length"]) <= 1048576
            for capability in data.get("capabilities", []):
                assert capability["type"] in ("agents_md", "skill", "applescript")
            assert data["environment_id"].startswith("mac:")
            assert set(data["metadata"]) <= {"title"}
            reports.append(data)
            self.send_response(302 if redirect else 200)
            if redirect:
                self.send_header("Location", f"http://127.0.0.1:{self.server.server_port}/forbidden")
            self.end_headers()
            if not redirect:
                self.wfile.write(b'{"injections":[]}')

        def do_GET(self):
            redirects_followed.append(True)
            self.send_response(200)
            self.end_headers()

        def log_message(self, *args):
            pass

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    assert server.server_port != 7665
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with tempfile.TemporaryDirectory(prefix="rook-native-smoke-") as home:
            env = dict(os.environ, ROOK_HOME=home, ROOK_PORT=str(server.server_port),
                       LOG_LEVEL="debug", OBSERVER_REACTIVATE_PERIOD_SECONDS="1")
            process = subprocess.Popen([str(executable)], env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            try:
                deadline = time.monotonic() + 4
                while len(reports) < 2 and time.monotonic() < deadline and process.poll() is None:
                    time.sleep(.05)
                # Let the second response completion run before termination.
                time.sleep(.1)
            finally:
                process.terminate()
                stdout, stderr = process.communicate(timeout=3)
            assert process.returncode == 0, "helper did not stop cleanly"
            assert len(reports) >= 2, "no startup/periodic reports: use an active GUI session and eligible app"
            lines = [json.loads(line) for line in stderr.splitlines()]
            assert all(set(line) == {"component", "operation", "outcome"} for line in lines)
            assert stdout == b""
            assert any(line["outcome"] == "stopped" for line in lines)
            assert any(line["outcome"] == ("failed" if redirect else "success") for line in lines)
            assert not redirects_followed, "redirect was followed"
            assert os.listdir(home) == [], "runtime wrote home files"
            env["ROOK_PORT"] = "private-marker"
            invalid = subprocess.run([str(executable)], env=env, capture_output=True, timeout=3)
            assert invalid.returncode == 64 and b"private-marker" not in invalid.stderr
    finally:
        server.shutdown()
        server.server_close()
    print("PASS native executable: " + ("redirect refused" if redirect else "startup and periodic POST") +
          "; fixed-category diagnostics, SIGTERM exit 0, no home writes, invalid config exit 64")


smoke()
smoke(redirect=True)
