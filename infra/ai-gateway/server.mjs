// ALLORA AI gateway: one OpenAI-compatible endpoint in front of several free LLM routers and
// providers, with task-aware routing.
//
// 1. Every request is sorted into a task: vision (it carries an image), agent (it carries tools),
//    coding (it asks for code), or chat. A client can also ask for one by name: model
//    "auto:vision", "auto:agent", "auto:coding" or "auto:chat".
// 2. Each upstream says which model it uses for each task. Upstreams that have no model for the
//    task are skipped, so an image never lands on a text-only model.
// 3. Each upstream can carry a daily request limit. The gateway counts what it sends, reads the
//    provider's own x-ratelimit-* headers, and skips an upstream that has spent its day BEFORE the
//    request fails, instead of discovering it with a 429. Counts survive restarts
//    (AI_GATEWAY_STATE_FILE) and start over at 00:00 UTC, when most free tiers reset.
// 4. When an upstream answers 429, 5xx, 401/403, times out, or cannot be reached, it cools down
//    and the same request is replayed on the next one. Once an upstream starts answering, its
//    response streams straight through.
// 5. Upstreams marked lastResort (keyless providers that may keep or train on prompts) are used
//    only when every other upstream refused this request.
//
// No dependencies: Node 22+ only. Configure with AI_GATEWAY_UPSTREAMS (JSON array) or the
// defaults below, which match infra/compose/docker-compose.free-model.yml. An upstream whose
// keyEnv is set but empty is left out when it is marked requiresKey.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { handleMedia, mediaStatus } from "./media.mjs";

const PORT = Number(process.env.AI_GATEWAY_PORT || 4100);
const API_KEY = process.env.AI_GATEWAY_API_KEY || "";
const FIRST_BYTE_TIMEOUT_MS = Number(process.env.AI_GATEWAY_FIRST_BYTE_TIMEOUT_MS || 45_000);
const COOLDOWN_MS = Number(process.env.AI_GATEWAY_COOLDOWN_MS || 60_000);
// When every upstream is rate-limited or down, wait and try them all again instead of failing at
// once: free providers usually reopen within seconds. This caps the total wait per request.
const MAX_WAIT_MS = Number(process.env.AI_GATEWAY_MAX_WAIT_MS ?? 30_000);
const RETRY_BASE_MS = Number(process.env.AI_GATEWAY_RETRY_BASE_MS || 2_000);
const RETRY_MAX_STEP_MS = 10_000;
const MAX_BODY_BYTES = 32 * 1024 * 1024;
const PUBLIC_MODEL = process.env.AI_GATEWAY_MODEL || "auto:coding";
const STATE_FILE = process.env.AI_GATEWAY_STATE_FILE || "";
// The gateway has no published port, so voice endpoints may skip its key: the app's voice
// settings only accept a keyless connection over plain http on the private network.
const OPEN_AUDIO = process.env.AI_GATEWAY_OPEN_AUDIO === "1";
const TASKS = ["chat", "coding", "agent", "vision"];

const env = (name, fallback = "") => process.env[name]?.trim() || fallback;
const num = (name) => (env(name) ? Number(env(name)) : undefined);

