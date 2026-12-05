// HeartSync Intelligence: supervised exhibition API, no child records.
import { timingSafeEqual } from "node:crypto";

const samples = {
  language: { wordPractices: 24, musicPractices: 8, worlds: 4 },
  music: { wordPractices: 6, musicPractices: 18, worlds: 3 }
};
const fields = ["observation", "nextActivity", "together"];
const reply = (status, body) => Response.json(body, {
  status,
  headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
});
let recent = []; // Best-effort per-instance limit, not a global spending cap.

function authorised(request, expected) {
  const provided = request.headers.get("x-heartsync-demo-code") || "";
  if (provided.length > 256) return false;
  const a = Buffer.from(provided), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}


const themeKeys = new Set([
  "fruits", "transport", "animals", "colors",
  "numbers", "food", "shapes", "family"
]);

function validCounts(s) {

  if (!s || typeof s !== "object" ||
      Array.isArray(s)) return false;

  const base = [
    "wordPractices",
    "musicPractices",
    "worlds"
  ];

  if (!Object.keys(s).every(k =>
    base.includes(k) || k === "themeCounts"
  )) return false;

  if (!base.every(k =>
    Object.hasOwn(s, k) &&
    Number.isSafeInteger(s[k]) &&
    s[k] >= 0 && s[k] <= 1000
  )) return false;

  const total =
    s.wordPractices + s.musicPractices;

  if (
    total < 1 || total > 1000 ||
    s.worlds < 1 || s.worlds > 8 ||
    s.worlds > total
  ) return false;

  if (!Object.hasOwn(s, "themeCounts"))
    return true;

  const themes = s.themeCounts;

  if (!themes ||
      typeof themes !== "object" ||
      Array.isArray(themes)) return false;

  const entries = Object.entries(themes);

  return entries.length === s.worlds &&

    entries.every(([k, n]) =>
      themeKeys.has(k) &&
      Number.isSafeInteger(n) &&
      n > 0 && n <= total
    ) &&

    entries.reduce(
      (sum, [, n]) => sum + n, 0
    ) === total;

}

