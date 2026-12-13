import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from nightshift import Task, prepare

TEMP = Path(os.environ["RUNNER_TEMP"])


class Gateway(BaseHTTPRequestHandler):
    def do_POST(self):
        data = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        if (
            self.path == "/v1/responses"
            and self.headers.get("Authorization") == "Bearer fixture-key"
        ):
            msg = {
                "type": "message",
                "id": "msg_test",
                "status": "completed",
                "role": "assistant",
                "content": [
                    {"type": "output_text", "text": "TEST_OK", "annotations": []}
                ],
            }
            events = [
                {"type": "response.created", "response": {"id": "resp_test"}},
                {"type": "response.output_item.done", "item": msg, "output_index": 0},
                {
                    "type": "response.completed",
                    "response": {
                        "id": "resp_test",
                        "output": [msg],
                        "status": "completed",
                    },
                },
            ]
            response = "".join(
                "event: " + e["type"] + "\ndata: " + json.dumps(e) + "\n\n"
                for e in events
            ).encode()
            mime = "text/event-stream"
        elif (
            self.path in {"/otel/v1/logs", "/otel/v1/traces"}
            and data
            and self.headers.get("Authorization") == "Bearer fixture"
        ):
            (TEMP / self.path.split("/")[-1]).write_text(str(len(data)))
            response, mime = b"", "application/x-protobuf"
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(response)))
        self.end_headers()
        self.wfile.write(response)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 18492), Gateway) as server:
        os.environ.update(
            RESPONSES_URL="https://gateway.example/v1/responses",
            TELEMETRY_URL="https://gateway.example/otel",
        )
        os.environ["GITHUB_OUTPUT"] = str(TEMP / "fixture-output")
        prepare(Task("implement", 1, "0" * 40, "test", "main", "Reply TEST_OK"), TEMP)
        config = TEMP / "codex-home/config.toml"
        config.write_text(
            config.read_text().replace(
                "https://gateway.example", "http://127.0.0.1:18492"
            )
        )
        server.serve_forever()