const DEFAULT_UPSTREAMS = [
  // FreeLLMAPI (tashfeenahmed/freellmapi): 80+ free providers, its own per-key quota tracking.
  {
    name: "freellmapi",
    url: env("FREELLMAPI_URL", "http://freellmapi:3001/v1"),
    keyEnv: "FREELLMAPI_UNIFIED_KEY",
    requiresKey: true,
    models: { chat: "auto", coding: "auto", agent: "auto" },
  },
  // nejib1/Free-LLM router (~30 providers)
  { name: "free-llm", url: "http://free-llm:4000/v1", keyEnv: "FREE_LLM_API_KEY", models: { chat: "auto:coding", coding: "auto:coding", agent: "auto:coding" } },
  // Devansh-365/freellm gateway (Groq, Gemini, NVIDIA NIM, Cloudflare, OpenRouter, ...)
  { name: "freellm", url: "http://freellm:3000/v1", keyEnv: "FREELLM_API_KEY", models: { chat: "free-smart", coding: "free-smart", agent: "free-smart" } },
  // kaiser-data/free-llm-proxy-router (Go, ~25 providers)
  { name: "llm-proxy", url: "http://llm-proxy:8080/v1", keyEnv: "PROXY_AUTH_TOKEN", models: { chat: "coding", coding: "coding", agent: "coding" } },
  // Backups called directly, so they still answer when every router above is spent.
  // OrcaRouter free tier: 10 requests a minute, 50 a day, resets 00:00 UTC. Accepts images.
  {
    name: "orcarouter",
    url: "https://api.orcarouter.ai/v1",
    keyEnv: "ORCAROUTER_API_KEY",
    requiresKey: true,
    dailyRequests: num("ORCAROUTER_DAILY_REQUESTS") ?? 50,
    models: {
      chat: env("ORCAROUTER_MODEL", "deepseek/deepseek-v4.1-flash-free"),
      coding: env("ORCAROUTER_MODEL", "deepseek/deepseek-v4.1-flash-free"),
      agent: env("ORCAROUTER_MODEL", "deepseek/deepseek-v4.1-flash-free"),
      vision: env("ORCAROUTER_VISION_MODEL", "deepseek/deepseek-v4.1-flash-1214-free"),
    },
  },
  // NVIDIA NIM (build.nvidia.com) free developer credits.
  {
    name: "nvidia",
    url: "https://integrate.api.nvidia.com/v1",
    keyEnv: "NVIDIA_API_KEY",
    requiresKey: true,
    dailyRequests: num("NVIDIA_DAILY_REQUESTS"),
    models: {
      chat: env("NVIDIA_MODEL", "meta/llama-3.3-70b-instruct"),
      coding: env("NVIDIA_CODING_MODEL", env("NVIDIA_MODEL", "meta/llama-3.3-70b-instruct")),
      agent: env("NVIDIA_MODEL", "meta/llama-3.3-70b-instruct"),
      vision: env("NVIDIA_VISION_MODEL", "meta/llama-3.2-90b-vision-instruct"),
    },
  },
];

function loadUpstreams() {
  const raw = process.env.AI_GATEWAY_UPSTREAMS?.trim();
  const list = raw ? JSON.parse(raw) : DEFAULT_UPSTREAMS;
  return list
    .filter((u) => u && u.url)
    .map((u) => {
      const key = u.key || (u.keyEnv ? process.env[u.keyEnv] : "") || "";
      // Older configs give one "model" for everything: use it for every text task.
      const models = u.models || (u.model ? { chat: u.model, coding: u.model, agent: u.model } : { chat: "", coding: "", agent: "" });
      return {
        name: u.name || u.url,
        url: u.url.replace(/\/+$/, ""),
        key,
        enabled: !(u.requiresKey && !key),
        models,
        lastResort: Boolean(u.lastResort),
        dailyRequests: Number(u.dailyRequests) > 0 ? Number(u.dailyRequests) : 0,
        cooldownUntil: 0,
        failures: 0,
        served: 0,
        day: "",
        usedToday: 0,
        exhaustedUntil: 0,
      };
    })
    .filter((u) => u.enabled);
}

const upstreams = loadUpstreams();

function log(msg, extra = {}) {
  console.log(JSON.stringify({ t: new Date().toISOString(), msg, ...extra }));
}

// ---- Daily quota tracking -------------------------------------------------------------------

const utcDay = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
const nextUtcMidnight = (now = Date.now()) => {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
};

function rollDay(u, now = Date.now()) {
  const today = utcDay(now);
  if (u.day !== today) {
    u.day = today;
    u.usedToday = 0;
    if (u.exhaustedUntil && u.exhaustedUntil <= now) u.exhaustedUntil = 0;
  }
}

function exhausted(u, now = Date.now()) {
  rollDay(u, now);
  if (u.exhaustedUntil > now) return true;
  return u.dailyRequests > 0 && u.usedToday >= u.dailyRequests;
}

function loadState() {
  if (!STATE_FILE) return;
  try {
    const saved = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
    for (const u of upstreams) {
      const s = saved[u.name];
      if (!s) continue;
      u.day = s.day || "";
      u.usedToday = Number(s.usedToday) || 0;
      u.exhaustedUntil = Number(s.exhaustedUntil) || 0;
      rollDay(u);
    }
  } catch (err) {
    if (err.code !== "ENOENT") log("could not read state file", { error: String(err) });
  }
}

let saveTimer = null;
function saveStateSoon() {
  if (!STATE_FILE || saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    const state = Object.fromEntries(
      upstreams.map((u) => [u.name, { day: u.day, usedToday: u.usedToday, exhaustedUntil: u.exhaustedUntil }]),
    );
    try {
      fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
      fs.writeFileSync(`${STATE_FILE}.tmp`, JSON.stringify(state));
      fs.renameSync(`${STATE_FILE}.tmp`, STATE_FILE);
    } catch (err) {
      log("could not write state file", { error: String(err) });
    }
  }, 2_000);
  saveTimer.unref?.();
}

