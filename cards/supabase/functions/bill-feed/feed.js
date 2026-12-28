// Turns bills into a calendar (iCalendar format). No amounts, on purpose: widgets can show on a locked phone.
const pad = (n) => String(n).padStart(2, "0");
const esc = (s) => String(s).replace(/[\\;,]/g, "\\$&").replace(/[\r\n]+/g, " ");
const plus = (s, n) => new Date(Date.parse(s + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const fold = (l) => { // lines over 75 bytes must wrap
  const out = []; let cur = "", n = 0;
  for (const ch of l) { const b = new TextEncoder().encode(ch).length; if (n + b > 73) { out.push(cur); cur = " "; n = 1; } cur += ch; n += b; }
  out.push(cur); return out.join("\r\n");
};
export function buildFeed(bills, today, stamp) {
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Bill Calendar//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Bills", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H"];
  const end = plus(today, 100);
  for (const b of bills) {
    let [y, m] = b.track_from.split("-").map(Number);
    for (;; m === 12 ? (y++, m = 1) : m++) {
      const cycle = `${y}-${pad(m)}-01`; if (cycle > end) break;
      if (b.every > 1) { const [fy, fm] = b.first.split("-").map(Number), gap = (y - fy) * 12 + m - fm; if (gap < 0 || gap % b.every) continue; } // yearly, every 6 months...
      const due = `${y}-${pad(m)}-${pad(Math.min(b.due_day, new Date(Date.UTC(y, m, 0)).getUTCDate()))}`;
      if (due < b.track_from || due > end || b.paid.includes(cycle)) continue;
      const late = due < today; if (late && b.autopay) continue;
      const day = late ? today : due; // a missed bill stays on today until it is marked paid
      const title = `${late ? "❗LATE: " : b.kind === "card" ? "💳 " : "🧾 "}${b.name}${late ? "" : b.autopay ? " autopay" : " due"} (${b.who})`;
      L.push("BEGIN:VEVENT", `UID:${b.id}-${cycle}@bill-calendar`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${day.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${plus(day, 1).replace(/-/g, "")}`, `SUMMARY:${esc(title)}`, "TRANSP:TRANSPARENT");
      if (!b.autopay) for (const t of late ? ["PT9H"] : ["-PT15H", "PT9H"]) L.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(title)}`, `TRIGGER:${t}`, "END:VALARM"); // 9 am the day before, 9 am that day
      L.push("END:VEVENT");
    }
  }
  L.push("END:VCALENDAR"); return L.map(fold).join("\r\n") + "\r\n";
}
