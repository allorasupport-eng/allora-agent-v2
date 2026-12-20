// Free voice and image endpoints for the ALLORA AI gateway, in the OpenAI API's shapes, so the
// app's existing OpenAI-compatible image and voice connections work against the gateway:
//
//   POST /v1/images/generations   Cloudflare Workers AI FLUX.1 schnell          -> { data: [{ b64_json }] }
//   POST /v1/audio/speech         Cloudflare Workers AI MeloTTS                 -> audio/mpeg
//   POST /v1/audio/transcriptions Groq Whisper, then Cloudflare Whisper backup  -> { text }
//   GET  /v1/audio/voices         MeloTTS languages, as voices
//
// Each provider is used only when its key is set: FREE_MODEL_CLOUDFLARE_ACCOUNT_ID with
// FREE_MODEL_CLOUDFLARE_API_KEY, and FREE_MODEL_GROQ_API_KEY.

const env = (name, fallback = "") => process.env[name]?.trim() || fallback;

const CF_ACCOUNT = env("FREE_MODEL_CLOUDFLARE_ACCOUNT_ID");
const CF_KEY = env("FREE_MODEL_CLOUDFLARE_API_KEY");
const GROQ_KEY = env("FREE_MODEL_GROQ_API_KEY");
const CF_BASE = env("CLOUDFLARE_AI_BASE_URL", `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT}/ai/run`);
const GROQ_BASE = env("GROQ_BASE_URL", "https://api.groq.com/openai/v1");
const IMAGE_MODEL = env("CLOUDFLARE_IMAGE_MODEL", "@cf/black-forest-labs/flux-1-schnell");
const TTS_MODEL = env("CLOUDFLARE_TTS_MODEL", "@cf/myshell-ai/melotts");
const CF_STT_MODEL = env("CLOUDFLARE_STT_MODEL", "@cf/openai/whisper-large-v3-turbo");
const GROQ_STT_MODEL = env("GROQ_STT_MODEL", "whisper-large-v3-turbo");
const TIMEOUT_MS = Number(env("AI_GATEWAY_MEDIA_TIMEOUT_MS", "90000"));

// MeloTTS speaks one voice per language; the voice id is the language code.
const MELO_VOICES = [
  ["en", "English"],
  ["es", "Spanish"],
  ["fr", "French"],
  ["zh", "Chinese"],
  ["ja", "Japanese"],
  ["ko", "Korean"],
];

const hasCloudflare = () => Boolean(CF_ACCOUNT && CF_KEY);

export function mediaStatus() {
  return {
    images: hasCloudflare() ? ["cloudflare"] : [],
    speech: hasCloudflare() ? ["cloudflare"] : [],
    transcription: [...(GROQ_KEY ? ["groq"] : []), ...(hasCloudflare() ? ["cloudflare"] : [])],
  };
}

class MediaError extends Error {
  constructor(status, message, type = "media_error") {
    super(message);
    this.status = status;
    this.type = type;
  }
}

async function call(url, init) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    throw new MediaError(504, err.name === "AbortError" ? "The free media provider timed out." : `Could not reach the media provider (${err.cause?.code || err.message}).`);
  } finally {
    clearTimeout(timer);
  }
}

