// Run with: node --test infra/ai-gateway/server.test.mjs
// Starts mock upstreams and the gateway, then checks task routing, daily limits and failover.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const seen = [];
function mock(name, behaviour) {
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const json = JSON.parse(body || "{}");
      seen.push({ name, model: json.model });
      behaviour(res, json);
    });
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}
const ok = (res, json) => {
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ choices: [{ message: { content: `hi from ${json.model}` } }] }));
};

let servers = [];
let gateway;
const PORT = 4199;

before(async () => {
  const text = await mock("text", ok);
  const dailyLimited = await mock("daily", (res) => {
    res.writeHead(429, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: { message: "Rate limit exceeded: free-models-per-day" } }));
  });
  const vision = await mock("vision", ok);
  const lastResort = await mock("last", ok);
  servers = [text, dailyLimited, vision, lastResort];
  const url = (s) => `http://127.0.0.1:${s.address().port}/v1`;
  const upstreams = [
    { name: "daily", url: url(dailyLimited), models: { chat: "d", coding: "d", agent: "d" } },
    { name: "text", url: url(text), dailyRequests: 3, models: { chat: "t-chat", coding: "t-code", agent: "t-agent" } },
    { name: "vision", url: url(vision), models: { vision: "v-model" } },
    { name: "last", url: url(lastResort), lastResort: true, models: { chat: "l", coding: "l", agent: "l" } },
  ];
  gateway = spawn(process.execPath, [fileURLToPath(new URL("./server.mjs", import.meta.url))], {
    env: { ...process.env, AI_GATEWAY_PORT: String(PORT), AI_GATEWAY_UPSTREAMS: JSON.stringify(upstreams), AI_GATEWAY_MAX_WAIT_MS: "0" },
    stdio: "ignore",
  });
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(`http://127.0.0.1:${PORT}/health`);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
});

after(() => {
  gateway?.kill();
  for (const s of servers) s.close();
});

const ask = (body) =>
  fetch(`http://127.0.0.1:${PORT}/v1/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: "auto:coding", ...body }),
  });

test("a daily 429 takes the upstream out for the day and the request moves on", async () => {
  const res = await ask({ messages: [{ role: "user", content: "hello" }] });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("x-allora-upstream"), "text");
  assert.equal(res.headers.get("x-allora-task"), "chat");
  const health = await (await fetch(`http://127.0.0.1:${PORT}/health`)).json();
  assert.ok(health.upstreams.find((u) => u.name === "daily").exhaustedUntil);
});

test("code questions use the coding model, tool calls the agent model", async () => {
  let res = await ask({ messages: [{ role: "user", content: "fix this python function" }] });
  assert.equal(res.headers.get("x-allora-task"), "coding");
  assert.match((await res.json()).choices[0].message.content, /t-code/);
  res = await ask({ messages: [{ role: "user", content: "book it" }], tools: [{ type: "function", function: { name: "x" } }] });
  assert.equal(res.headers.get("x-allora-task"), "agent");
});

test("images go only to a vision upstream", async () => {
  const res = await ask({
    messages: [{ role: "user", content: [{ type: "text", text: "what is this" }, { type: "image_url", image_url: { url: "data:," } }] }],
  });
  assert.equal(res.headers.get("x-allora-upstream"), "vision");
});

test("once the daily allowance is spent, the last-resort upstream answers", async () => {
  // "text" allows 3 requests a day and has served 3.
  const res = await ask({ messages: [{ role: "user", content: "hello again" }] });
  assert.equal(res.headers.get("x-allora-upstream"), "last");
  const health = await (await fetch(`http://127.0.0.1:${PORT}/health`)).json();
  assert.equal(health.upstreams.find((u) => u.name === "text").usedToday, 3);
});
