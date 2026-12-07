/* term.js — which term it is, which week of it, and whether this week is a
   break. Lifted out of display.html so the week board and the Today page
   cannot drift apart: a term date corrected in Settings has to move both
   badges, and two copies of this maths would eventually disagree.

   Every function takes the settings object, so nothing here reads global
   state and the whole file can be tested on its own. */

export function iso(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0")
         + "-" + String(d.getDate()).padStart(2, "0");
}
export function addDays(d, n) {
  const x = new Date(d); x.setDate(x.getDate() + n); return x;
}
export function mondayOf(d) {
  const x = new Date(d);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  x.setHours(0, 0, 0, 0);
  return x;
}

/* The Mondays that fall inside a break, each mapped to the break's name. */
export function breakWeeks(settings) {
  const out = {};
  ((settings && settings.breaks) || []).forEach(b => {
    if (!b || !b.start) return;
    const s0 = mondayOf(new Date(b.start + "T00:00:00"));
    const e0 = mondayOf(new Date((b.end || b.start) + "T00:00:00"));
    if (isNaN(s0) || isNaN(e0) || e0 < s0) return;
    for (let c = new Date(s0); c <= e0; c = addDays(c, 7))
      out[iso(c)] = b.name || "Break";
  });
  return out;
}

export function semesterOf(d, settings) {
  const s = settings || {};
  const mon = mondayOf(d);
  const base3 = [
    ["Spring", s.springStart],
    ["Summer", s.summerStart],
    ["Fall",   s.fallStart],
    // the old single field still counts, so nothing breaks on upgrade
    ["",       s.semesterStart]
  ].filter(t => t[1])
   .map(t => ({ name: t[0], d: new Date(t[1] + "T00:00:00") }))
   .filter(t => !isNaN(t.d));
  if (!base3.length) return null;

  // The three dates describe a year that repeats, so project each term into
  // the neighbouring years too. Without this the count runs on for ever and
  // next August reads "Summer WK 12" instead of "Fall WK 1".
  const terms = [];
  for (const t of base3)
    for (const shift of [-1, 0, 1]) {
      const dd = new Date(t.d);
      dd.setFullYear(dd.getFullYear() + shift);
      terms.push({ name: t.name, start: mondayOf(dd) });
    }
  terms.sort((a, b) => a.start - b.start);

  // the latest term that has already begun
  let pick = terms[0];
  for (const t of terms) if (t.start <= mon) pick = t;

  // Count the weeks rather than subtracting dates, so a break week can simply
  // be skipped: the week after spring break carries on from the week before it.
  const skip = breakWeeks(s);
  let week = 0;
  for (let c = new Date(pick.start); c <= mon; c = addDays(c, 7))
    if (!skip[iso(c)]) week++;
  const onBreak = skip[iso(mon)] || "";
  return { name: pick.name, year: pick.start.getFullYear(),
           week: onBreak ? null : week, breakName: onBreak };
}

export function weekNumber(d, settings) {
  const t = semesterOf(d, settings);
  if (!t) return Math.round((d - mondayOf(new Date())) / 604800000);
  return t.week == null ? 0 : t.week;
}

/* "WK 12", "Fall WK 12", or the name of the break when the week is one. */
export function weekTag(d, settings) {
  const t = semesterOf(d, settings);
  if (!t) return "WK " + weekNumber(d, settings);
  if (t.week == null) return (t.breakName || "BREAK").toUpperCase();
  return (t.name ? t.name + " " : "") + "WK " + t.week;
}

/* The header badge: "Fall 2026 · Week 13", or "Spring 2027 · Spring Break". */
export function semesterBadge(d, settings) {
  const t = semesterOf(d, settings);
  if (!t) return "";
  const term = (t.name ? t.name + " " : "") + t.year;
  return term + " · " + (t.week == null
    ? (t.breakName || "Break") : "Week " + t.week);
}
