// One-tap iPhone buttons. A Shortcut cannot sign in, so the long random token in the link is the key (deploy with verify_jwt off).
// Only POST saves: opening or previewing the link (GET) does nothing.
const say = (text: string, status = 200) => new Response(text, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return say("Not saved. In the shortcut, tap Show More and change Method to POST.");
  const q = new URL(req.url).searchParams, t = q.get("t") ?? "", what = q.get("log") ?? "", which = q.get("dog") ?? "";
  const off = "Not saved. This button is turned off or its link is wrong. Copy it again from Mason Pet Care.";
  if (!/^[0-9a-f]{64}$/.test(t) || !/^(fed|meds)$/.test(what) || !/^(all|[0-9a-f-]{36})$/.test(which)) return say(off);
  try {
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const r = await fetch(Deno.env.get("SUPABASE_URL")! + "/rest/v1/rpc/quick_log", { method: "POST", headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: JSON.stringify({ t, what, which }) });
    if (!r.ok) return say("Not confirmed. Check the app before you try again.");
    return say((await r.json()) ?? off);
  } catch { return say("Not confirmed. Check the app before you try again."); }
});
