import { writeFileSync } from "node:fs";
import { createServer } from "node:http";

const { RUNNER_TEMP: dir, AGENT: agent } = process.env;
const server = createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks);
  const auth = req.headers.authorization;

  if (req.url === "/v1/responses" && auth === "Bearer fixture-key") {
    const item = {
      type: "message", id: "msg_test", status: "completed", role: "assistant",
      content: [{ type: "output_text", text: agent, annotations: [] }],
    };
    const events = [
      { type: "response.created", response: { id: "resp_test" } },
      { type: "response.output_item.done", item, output_index: 0 },
      { type: "response.completed", response: { id: "resp_test", output: [item], status: "completed" } },
    ];
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    for (const event of events) {
      res.write("event: " + event.type + "\ndata: " + JSON.stringify(event) + "\n\n");
    }
    return res.end();
  }

  if (["/otel/v1/logs", "/otel/v1/traces"].includes(req.url) && auth === "Bearer fixture" && body.length) {
    writeFileSync(dir + "/" + req.url.split("/").pop(), String(body.length));
    if (req.url.endsWith("/traces") && body.includes("nightshift.agent") && body.includes(agent)) {
      writeFileSync(dir + "/agent-tag", agent);
    }
    res.writeHead(200, { "Content-Type": "application/x-protobuf" });
    return res.end();
  }
  res.writeHead(404).end();
});
server.listen(18492, "127.0.0.1", () => writeFileSync(dir + "/ready", "ready"));
