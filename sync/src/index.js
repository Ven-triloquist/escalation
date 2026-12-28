// Escalation save sync: a tiny Cloudflare Worker with one KV namespace.
// A save is stored under a random sync code that the game generates. The code is the only key,
// so treat it like a password for your save game. Nothing else is stored: no names, no accounts.
//
//   GET  /v1/save/<CODE>   -> {state, at}  or 404
//   PUT  /v1/save/<CODE>   body {state}    -> {ok, at}
//
// The game merges local and cloud progress itself before it writes (see web/game.js, merge()).

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};
const CODE = /^\/v1\/save\/([A-HJKMNP-Z2-9]{12})$/;
const MAX_BYTES = 64 * 1024;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const url = new URL(req.url);
    if (url.pathname === "/" || url.pathname === "/v1") return json({ service: "escalation-sync", ok: true });
    const m = url.pathname.match(CODE);
    if (!m) return json({ error: "not_found" }, 404);
    const key = "save:" + m[1];

    if (req.method === "GET") {
      const v = await env.SAVES.get(key);
      if (!v) return json({ error: "no_save" }, 404);
      return new Response(v, { headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
    }

    if (req.method === "PUT") {
      const text = await req.text();
      if (text.length > MAX_BYTES) return json({ error: "too_big" }, 413);
      let body;
      try { body = JSON.parse(text); } catch { return json({ error: "bad_json" }, 400); }
      const s = body && body.state;
      if (!s || typeof s !== "object" || s.v !== 1 || typeof s.xp !== "number" || typeof s.done !== "object") return json({ error: "bad_save" }, 400);
      const at = Date.now();
      await env.SAVES.put(key, JSON.stringify({ state: s, at }));
      return json({ ok: true, at });
    }

    return json({ error: "method_not_allowed" }, 405);
  },
};
