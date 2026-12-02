// Owner-only list of creator applications: /api/apps?token=…
import { pipe, P } from "./_store.mjs";

export async function GET(request) {
  const q = new URL(request.url).searchParams;
  if (!process.env.STATS_TOKEN || q.get("token") !== process.env.STATS_TOKEN) return new Response("no", { status: 401 });
  const [list] = await pipe([["LRANGE", `${P}apps`, 0, 499]]);
  const apps = (list || []).map((r) => { try { return JSON.parse(r); } catch { return null; } }).filter(Boolean);
  return new Response(JSON.stringify({ apps }), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
