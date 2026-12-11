"""Exercise the built server over loopback with isolated test fixtures."""

from http.client import HTTPConnection
from pathlib import Path
import socket
import subprocess
from tempfile import TemporaryDirectory
import time
import unittest


REPO = Path(__file__).resolve().parents[1]


class WebservSmokeTests(unittest.TestCase):
    def setUp(self):
        workspace = TemporaryDirectory()
        self.addCleanup(workspace.cleanup)
        base = Path(workspace.name)
        (base / "index.html").write_text("webserv static fixture\n", encoding="utf-8")
        cgi = base / "cgi-bin"
        cgi.mkdir()
        (cgi / "hello.py").write_text(
            'print("Content-Type: text/plain\\r\\n\\r\\nwebserv CGI fixture", end="")\n',
            encoding="utf-8",
        )
        with socket.socket() as listener:
            listener.bind(("127.0.0.1", 0))
            self.port = listener.getsockname()[1]

        config = base / "smoke.conf"
        config.write_text(
            f"""server {{
    listen 127.0.0.1:{self.port};
    server_name localhost;
    root .;
    location / {{
        method GET;
        index index.html;
    }}
    location /cgi-bin {{
        method GET;
        cgi_ext .py;
        cgi_path /usr/bin/python3;
    }}
}}
""",
            encoding="utf-8",
        )
        self.log = (base / "webserv.log").open("w+", encoding="utf-8")
        self.addCleanup(self.log.close)
        self.server = subprocess.Popen(
            [REPO / "webserv", config],
            cwd=base,
            stdout=self.log,
            stderr=subprocess.STDOUT,
        )
        self.addCleanup(self.stop_server)

        deadline = time.monotonic() + 5
        while self.server.poll() is None and time.monotonic() < deadline:
            try:
                with socket.create_connection(("127.0.0.1", self.port), timeout=0.2):
                    return
            except OSError:
                time.sleep(0.05)
        self.log.seek(0)
        self.fail(f"webserv did not start on loopback:\n{self.log.read()}")

    def stop_server(self):
        if self.server.poll() is None:
            self.server.terminate()
        try:
            self.server.wait(timeout=3)
        except subprocess.TimeoutExpired:
            self.server.kill()
            self.server.wait()

    def request(self, method, path):
        connection = HTTPConnection("127.0.0.1", self.port, timeout=4)
        try:
            connection.request(method, path, headers={"Host": "localhost"})
            response = connection.getresponse()
            return response.status, response.read()
        finally:
            connection.close()

    def test_static_cgi_and_route_results(self):
        self.assertEqual(self.request("GET", "/"), (200, b"webserv static fixture\n"))
        self.assertEqual(self.request("GET", "/missing.html")[0], 404)
        self.assertEqual(self.request("POST", "/")[0], 405)
        self.assertEqual(
            self.request("GET", "/cgi-bin/hello.py"), (200, b"webserv CGI fixture")
        )
        self.assertEqual(self.request("GET", "/"), (200, b"webserv static fixture\n"))


if __name__ == "__main__":
    unittest.main(verbosity=2)