export default {
  async fetch(request) {
    if (request.method !== "POST") return reply(405, { error: "method" });

    const apiKey = process.env.OPENROUTER_API_KEY;
    const demoCode = process.env.HS_AI_DEMO_CODE;
    if (!apiKey || !demoCode || demoCode.length < 24 || demoCode.length > 256)
      return reply(503, { error: "not_configured" });
    if (!authorised(request, demoCode))
      return reply(403, { error: "access_denied" });

    if (!(request.headers.get("content-type") || "").startsWith("application/json"))
      return reply(415, { error: "invalid_request" });
    if (Number(request.headers.get("content-length") || 0) > 1024)
      return reply(413, { error: "invalid_request" });

    let body;
    try {
      const raw = await request.text();
      if (raw.length > 1024) throw Error();
      body = JSON.parse(raw);
    } catch { return reply(400, { error: "invalid_request" }); }

    if (!body || !["en", "zh"].includes(body.lang))
      return reply(400, { error: "invalid_request" });

    let counts;
    if (body.mode === "example" && Object.keys(body).length === 3 &&
        Object.hasOwn(samples, body.scenario)) {
      // Sample data comes from the server, never from browser history.
      counts = samples[body.scenario];
    } else if (body.mode === "adult-test" && Object.keys(body).length === 4 &&
               body.adultOnly === true && validCounts(body.counts)) {
      counts = {
        wordPractices: body.counts.wordPractices,
        musicPractices: body.counts.musicPractices,
        worlds: body.counts.worlds
      };
    } else {
      return reply(400, { error: "invalid_request" });
    }

    const now = Date.now();
    recent = recent.filter(t => now - t < 60000);
    if (recent.length >= 6) return reply(429, { error: "rate_limited" });
    recent.push(now);

   
const exampleThemes = {
  language: {
    fruits: 12,
    animals: 8,
    transport: 6,
    colors: 6
  },
  music: {
    shapes: 10,
    numbers: 8,
    food: 6
  }
};

const themeCounts = body.mode === "example"
  ? exampleThemes[body.scenario]
  : body.counts.themeCounts;

const summary = {

  source: body.mode === "example"
    ? "fictional demonstration"
    : "adult-only test session",

  wordPractices: counts.wordPractices,
  musicPractices: counts.musicPractices,

  completedPractices:
    counts.wordPractices + counts.musicPractices,

  learningThemesExplored: counts.worlds,

  ...(themeCounts ? { themeCounts } : {})

};

const model = "openrouter/free";

const instructions = [

  "You write brief educational demonstration reports for HeartSync, a rhythm-based English learning and music activity platform.",

  "The inputs are fictional or adult-only demonstration counts, not a child assessment.",

  "Describe only the supplied counts, distinguishing completed word and music activities from taps, scores, or time.",

  "If themeCounts are provided, name one or two recorded themes and their actual counts. They represent completed activities, not preferences or mastery. Do not invent a word/music breakdown within each theme. Suggest an optional activity linked to a recorded theme.",

  "Do not infer attention, ability, intelligence, improvement, diagnoses, emotional state, motivation, preferences, or clinical outcomes.",

  "Do not invent dates, words practised, accuracy, duration, or other data. No medical advice.",

  "Give one optional rhythm learning activity and one optional shared activity; avoid pressure, ranking, or guaranteed benefits.",

  
"Research context: IES (2016, revised 2019), recommendation 2, supports teaching recognition and manipulation of speech sounds and linking sounds to letters.",

"Gordon et al. (2015, DOI 10.3389/fpsyg.2015.01777) found a small average benefit of music training for phonological awareness, but no significant overall reading fluency effect.",

"As a HeartSync activity adaptation, suggest saying a familiar word, separating its syllables, tapping once per syllable, and blending the word again, when appropriate. For music activities, offer optional turn-taking and simple rhythms.",

"These sources inform activity design only. Do not claim that HeartSync has proven effects, infer learning gains from activity counts, or invent research findings or citations. Any suggested word is an example, not a recorded word.",
  "Each field must be concise plain text, without Markdown or HTML.",

  body.lang === "zh"
    ? "Write all fields in natural Traditional Chinese suitable for Hong Kong."
    : "Write all fields in clear British English."

].join(" ");

    try {
      const upstream = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "X-Title": "HeartSync Intelligence"
        },
        signal: AbortSignal.timeout(30000),
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: instructions },
            { role: "user", content: JSON.stringify(summary) }
          ],
          provider: {
            data_collection: "deny",
            require_parameters: true
          },
          max_tokens: 1400,
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "heartsync_report",
              strict: true,
              schema: {
                type: "object",
                additionalProperties: false,
                properties: Object.fromEntries(fields.map(k => [k, { type: "string" }])),
                required: fields
              }
            }
          }
        })
      });

      if (!upstream.ok) {
        const error = upstream.status === 429 ? "api_limit" :
          upstream.status === 402 ? "api_credit" :
          [401, 403].includes(upstream.status) ? "api_auth" :
          [400, 404, 503].includes(upstream.status) ? "model_unavailable" : "generation_failed";
        return reply(502, { error });
      }

      const data = await upstream.json();
      const choice = data.choices?.[0];
      if (!choice || choice.finish_reason !== "stop" ||
          choice.message?.refusal ||
          typeof choice.message?.content !== "string") throw Error();
      const report = JSON.parse(choice.message.content);
      if (!report || typeof report !== "object" ||
          Array.isArray(report) || Object.keys(report).length !== fields.length) throw Error();
      if (!fields.every(k => typeof report[k] === "string" &&
          report[k].trim().length > 0 && report[k].length <= 1600)) throw Error();
      return reply(200, {
        mode: body.mode, lang: body.lang, summary,
        model: typeof data.model === "string" ? data.model.slice(0, 160) : model,
        report: Object.fromEntries(fields.map(k => [k, report[k].trim()]))
      });
    } catch {
      return reply(502, { error: "generation_failed" });
    }
  }
};