// "30s", "1m30s", "2h", "45", or an HTTP date: how long until a provider limit reopens, in ms.
function durationMs(value) {
  if (!value) return 0;
  const v = String(value).trim();
  if (/^\d+(\.\d+)?$/.test(v)) {
    const n = Number(v);
    // Some providers send a Unix time instead of seconds.
    return n > 1e9 ? Math.max(0, n * 1000 - Date.now()) : n * 1000;
  }
  const parts = [...v.matchAll(/(\d+(?:\.\d+)?)(ms|h|m|s)/g)];
  if (parts.length) {
    const unit = { ms: 1, s: 1000, m: 60_000, h: 3_600_000 };
    return parts.reduce((sum, [, n, u]) => sum + Number(n) * unit[u], 0);
  }
  const at = Date.parse(v);
  return Number.isFinite(at) ? Math.max(0, at - Date.now()) : 0;
}

// Learn from the provider's own counters, so the next request skips an upstream that has run dry.
function readQuotaHeaders(u, headers) {
  const remaining = headers.get("x-ratelimit-remaining-requests-day") ?? headers.get("x-ratelimit-remaining-requests");
  if (remaining !== null && Number(remaining) <= 0) {
    const reset = durationMs(headers.get("x-ratelimit-reset-requests-day") ?? headers.get("x-ratelimit-reset-requests"));
    // A short reset is a per-minute window (the cooldown covers it); a long one is the day.
    if (reset > 10 * 60_000) markExhausted(u, Date.now() + reset, "remaining-requests header is 0");
  }
  const limit = Number(headers.get("x-ratelimit-limit-requests-day"));
  if (limit > 0 && !u.dailyRequests) u.dailyRequests = limit;
}

function markExhausted(u, until, reason) {
  u.exhaustedUntil = Math.max(u.exhaustedUntil, until);
  log("upstream daily limit reached", { upstream: u.name, reason, until: new Date(u.exhaustedUntil).toISOString() });
  saveStateSoon();
}

const DAILY_HINT = /(per[- ]day|daily|requests? per day|RPD|day limit|quota exceeded|free-models-per-day)/i;

// ---- Task classification --------------------------------------------------------------------

