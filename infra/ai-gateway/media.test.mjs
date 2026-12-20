// Run with: node --test infra/ai-gateway/media.test.mjs
// Mocks Cloudflare Workers AI and Groq, then checks images, speech and transcription with failover.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

let groqUp = true;
const calls = [];
const listen = (handler) =>
  new Promise((resolve) => {
    const s = http.createServer(handler);
    s.listen(0, "127.0.0.1", () => resolve(s));
  });
const readAll = (req) => new Promise((r) => { const c = []; req.on("data", (d) => c.push(d)); req.on("end", () => r(Buffer.concat(c))); });

let cf, groq, gateway;
const PORT = 4198;
const KEY = "test-gateway-key";

before(async () => {
  cf = await listen(async (req, res) => {
    const body = JSON.parse((await readAll(req)).toString());
    calls.push({ to: "cf", path: req.url, body });
    res.writeHead(200, { "content-type": "application/json" });
    if (req.url.includes("flux")) return res.end(JSON.stringify({ result: { image: Buffer.from("jpeg").toString("base64") } }));
    if (req.url.includes("melotts")) return res.end(JSON.stringify({ result: { audio: Buffer.from("mp3").toString("base64") } }));
    res.end(JSON.stringify({ result: { text: "hello from cloudflare" } }));
  });
  groq = await listen(async (req, res) => {
    await readAll(req);
    calls.push({ to: "groq", path: req.url });
    if (!groqUp) {
      res.writeHead(429, { "content-type": "application/json" });
      return res.end('{"error":{"message":"rate limit"}}');
    }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ text: "hello from groq" }));
  });
  gateway = spawn(process.execPath, [fileURLToPath(new URL("./server.mjs", import.meta.url))], {
    env: {
      ...process.env,
      AI_GATEWAY_PORT: String(PORT),
      AI_GATEWAY_API_KEY: KEY,
      AI_GATEWAY_OPEN_AUDIO: "1",
      AI_GATEWAY_UPSTREAMS: "[]",
      FREE_MODEL_CLOUDFLARE_ACCOUNT_ID: "acct",
      FREE_MODEL_CLOUDFLARE_API_KEY: "cf-key",
      FREE_MODEL_GROQ_API_KEY: "groq-key",
      CLOUDFLARE_AI_BASE_URL: `http://127.0.0.1:${cf.address().port}/run`,
      GROQ_BASE_URL: `http://127.0.0.1:${groq.address().port}/openai/v1`,
    },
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
  cf?.close();
  groq?.close();
});

const url = (p) => `http://127.0.0.1:${PORT}${p}`;

test("images need the gateway key and come back as b64_json from FLUX schnell", async () => {
  const unauth = await fetch(url("/v1/images/generations"), { method: "POST", body: "{}" });
  assert.equal(unauth.status, 401);
  const res = await fetch(url("/v1/images/generations"), {
    method: "POST",
    headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ model: "flux-1-schnell", prompt: "a red kite over the Krishna river" }),
  });
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(Buffer.from(json.data[0].b64_json, "base64").toString(), "jpeg");
  assert.equal(calls.at(-1).body.steps, 4);
});

test("speech returns mp3 from MeloTTS without a key when audio is open", async () => {
  const res = await fetch(url("/v1/audio/speech"), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: "melotts", input: "Namaste", voice: "en" }),
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "audio/mpeg");
  assert.equal(Buffer.from(await res.arrayBuffer()).toString(), "mp3");
});

test("transcription uses Groq first and falls back to Cloudflare Whisper", async () => {
  const send = () => {
    const form = new FormData();
    form.set("file", new Blob([Buffer.from("audio")], { type: "audio/webm" }), "a.webm");
    form.set("model", "whisper-1");
    return fetch(url("/v1/audio/transcriptions"), { method: "POST", body: form });
  };
  let res = await send();
  assert.equal((await res.json()).text, "hello from groq");
  groqUp = false;
  res = await send();
  assert.equal(res.headers.get("x-allora-upstream"), "cloudflare");
  assert.equal((await res.json()).text, "hello from cloudflare");
});

test("voices list MeloTTS languages", async () => {
  const res = await fetch(url("/v1/audio/voices"));
  assert.ok((await res.json()).data.some((v) => v.id === "en"));
});
