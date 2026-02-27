#!/usr/bin/env python3
import os
import sys
import datetime
import html

print("Content-Type: text/html\r")
print("\r")
print("<!DOCTYPE html>")
print("<html><head><title>CGI Test</title>")
print("<style>body{font-family:sans-serif;margin:20px;background:#1a1a2e;color:#e2e8f0}")
print("h1{color:#6366f1}table{border-collapse:collapse;width:100%}")
print("td,th{padding:8px 12px;border:1px solid #2d2d4a;text-align:left}")
print("th{background:#16213e;color:#8b5cf6}code{background:#0a0a1a;padding:2px 6px;border-radius:4px;color:#06b6d4}</style></head>")
print("<body>")
print("<h1>CGI Test Output</h1>")
print("<p>Time: <code>{}</code></p>".format(datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")))
print("<h2>Environment Variables</h2>")
print("<table><tr><th>Variable</th><th>Value</th></tr>")

env_vars = [
    "REQUEST_METHOD", "QUERY_STRING", "CONTENT_LENGTH", "CONTENT_TYPE",
    "SCRIPT_NAME", "PATH_INFO", "SERVER_NAME", "SERVER_PORT",
    "SERVER_PROTOCOL", "HTTP_HOST", "HTTP_USER_AGENT", "GATEWAY_INTERFACE"
]
for var in env_vars:
    val = os.environ.get(var, "<em>not set</em>")
    print("<tr><td><code>{}</code></td><td>{}</td></tr>".format(var, val))
print("</table>")

method = os.environ.get("REQUEST_METHOD", "")
if method == "POST":
    try:
        content_length = int(os.environ.get("CONTENT_LENGTH", 0))
        body = sys.stdin.read(content_length) if content_length > 0 else ""
        print("<h2>POST Body</h2>")
        print("<pre style='background:#0a0a1a;padding:12px;border-radius:6px'>{}</pre>".format(html.escape(body[:2000])))
    except Exception as e:
        print("<p>Error reading body: {}</p>".format(str(e)))

query = os.environ.get("QUERY_STRING", "")
if query:
    print("<h2>Query Parameters</h2>")
    print("<table><tr><th>Key</th><th>Value</th></tr>")
    for pair in query.split("&"):
        if "=" in pair:
            k, v = pair.split("=", 1)
            print("<tr><td><code>{}</code></td><td>{}</td></tr>".format(html.escape(k), html.escape(v)))
    print("</table>")

print("</body></html>")