async function cloudflare(model, payload) {
  if (!hasCloudflare()) throw new MediaError(503, "No free provider is set up for this. Add FREE_MODEL_CLOUDFLARE_ACCOUNT_ID and FREE_MODEL_CLOUDFLARE_API_KEY.", "not_configured");
  const res = await call(`${CF_BASE}/${model}`, {
    method: "POST",
    headers: { authorization: `Bearer ${CF_KEY}`, "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const type = res.headers.get("content-type") || "";
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new MediaError(res.status === 429 ? 429 : 502, `Cloudflare Workers AI answered ${res.status}: ${text.slice(0, 200)}`);
  }
  // Some models answer with raw bytes, the rest with { result: {...} }.
  if (!type.includes("application/json")) return { bytes: Buffer.from(await res.arrayBuffer()), type };
  const json = await res.json();
  return json.result ?? json;
}

function sendJson(res, status, payload, headers = {}) {
  res.writeHead(status, { "content-type": "application/json", ...headers });
  res.end(JSON.stringify(payload));
}

async function images(json, res) {
  const prompt = typeof json?.prompt === "string" ? json.prompt.trim() : "";
  if (!prompt) throw new MediaError(400, "Send a prompt.");
  const n = Math.min(Math.max(Number(json.n) || 1, 1), 4);
  const data = [];
  for (let i = 0; i < n; i += 1) {
    // FLUX.1 schnell is distilled for 4 steps; 8 is its maximum.
    const out = await cloudflare(IMAGE_MODEL, { prompt: prompt.slice(0, 2048), steps: Math.min(Number(json.steps) || 4, 8) });
    const b64 = out.bytes ? out.bytes.toString("base64") : out.image;
    if (!b64) throw new MediaError(502, "The image provider returned no image.");
    data.push({ b64_json: b64, revised_prompt: prompt });
  }
  sendJson(res, 200, { created: Math.floor(Date.now() / 1000), data, output_format: "jpeg" }, { "x-allora-upstream": "cloudflare" });
}

async function speech(json, res) {
  const input = typeof json?.input === "string" ? json.input.trim() : "";
  if (!input) throw new MediaError(400, "Send input text.");
  const voice = String(json.voice || "en").toLowerCase();
  const lang = MELO_VOICES.some(([id]) => id === voice) ? voice : "en";
  const out = await cloudflare(TTS_MODEL, { prompt: input.slice(0, 4096), lang });
  const audio = out.bytes ?? (out.audio ? Buffer.from(out.audio, "base64") : null);
  if (!audio?.length) throw new MediaError(502, "The speech provider returned no audio.");
  res.writeHead(200, { "content-type": "audio/mpeg", "x-allora-upstream": "cloudflare" });
  res.end(audio);
}

async function transcriptions(req, body, res) {
  const form = await new Request("http://gateway/", {
    method: "POST",
    headers: { "content-type": req.headers["content-type"] || "" },
    body,
  })
    .formData()
    .catch(() => {
      throw new MediaError(400, "Send the audio as multipart/form-data with a file field.");
    });
  const file = form.get("file");
  if (!file || typeof file === "string") throw new MediaError(400, "Send the audio in a file field.");
  const language = form.get("language");
  const prompt = form.get("prompt");
  const errors = [];

  if (GROQ_KEY) {
    const out = new FormData();
    out.set("file", file, file.name || "audio.webm");
    out.set("model", GROQ_STT_MODEL);
    out.set("response_format", "json");
    if (typeof language === "string" && language) out.set("language", language);
    if (typeof prompt === "string" && prompt) out.set("prompt", prompt);
    try {
      const r = await call(`${GROQ_BASE}/audio/transcriptions`, { method: "POST", headers: { authorization: `Bearer ${GROQ_KEY}` }, body: out });
      if (r.ok) {
        const json = await r.json();
        return sendJson(res, 200, { text: json.text ?? "" }, { "x-allora-upstream": "groq" });
      }
      errors.push(`groq ${r.status}: ${(await r.text().catch(() => "")).slice(0, 160)}`);
    } catch (err) {
      errors.push(`groq: ${err.message}`);
    }
  }
  if (hasCloudflare()) {
    const audio = Buffer.from(await file.arrayBuffer()).toString("base64");
    try {
      const out = await cloudflare(CF_STT_MODEL, {
        audio,
        ...(typeof language === "string" && language ? { language } : {}),
        ...(typeof prompt === "string" && prompt ? { initial_prompt: prompt } : {}),
      });
      return sendJson(res, 200, { text: out.text ?? "" }, { "x-allora-upstream": "cloudflare" });
    } catch (err) {
      errors.push(`cloudflare: ${err.message}`);
    }
  }
  if (!errors.length) throw new MediaError(503, "No free transcription provider is set up. Add FREE_MODEL_GROQ_API_KEY or the Cloudflare keys.", "not_configured");
  throw new MediaError(503, `Every free transcription provider failed: ${errors.join("; ")}`, "upstreams_unavailable");
}

/** Handles the media routes. Returns false for any other path. */
export async function handleMedia(req, res, pathname, readBody) {
  const route = pathname.replace(/^\/v1/, "");
  try {
    if (route === "/audio/voices" && req.method === "GET") {
      sendJson(res, 200, { data: MELO_VOICES.map(([id, name]) => ({ id, name })) });
      return true;
    }
    if (req.method !== "POST" || !["/images/generations", "/audio/speech", "/audio/transcriptions"].includes(route)) return false;
    const body = await readBody(req);
    if (route === "/audio/transcriptions") await transcriptions(req, body, res);
    else {
      let json;
      try {
        json = JSON.parse(body.toString("utf8"));
      } catch {
        throw new MediaError(400, "Send a JSON body.");
      }
      if (route === "/images/generations") await images(json, res);
      else await speech(json, res);
    }
  } catch (err) {
    if (res.headersSent) return res.end(), true;
    const status = err.status || 500;
    sendJson(res, status, { error: { message: String(err.message || err), type: err.type || "media_error" } }, status === 429 ? { "retry-after": "60" } : {});
  }
  return true;
}