const CODE_HINT =
  /```|\b(code|function|class|bug|stack ?trace|compile|refactor|typescript|javascript|python|java|kotlin|swift|rust|golang|sql|regex|api endpoint|npm|pnpm|git|docker|unit test|exception|syntax error)\b/i;

function textOf(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map((p) => (typeof p === "string" ? p : p?.text || "")).join(" ");
  return "";
}

function hasImage(json) {
  const parts = [...(json.messages || []), ...(Array.isArray(json.input) ? json.input : [])];
  return parts.some(
    (m) => Array.isArray(m?.content) && m.content.some((p) => ["image_url", "input_image", "image"].includes(p?.type)),
  );
}

export function classify(json) {
  if (!json || typeof json !== "object") return "chat";
  const asked = typeof json.model === "string" ? json.model.match(/^auto:(chat|coding|agent|vision)$/)?.[1] : undefined;
  if (hasImage(json)) return "vision";
  if (asked && asked !== "coding") return asked;
  if ((Array.isArray(json.tools) && json.tools.length) || (Array.isArray(json.functions) && json.functions.length)) return "agent";
  const messages = json.messages || [];
  const lastUser = [...messages].reverse().find((m) => m?.role === "user");
  if (CODE_HINT.test(textOf(lastUser?.content))) return "coding";
  // "auto:coding" was the only public model before tasks existed; plain chat should not pay for it.
  return asked === "coding" && !lastUser ? "coding" : "chat";
}

// Text-only fallback for an image request when no vision upstream is left: keep the words.
function withoutImages(json) {
  const strip = (m) =>
    Array.isArray(m?.content)
      ? {
          ...m,
          content: m.content
            .map((p) => (["image_url", "input_image", "image"].includes(p?.type) ? { type: "text", text: "[image omitted: no image-capable model is free right now]" } : p)),
        }
      : m;
  return { ...json, messages: (json.messages || []).map(strip) };
}

// ---- Proxying -------------------------------------------------------------------------------

function retryable(status) {
  return status === 429 || status === 401 || status === 403 || status === 408 || status >= 500;
}

function candidates(task) {
  const now = Date.now();
  const usable = upstreams.filter((u) => u.models[task] && !exhausted(u, now));
  const ready = usable.filter((u) => u.cooldownUntil <= now);
  // When every upstream is cooling down, still try them all, soonest first, rather than fail.
  const cooling = usable.filter((u) => u.cooldownUntil > now).sort((a, b) => a.cooldownUntil - b.cooldownUntil);
  const ordered = [...ready, ...cooling];
  return [...ordered.filter((u) => !u.lastResort), ...ordered.filter((u) => u.lastResort)];
}

function coolDown(u, reason, retryAfterSeconds) {
  u.failures += 1;
  const backoff = Math.min(COOLDOWN_MS * 2 ** Math.min(u.failures - 1, 4), 15 * 60_000);
  const hinted = Number(retryAfterSeconds) > 0 ? Number(retryAfterSeconds) * 1000 : 0;
  u.cooldownUntil = Date.now() + Math.max(backoff, hinted);
  log("upstream cooling down", { upstream: u.name, reason, ms: u.cooldownUntil - Date.now() });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("Request body too large"), { status: 413 }));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

// OpenAI-only request fields some free routers reject as unknown keys (400 "Unrecognized key").
const OPENAI_ONLY_FIELDS = ["store"];

function upstreamBody(json, raw, model) {
  if (!json) return raw;
  const out = { ...json };
  for (const field of OPENAI_ONLY_FIELDS) delete out[field];
  if (model && "model" in out) out.model = model;
  return Buffer.from(JSON.stringify(out));
}

function sendJson(res, status, payload) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(payload));
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// One pass over every upstream that serves this task. Returns true once a response was sent.
async function tryUpstreams(req, res, apiPath, request, task, errors, hints) {
  for (const u of candidates(task)) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FIRST_BYTE_TIMEOUT_MS);
    try {
      const headers = { "content-type": req.headers["content-type"] || "application/json" };
      if (req.headers.accept) headers.accept = req.headers.accept;
      if (u.key) headers.authorization = `Bearer ${u.key}`;
      rollDay(u);
      u.usedToday += 1;
      saveStateSoon();
      const upstreamRes = await fetch(u.url + apiPath, {
        method: req.method,
        headers,
        body: req.method === "GET" || req.method === "HEAD" ? undefined : upstreamBody(request.json, request.raw, u.models[task]),
        signal: controller.signal,
      });
      clearTimeout(timer);
      readQuotaHeaders(u, upstreamRes.headers);
      if (retryable(upstreamRes.status)) {
        const text = await upstreamRes.text().catch(() => "");
        const retryAfter = durationMs(upstreamRes.headers.get("retry-after"));
        if (upstreamRes.status === 429 && (DAILY_HINT.test(text) || retryAfter > 10 * 60_000)) {
          markExhausted(u, retryAfter > 10 * 60_000 ? Date.now() + retryAfter : nextUtcMidnight(), `HTTP 429: ${text.slice(0, 120)}`);
        } else {
          coolDown(u, `HTTP ${upstreamRes.status}`, retryAfter / 1000);
          hints.push(retryAfter);
        }
        errors.push({ upstream: u.name, status: upstreamRes.status, body: text.slice(0, 300) });
        continue;
      }
      u.failures = 0;
      u.served += 1;
      const outHeaders = { "x-allora-upstream": u.name, "x-allora-task": task };
      for (const h of ["content-type", "cache-control"]) {
        const v = upstreamRes.headers.get(h);
        if (v) outHeaders[h] = v;
      }
      res.writeHead(upstreamRes.status, outHeaders);
      if (upstreamRes.body) for await (const chunk of upstreamRes.body) res.write(chunk);
      res.end();
      return true;
    } catch (err) {
      clearTimeout(timer);
      if (res.headersSent) {
        // Mid-stream failure: nothing can be replayed once bytes reached the client.
        log("stream broke after first byte", { upstream: u.name, error: String(err) });
        res.end();
        return true;
      }
      coolDown(u, err.name === "AbortError" ? "timeout" : String(err.cause?.code || err.message));
      errors.push({ upstream: u.name, error: String(err.cause?.code || err.message) });
    }
  }
  return false;
}

async function proxy(req, res, apiPath, raw) {
  const started = Date.now();
  let clientGone = false;
  res.on("close", () => {
    if (!res.writableEnded) clientGone = true;
  });
  let json = null;
  if (raw.length && (req.headers["content-type"] || "application/json").includes("application/json")) {
    try {
      json = JSON.parse(raw.toString("utf8"));
    } catch {
      /* not JSON: send as is */
    }
  }
  let task = classify(json);
  let request = { json, raw };
  // An image request with no vision upstream left still gets an answer from a text model.
  if (task === "vision" && !candidates("vision").length && json) {
    log("no vision upstream available, sending text only");
    task = "chat";
    request = { json: withoutImages(json), raw };
  }
  let errors = [];
  let lastWaitMs = 0;
  for (let round = 0; ; round += 1) {
    errors = [];
    const hints = [];
    if (await tryUpstreams(req, res, apiPath, request, task, errors, hints)) return;
    // Every upstream refused this round. Wait (honouring Retry-After, capped) and go again while
    // the request's wait budget lasts and the client is still connected.
    const step = Math.min(RETRY_BASE_MS * 2 ** round, RETRY_MAX_STEP_MS);
    const positive = hints.filter((h) => h > 0);
    const hinted = positive.length ? Math.min(...positive, RETRY_MAX_STEP_MS) : 0;
    const waitMs = Math.max(step, hinted);
    const left = MAX_WAIT_MS - (Date.now() - started);
    if (waitMs > left || clientGone || !candidates(task).length) {
      lastWaitMs = Math.max(waitMs, 1_000);
      break;
    }
    log("all upstreams busy, waiting to retry", { round, waitMs, task });
    await sleep(waitMs);
  }
  log("all upstreams failed", { task, errors, waitedMs: Date.now() - started });
  if (res.headersSent || clientGone) return res.end();
  const allSpent = !candidates(task).length;
  res.setHeader("retry-after", String(Math.ceil((allSpent ? nextUtcMidnight() - Date.now() : lastWaitMs) / 1000)));
  sendJson(res, allSpent ? 429 : 503, {
    error: {
      message: allSpent
        ? "Today's free AI capacity is used up. It comes back at 00:00 UTC."
        : "All free AI providers are busy right now. Please try again in a minute.",
      type: allSpent ? "daily_capacity_exhausted" : "upstreams_unavailable",
      details: errors,
    },
  });
}

function health() {
  const now = Date.now();
  return {
    ok: true,
    tasks: Object.fromEntries(TASKS.map((t) => [t, candidates(t).map((u) => u.name)])),
    media: mediaStatus(),
    upstreams: upstreams.map((u) => {
      rollDay(u, now);
      return {
        name: u.name,
        tasks: TASKS.filter((t) => u.models[t]),
        lastResort: u.lastResort,
        coolingDownMs: Math.max(0, u.cooldownUntil - now),
        usedToday: u.usedToday,
        dailyRequests: u.dailyRequests || null,
        exhaustedUntil: exhausted(u, now) ? new Date(Math.max(u.exhaustedUntil, nextUtcMidnight(now))).toISOString() : null,
        served: u.served,
      };
    }),
  };
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://gateway");
    if (url.pathname === "/health" || url.pathname === "/healthz") return sendJson(res, 200, health());
    const openAudio = OPEN_AUDIO && url.pathname.startsWith("/v1/audio/");
    if (API_KEY && !openAudio && req.headers.authorization !== `Bearer ${API_KEY}`)
      return sendJson(res, 401, { error: { message: "Invalid API key" } });
    if (await handleMedia(req, res, url.pathname, readBody)) return;
    if (url.pathname === "/v1/models" && req.method === "GET") {
      const ids = [...new Set([PUBLIC_MODEL, ...TASKS.map((t) => `auto:${t}`)])];
      return sendJson(res, 200, { object: "list", data: ids.map((id) => ({ id, object: "model", owned_by: "allora" })) });
    }
    if (!url.pathname.startsWith("/v1/")) return sendJson(res, 404, { error: { message: "Not found" } });
    const body = await readBody(req);
    await proxy(req, res, url.pathname.slice(3) + url.search, body);
  } catch (err) {
    if (!res.headersSent) sendJson(res, err.status || 500, { error: { message: String(err.message || err) } });
    else res.end();
  }
});

if (process.env.AI_GATEWAY_NO_LISTEN !== "1") {
  loadState();
  server.listen(PORT, "0.0.0.0", () =>
    log("ALLORA AI gateway listening", {
      port: PORT,
      upstreams: upstreams.map((u) => `${u.name}${u.lastResort ? " (last resort)" : ""}`),
    }),
  );
}
