// Calendar apps cannot sign in, so the long random token in the link is the key (deploy with verify_jwt off).
import { buildFeed } from "./feed.js";
Deno.serve(async (req: Request) => {
  if (req.method !== "GET" && req.method !== "HEAD") return new Response(null, { status: 405 });
  const t = new URL(req.url).searchParams.get("t") ?? "";
  if (!/^[0-9a-f]{64}$/.test(t)) return new Response("Not found", { status: 404 });
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const r = await fetch(Deno.env.get("SUPABASE_URL")! + "/rest/v1/rpc/bill_feed", { method: "POST", headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: JSON.stringify({ t }) });
  if (!r.ok) return new Response("Try again later", { status: 503 });
  const d = await r.json();
  if (!d) return new Response("Not found", { status: 404 });
  const now = new Date(), today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return new Response(buildFeed(d.bills, today, now.toISOString().slice(0, 19).replace(/[-:]/g, "") + "Z", d.events), { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, no-store" } });
});
