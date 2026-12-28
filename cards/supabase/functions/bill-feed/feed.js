// Turns bills into a calendar (iCalendar format). No amounts, on purpose: widgets can show on a locked phone.
const pad = (n) => String(n).padStart(2, "0");
const esc = (s) => String(s).replace(/[\\;,]/g, "\\$&").replace(/[\r\n]+/g, " ");
const plus = (s, n) => new Date(Date.parse(s + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const fold = (l) => { // lines over 75 bytes must wrap
  const out = []; let cur = "", n = 0;
  for (const ch of l) { const b = new TextEncoder().encode(ch).length; if (n + b > 73) { out.push(cur); cur = " "; n = 1; } cur += ch; n += b; }
  out.push(cur); return out.join("\r\n");
};
const days = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
// Every date an event falls on between two days; the 31st moves to the last day of shorter months.
function dates(e, from, to) {
  if (e.repeats === "none") return e.day >= from && e.day <= to ? [e.day] : [];
  const o = [], [y, m, d] = e.day.split("-").map(Number);
  if (e.repeats === "weekly") {
    let s = plus(e.day, Math.max(0, Math.ceil((Date.parse(from) - Date.parse(e.day)) / 6048e5)) * 7);
    for (; s <= to; s = plus(s, 7)) o.push(s);
    return o;
  }
  for (let [a, b] = (from > e.day ? from : e.day).split("-").map(Number); ; b === 12 ? (a++, b = 1) : b++) {
    if (`${a}-${pad(b)}-01` > to) return o;
    if (e.repeats === "yearly" && b !== m) continue;
    const s = `${a}-${pad(b)}-${pad(Math.min(d, days(a, b)))}`;
    if (s >= e.day && s >= from && s <= to) o.push(s);
  }
}
// New York wall-clock time to UTC, so daylight saving is right.
const NY = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" });
function utc(day, at) {
  const want = Date.parse(`${day}T${at.slice(0, 5)}:00Z`); let x = want;
  for (let i = 0; i < 2; i++) { const p = Object.fromEntries(NY.formatToParts(new Date(x)).map((q) => [q.type, +q.value])); x += want - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); }
  return x;
}
const z = (ms) => new Date(ms).toISOString().slice(0, 19).replace(/[-:]/g, "") + "Z";
export function buildFeed(bills, today, stamp, events = []) {
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Bill Calendar//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Our Calendar", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H"];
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
  for (const e of events) for (const d of dates(e, today, end)) {
    const title = esc(e.who ? `${e.title} (${e.who})` : e.title);
    L.push("BEGIN:VEVENT", `UID:${e.id}-${d}@our-calendar`, `DTSTAMP:${stamp}`);
    if (e.at) { const s = utc(d, e.at); L.push(`DTSTART:${z(s)}`, `DTEND:${z(s + 36e5)}`); }
    else L.push(`DTSTART;VALUE=DATE:${d.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${plus(d, 1).replace(/-/g, "")}`, "TRANSP:TRANSPARENT");
    L.push(`SUMMARY:${title}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${title}`, `TRIGGER:${e.at ? "-PT1H" : "PT9H"}`, "END:VALARM", "END:VEVENT"); // an hour before, or 9 am if it has no time
  }
  L.push("END:VCALENDAR"); return L.map(fold).join("\r\n") + "\r\n";
}
