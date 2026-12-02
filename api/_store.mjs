// Upstash Redis over REST. The Vercel ↔ Upstash integration sets one of these pairs of variables.
// Every key starts with "of:", so the store can be shared with another project safely.
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
export const P = "of:";
export const day = (d = new Date()) => d.toISOString().slice(0, 10);

// Many commands in one request (Upstash REST pipeline) → their results, in order.
export async function pipe(cmds) {
  if (!cmds.length) return [];
  if (!URL_ || !TOKEN) throw new Error("store not configured");
  const res = await fetch(`${URL_}/pipeline`, {
    method: "POST", headers: { Authorization: `Bearer ${TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify(cmds.map((c) => c.map(String))),
  });
  if (!res.ok) throw new Error(`store ${res.status}`);
  return (await res.json()).map((r) => r.result);
}
