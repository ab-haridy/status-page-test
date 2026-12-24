// Renders the status page as one self-contained HTML file: no network, no
// scripts, the fonts embedded. Layout after the Banafsijy prototype «الحرف هو
// المشهد» (large numerals that fill with ink, numbered sections, ink rules),
// in the kit's own blue. State colors are checked for colour-blind separation;
// every state also carries its name and icon, so none is told by colour alone.

import { existsSync, readFileSync } from "node:fs";
import { STATE_ORDER, STATES } from "./model.mjs";

const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

// `code` in task titles, as in tasks.md.
const inline = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");

const num = (n) => (n === null || n === undefined ? "—" : Number.isInteger(n) ? String(n) : String(Number(n.toFixed(2))));

// Arabic counted nouns: 1, 2, 3–10, 11+ (decimals take the singular).
function counted(n, [one, two, few, many]) {
  if (!Number.isInteger(n)) return `${num(n)} ${one}`;
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return `${n} ${few}`;
  return `${n} ${many}`;
}
const hoursText = (n) => counted(n ?? 0, ["ساعة", "ساعتان", "ساعات", "ساعة"]);
const tasksText = (n) => counted(n, ["مهمة واحدة", "مهمتان", "مهام", "مهمة"]);
const andList = (ids) => ids.join(" و");

const ICONS = {
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  done: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  ready: '<path d="M5 15c-1.5 1.5-2 5-2 5s3.5-.5 5-2m-.5-3.5L13 9m-7 3 2-4h4l-6 4Zm6 6 4-2v-4l-4 6Zm1.5-11.5C15.5 4.5 19 4 20 4c0 1-.5 4.5-2.5 6.5L12 16l-4-4 5.5-5.5Z"/>',
  hourglass: '<path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/>',
  progress: '<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4V8Z"/>',
  blocked: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',
  waiting: '<circle cx="12" cy="12" r="9" stroke-dasharray="3 3"/><path d="M12 8v4"/>',
  flag: '<path d="M5 21V4m0 0h11l-2 4 2 4H5"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>',
  chart: '<path d="M4 20h16M7 16v-4M12 16V8M17 16v-7"/>',
  columns: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  github:
    '<path d="M9 19c-4 1.5-4-2-6-2.5m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12 12 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>',
  human: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  agent: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4m-3 9v1m6-1v1M9 17h6"/>',
};
const icon = (name) => `<svg class="ico" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const sprite = () =>
  `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#e9edf5"/><line x1="0" y1="0" x2="0" y2="6" stroke="#bcc7d8" stroke-width="2"/></pattern></defs>${Object.entries(
    ICONS,
  )
    .map(([k, v]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`)
    .join("")}</svg>`;

function fontFaces() {
  const font = (rel) => new URL(rel, import.meta.url);
  const faces = [
    ["Plex", "./fonts/IBMPlexSansArabic-Regular.woff2", "400"],
    ["Plex", "./fonts/IBMPlexSansArabic-Bold.woff2", "700"],
    ["Alexandria", "./fonts/Alexandria-Variable.woff2", "100 900"],
  ];
  return faces
    .filter(([, rel]) => existsSync(font(rel)))
    .map(
      ([family, rel, weight]) =>
        `@font-face{font-family:"${family}";font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${readFileSync(font(rel)).toString("base64")}) format("woff2")}`,
    )
    .join("\n");
}

const NEW_TAB = '<span class="sr"> (تفتح في صفحة جديدة)</span>';
const link = (url, text, cls = "gh") =>
  `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${text}${NEW_TAB}</a>`;
const issueLink = (i) => (i.url ? link(i.url, `${icon("github")}#${i.issue}`) : "");
const state = (s) => `<span class="state s-${s}">${icon(s)}${STATES[s]}</span>`;
const who = (i) => `<span>${icon(i.who === "human" ? "human" : "agent")}${i.who === "human" ? "إنسان" : "وكيل"}</span>`;

function unblocksText(i) {
  const n = i.unblocks.length;
  if (!n) return "";
  const label = n === 1 ? "مهمة" : n === 2 ? "مهمتين" : n <= 10 ? `${n} مهام` : `${n} مهمة`;
  return `<span class="unblocks">${icon("flag")}تفتح ${label}: ${andList(i.unblocks)}</span>`;
}

function taskRow(i, { showGroup = false } = {}) {
  const meta = [
    who(i),
    `<span>${icon("clock")}${hoursText(i.estimate)}</span>`,
    showGroup ? `<span>${esc(i.group)}</span>` : "",
    i.state === "waiting" ? `<span>${icon("hourglass")}تنتظر ${andList(i.waitingOn)}</span>` : "",
    i.blocked ? `<span class="why">السبب: ${inline(i.blocked)}</span>` : "",
    unblocksText(i),
    issueLink(i),
  ].filter(Boolean);
  return `<li class="row"><span class="id">${esc(i.id)}</span><span class="t">${inline(i.title)}</span><span class="meta">${meta.join("")}</span></li>`;
}

function lead(m) {
  const parts = [`أُنجز <b>${hoursText(m.estimateDone)}</b> من <b>${num(m.estimateTotal)}</b> مقدّرة.`];
  if (m.count.done === m.total) return `${parts[0]} انتهت كل المهام.`;
  let tasks = `انتهت <b>${m.count.done} من ${m.total}</b> مهام`;
  if (m.count.progress) tasks += `، و${m.count.progress === 1 ? "مهمة جارية" : m.count.progress === 2 ? "مهمتان جاريتان" : `${m.count.progress} جارية`}`;
  if (m.count.blocked) tasks += `، و${m.count.blocked === 1 ? "مهمة متوقفة" : `${m.count.blocked} متوقفة`}`;
  parts.push(`${tasks}.`);
  if (m.count.ready) parts.push(`<b>${tasksText(m.count.ready)}</b> جاهزة للبدء الآن.`);
  else if (m.next.items.length) parts.push(`لا مهمة جاهزة الآن: ما تبقى ينتظر انتهاء <b>${andList(m.next.items.map((i) => i.id))}</b>.`);
  return parts.join(" ");
}

function chapter(n, iconName, id, title, intro, body = "") {
  return `<section id="${id}" aria-labelledby="h-${id}">
<div class="chapter"><p class="chapter-num" aria-hidden="true">${n}${icon(iconName)}</p>
<div><h2 id="h-${id}">${title}</h2>${intro ? `<p class="intro">${intro}</p>` : ""}${body}</div></div>`;
}

function nextSection(m) {
  const { kind, items } = m.next;
  let intro;
  if (items.length === 0) intro = m.count.done === m.total ? "انتهت كل المهام." : "لا مهمة جاهزة الآن.";
  else if (kind === "ready") intro = "المهام الجاهزة للبدء، مرتبة بعدد ما تفتحه من مهام بعدها.";
  else intro = "لا مهمة جاهزة الآن، فهذه المهام التي ينتظرها غيرها، مرتبة بعدد ما تفتحه:";
  const list = items.length ? `<ul class="rows">${items.map((i) => taskRow(i, { showGroup: true })).join("")}</ul>` : "";
  return `${chapter(1, "compass", "next", "ما التالي", intro, list)}</section>`;
}

function donut(m) {
  const C = 2 * Math.PI * 48;
  const shown = STATE_ORDER.filter((s) => m.count[s]);
  const gap = shown.length > 1 ? 2 : 0;
  let offset = 0;
  const arcs = shown
    .map((s) => {
      const len = (m.count[s] / m.total) * C;
      const stroke = s === "waiting" ? "url(#hatch)" : `var(--${s})`;
      const arc = `<circle cx="60" cy="60" r="48" fill="none" stroke="${stroke}" stroke-dasharray="${(len - gap).toFixed(2)} ${(C - len + gap).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}"><title>${STATES[s]}: ${m.count[s]}</title></circle>`;
      offset += len;
      return arc;
    })
    .join("");
  const label = STATE_ORDER.map((s) => `${STATES[s]} ${m.count[s]}`).join("، ");
  const legend = STATE_ORDER.map(
    (s) => `<li><span class="sw sw-${s}"></span>${icon(s)}${STATES[s]}<b>${m.count[s]}</b></li>`,
  ).join("");
  return `<figure class="card"><h3 class="chart-title">المهام حسب حالتها</h3>
<div class="donut-wrap"><svg class="donut" viewBox="0 0 120 120" width="160" height="160" role="img" aria-label="${m.total} مهمة: ${label}">
<g transform="rotate(-90 60 60)" stroke-width="16">${arcs}</g>
<text x="60" y="58" text-anchor="middle" font-size="26" font-weight="800">${m.count.done}</text>
<text x="60" y="76" text-anchor="middle" font-size="11" class="sub">من ${m.total} منتهية</text></svg>
<ul class="legend">${legend}</ul></div></figure>`;
}

function niceStep(max) {
  const raw = max / 3;
  const pow = 10 ** Math.floor(Math.log10(raw || 1));
  return [1, 2, 5, 10].map((k) => k * pow).find((s) => s >= raw) ?? pow * 10;
}

function burnUp(m, now) {
  const head = '<figure class="card"><h3 class="chart-title">الساعات المنجزة مع الوقت</h3>';
  if (!m.timeline.length) {
    return `${head}<p class="empty">${icon("chart")}يظهر الرسم بعد إغلاق أول issue على GitHub.</p></figure>`;
  }
  const X0 = 500;
  const X1 = 40;
  const Y0 = 190;
  const Y1 = 20;
  const times = m.timeline.map((p) => Date.parse(p.at));
  const end = Math.max(now.getTime(), times.at(-1));
  const span = Math.max(end - times[0], 10 * 60 * 1000);
  const start = times[0] - span * 0.08;
  const x = (t) => X0 - ((t - start) / (end - start)) * (X0 - X1);
  const total = m.estimateTotal || 1;
  const y = (h) => Y0 - (h / total) * (Y0 - Y1);

  let d = `M${X0} ${Y0}`;
  let prevY = Y0;
  const dots = m.timeline.map((p, k) => {
    const px = x(times[k]);
    const py = y(p.hours);
    d += ` L${px.toFixed(1)} ${prevY.toFixed(1)} L${px.toFixed(1)} ${py.toFixed(1)}`;
    prevY = py;
    return { px, py, p };
  });
  d += ` L${X1} ${prevY.toFixed(1)}`;

  const multiDay = end - start > 36 * 3600 * 1000;
  const fmt = new Intl.DateTimeFormat(
    "ar-SA-u-nu-latn",
    multiDay ? { day: "numeric", month: "long" } : { hour: "numeric", minute: "2-digit" },
  );
  const step = niceStep(total);
  const grid = [];
  for (let h = step; h < total; h += step) {
    grid.push(
      `<line x1="${X1}" y1="${y(h).toFixed(1)}" x2="${X0}" y2="${y(h).toFixed(1)}"/><text class="axis" x="${X0 + 8}" y="${(y(h) + 4).toFixed(1)}">${num(h)}</text>`,
    );
  }
  const ticks = [0, 1, 2].map((k) => {
    const t = start + ((end - start) * k) / 3;
    return `<text class="axis" x="${x(t).toFixed(1)}" y="212" text-anchor="middle">${esc(fmt.format(t))}</text>`;
  });
  const last = dots.at(-1);
  const label = `الساعات المقدّرة المنجزة مع الوقت: ${m.timeline.map((p) => `${num(p.hours)} بعد ${p.id}`).join("، ")}، من ${num(total)}`;
  return `${head}<svg class="burn" viewBox="0 0 540 230" width="540" height="230" role="img" aria-label="${esc(label)}">
<g class="grid">${grid.join("")}<line x1="${X1}" y1="${Y0}" x2="${X0}" y2="${Y0}" class="base"/></g>
<text class="axis" x="${X0 + 8}" y="${Y0 + 4}">0</text>
<line x1="${X1}" y1="${Y1}" x2="${X0}" y2="${Y1}" class="total"/>
<text class="axis" x="${X1}" y="${Y1 - 6}" text-anchor="end">${num(total)} ساعة: المجموع</text>
<path d="${d} L${X1} ${Y0} Z" class="area"/><path d="${d}" class="line"/>
<g class="dots">${dots.map(({ px, py, p }) => `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5"><title>${esc(fmt.format(Date.parse(p.at)))}: انتهت ${esc(p.id)} ${esc(p.title)} · ${num(p.hours)} ساعة</title></circle>`).join("")}</g>
<text class="val" x="${last.px.toFixed(1)}" y="${(last.py - 10).toFixed(1)}" text-anchor="middle">${num(last.p.hours)}</text>
${ticks.join("")}<text class="axis" x="${X1 + 10}" y="212" text-anchor="middle">الآن</text></svg>
<p class="note">كل نقطة مهمة أُغلقت على GitHub. الخط المتقطع مجموع الساعات المقدّرة.${m.untimed ? ` ${tasksText(m.untimed)} منتهية بلا تاريخ إغلاق لا تظهر في الرسم.` : ""}</p></figure>`;
}

function board(m) {
  const order = ["ready", "progress", "blocked", "waiting", "done"];
  const empty = {
    ready: "لا مهمة جاهزة",
    progress: "لا مهمة جارية",
    blocked: "لا مهمة متوقفة",
    waiting: "لا مهمة تنتظر",
    done: "لم تنتهِ مهمة بعد",
  };
  const cols = order
    .map((s) => {
      const list = m.items.filter((i) => i.state === s);
      const body = list.length
        ? `<ul class="rows">${list.map((i) => taskRow(i)).join("")}</ul>`
        : `<p class="empty">${empty[s]}</p>`;
      return `<div class="col s-${s}"><h3>${icon(s)}${STATES[s]}<b>${list.length}</b></h3>${body}</div>`;
    })
    .join("");
  return `${chapter(3, "columns", "board", "لوحة العمل", "كل مهمة في عمود حالتها.")}
<div class="board" role="region" aria-label="أعمدة لوحة العمل" tabindex="0">${cols}</div></section>`;
}

function groupsSection(m) {
  const rows = m.groups
    .map((g) => {
      const parts = STATE_ORDER.filter((s) => g.hours[s] > 0);
      const label = parts.map((s) => `${STATES[s]} ${num(g.hours[s])}`).join("، ");
      const segs = parts
        .map(
          (s) =>
            `<span class="seg-${s}" style="inline-size:${((g.hours[s] / (g.estimate || 1)) * 100).toFixed(2)}%" title="${STATES[s]}: ${num(g.hours[s])} ساعة"></span>`,
        )
        .join("");
      const chips = parts.map((s) => `<span><i class="sw sw-${s}"></i>${STATES[s]} ${num(g.hours[s])}</span>`).join("");
      const name = g.url ? link(g.url, esc(g.title), "name") : `<span class="name">${esc(g.title)}</span>`;
      return `<div class="group-row"><div class="group-head">${name}<b>${num(g.estimateDone)} من ${hoursText(g.estimate)}</b></div>
<div class="stack" role="img" aria-label="${esc(g.title)}، بالساعات: ${label}">${segs}</div><p class="chips">${chips}</p></div>`;
    })
    .join("");
  return `${chapter(4, "layers", "groups", "المجموعات", "ساعات كل مجموعة حسب حالة مهامها.", rows)}</section>`;
}

function table(m) {
  const rows = m.items
    .map(
      (i) =>
        `<tr><th scope="row"><span class="id">${esc(i.id)}</span> ${inline(i.title)}</th><td>${state(i.state)}</td><td>${i.who === "human" ? "إنسان" : "وكيل"}</td><td class="n">${num(i.estimate)}</td><td>${i.url ? link(i.url, `#${i.issue}`, "plain") : "—"}</td></tr>`,
    )
    .join("");
  return `${chapter(5, "list", "all", "كل المهام", "")}
<div class="table-wrap" role="region" aria-label="جدول كل المهام" tabindex="0"><table>
<thead><tr><th scope="col">المهمة</th><th scope="col">الحالة</th><th scope="col">ينفذها</th><th scope="col">التقدير (ساعة)</th><th scope="col">issue</th></tr></thead>
<tbody>${rows}</tbody></table></div></section>`;
}

const CSS = `
:root{--brand:#1f5fbf;--field:#163f80;--thin:#c9dbf5;--ink:#152238;--muted:#4f5b6e;--line:#dde3ee;--line-strong:#c3cddd;--ground:#f5f7fb;--paper:#fff;
--done:#2f6fd6;--progress:#e0a000;--ready:#0e9f86;--blocked:#c8283c;--hatch:repeating-linear-gradient(45deg,#e9edf5 0 3px,#bcc7d8 3px 5px);
--display:"Alexandria","Plex",system-ui,sans-serif;--body:"Plex",system-ui,"Segoe UI",Tahoma,sans-serif;--gutter:max(1.25rem,4vw);color-scheme:light}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:var(--body);background:var(--ground);color:var(--ink);line-height:1.7}
.wrap{max-inline-size:80rem;margin-inline:auto;padding-inline:var(--gutter)}
a{color:inherit}
:focus-visible{outline:3px solid var(--brand);outline-offset:3px}
code{font-size:.9em;padding-inline:.3em;border-radius:.25rem;background:var(--line)}
.sr{position:absolute;inline-size:1px;block-size:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.ico{inline-size:1.25em;block-size:1.25em;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;vertical-align:-.25em}
.top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:.25rem 1.5rem;padding-block:1rem}
.mark{font:800 1.15rem/1 var(--display);display:flex;align-items:center;gap:.5rem}
.mark .ico{color:var(--brand)}
.btn{display:inline-flex;align-items:center;gap:.5rem;min-block-size:44px;padding:.5rem 1.25rem;border:2px solid var(--ink);border-radius:999px;font-weight:700;text-decoration:none;font-size:.95rem}
nav.sections{display:flex;flex-wrap:wrap;gap:0 1.25rem;font-weight:700;font-size:.95rem;order:3;inline-size:100%}
nav.sections a{text-decoration:none;color:var(--muted);display:inline-flex;align-items:center;gap:.35rem;min-block-size:44px}
nav.sections a:hover{color:var(--ink)}
@media (min-width:900px){nav.sections{order:0;inline-size:auto}}
.hero{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:1rem 3rem;align-items:end;padding-block:2.5rem 0}
.eyebrow{color:var(--muted);font-size:.95rem;display:flex;align-items:center;gap:.4rem;flex-wrap:wrap;overflow-wrap:anywhere}
h1{font:800 clamp(2.2rem,6vw,5rem)/1.15 var(--display);margin-block:.5rem 1rem;text-wrap:balance}
.lead{font-size:1.15rem;color:var(--muted);max-inline-size:40rem}
.lead b{color:var(--ink)}
.numeral{display:grid;font:800 clamp(6.5rem,19vw,15rem)/1 var(--display);white-space:nowrap;font-variant-numeric:tabular-nums}
.numeral span{grid-area:1/1}
.numeral .thin{color:var(--thin)}
.numeral .ink{color:var(--field);clip-path:inset(calc(100% - var(--p)) 0 0 0)}
.numeral small{font-size:.45em}
.rule{border:0;border-block-start:2px solid var(--ink);margin-block:1.5rem 0}
.figures{list-style:none;display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
.figures li{padding:1.25rem 0 1.5rem;padding-inline-end:1.25rem;display:grid;gap:.25rem;align-content:start}
.figures li+li{border-inline-start:1px solid var(--line-strong);padding-inline-start:1.25rem}
.figures .ico{inline-size:1.6rem;block-size:1.6rem;color:var(--brand)}
.figure{font:700 clamp(2.2rem,4.5vw,3.75rem)/1.2 var(--display);font-variant-numeric:tabular-nums}
.figure small{font-size:.4em;font-weight:400;color:var(--muted)}
.figures span{color:var(--muted)}
section{padding-block:4.5rem 0}
.chapter{display:grid;grid-template-columns:minmax(0,.55fr) minmax(0,1.45fr);gap:1.5rem 3rem;border-block-start:2px solid var(--ink);padding-block-start:1.5rem}
.chapter-num{font:800 clamp(4rem,9vw,7rem)/1 var(--display);color:var(--brand);display:flex;align-items:flex-start;gap:.75rem}
.chapter-num .ico{inline-size:2.25rem;block-size:2.25rem;stroke-width:1.75;margin-block-start:.6rem;color:var(--ink)}
h2{font:700 clamp(1.5rem,2.8vw,2.2rem)/1.35 var(--display);margin-block-end:.5rem}
.chart-title{font:700 1.15rem/1.4 var(--display);margin-block-end:.5rem}
.intro{color:var(--muted);margin-block-end:1.5rem;max-inline-size:40rem}
.charts{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:2rem;margin-block-start:1.5rem}
.card{background:var(--paper);border-radius:16px;padding:1.25rem 1.5rem;box-shadow:0 4px 0 var(--line);min-inline-size:0;display:flex;flex-direction:column}
.card .empty{flex:1}
.donut-wrap{display:grid;grid-template-columns:10rem minmax(0,1fr);gap:1.5rem;align-items:center;flex:1}
.donut{display:block;inline-size:100%;max-inline-size:10rem;block-size:auto;min-inline-size:0}
.donut text{font-family:var(--display);fill:var(--ink)}
.donut .sub{font-family:var(--body);fill:var(--muted)}
.legend{list-style:none;display:grid;gap:.4rem}
.legend li{display:flex;align-items:center;gap:.5rem}
.legend li .ico{color:var(--muted)}
.legend b{margin-inline-start:auto;font:700 1.1rem var(--display);font-variant-numeric:tabular-nums}
.sw{display:inline-block;inline-size:.9rem;block-size:.9rem;border-radius:4px;flex:none}
.sw-done,.seg-done{background:var(--done)}.sw-progress,.seg-progress{background:var(--progress)}.sw-ready,.seg-ready{background:var(--ready)}.sw-blocked,.seg-blocked{background:var(--blocked)}.sw-waiting,.seg-waiting{background:var(--hatch)}
.burn{display:block;inline-size:100%;block-size:auto;min-inline-size:0}
.burn .axis{font-family:var(--body);font-size:12px;fill:var(--muted)}
.burn .val{font-family:var(--display);font-weight:700;font-size:13px;fill:var(--ink)}
.burn .grid line{stroke:#e9edf5;stroke-width:1}.burn .grid .base{stroke:var(--line-strong)}
.burn .total{stroke:var(--ink);stroke-width:1.5;stroke-dasharray:5 5}
.burn .line{fill:none;stroke:var(--done);stroke-width:2.5;stroke-linejoin:round}
.burn .area{fill:var(--done);opacity:.1}
.burn .dots circle{fill:var(--done);stroke:#fff;stroke-width:2}
.note{color:var(--muted);font-size:.9rem;margin-block-start:.5rem}
.rows{list-style:none}
.row{display:grid;grid-template-columns:3.5rem minmax(0,1fr);gap:.25rem 1rem;align-items:baseline;padding-block:.9rem;border-block-start:1px solid var(--line-strong)}
.row:last-child{border-block-end:1px solid var(--line-strong)}
.id{font:700 1.05rem/1.4 var(--display);color:var(--brand);font-variant-numeric:tabular-nums}
.t{font-weight:700;font-size:1.05rem}
.meta{grid-column:2/-1;color:var(--muted);font-size:.9rem;display:flex;flex-wrap:wrap;align-items:center;gap:.25rem .9rem}
.meta>span{display:inline-flex;align-items:center;gap:.3rem}
.meta .why{color:var(--ink)}
.gh{font-weight:700;white-space:nowrap;display:inline-flex;align-items:center;gap:.3rem;color:var(--brand)}
.unblocks{color:var(--field);font-weight:700}
.board{display:grid;grid-template-columns:repeat(5,minmax(13.5rem,1fr));gap:1.5rem;overflow-x:auto;padding-block-end:.5rem;margin-block-start:1.5rem;position:relative}
.col h3{font:700 1.1rem/1.4 var(--display);display:flex;align-items:center;gap:.45rem;border-block-start:6px solid var(--tone);padding-block:.75rem}
.col.s-waiting h3{border-image:var(--hatch) 1}
.col h3 .ico{color:var(--tone-ink,var(--tone))}
.col h3 b{font:800 1.6rem/1 var(--display);margin-inline-start:auto}
.col .row{grid-template-columns:3rem minmax(0,1fr)}
.col .meta{grid-column:1/-1}
.s-done{--tone:var(--done);--tone-ink:#1f5fbf}.s-progress{--tone:var(--progress);--tone-ink:#855e00}.s-ready{--tone:var(--ready);--tone-ink:#0a6f5d}.s-blocked{--tone:var(--blocked);--tone-ink:#b0213a}.s-waiting{--tone:#bcc7d8;--tone-ink:var(--muted)}
.empty{color:var(--muted);border:2px dashed var(--line-strong);border-radius:12px;padding:1rem;text-align:center;display:flex;gap:.5rem;justify-content:center;align-items:center}
.group-row{padding-block:1rem;border-block-start:1px solid var(--line-strong)}
.group-head{display:flex;justify-content:space-between;gap:1rem;align-items:baseline}
.group-head .name{font-weight:700;color:var(--ink)}
.group-head b{font:700 1.05rem var(--display);white-space:nowrap}
.stack{display:flex;gap:2px;block-size:22px;border-radius:6px;overflow:hidden;margin-block:.6rem .4rem;background:var(--line)}
.stack span{display:block;block-size:100%}
.chips{display:flex;flex-wrap:wrap;gap:.25rem 1rem;color:var(--muted);font-size:.9rem}
.chips .sw{inline-size:.7rem;block-size:.7rem;border-radius:3px;margin-inline-end:.3rem;vertical-align:-1px}
.table-wrap{position:relative;overflow-x:auto;margin-block-start:1.5rem}
table{inline-size:100%;border-collapse:collapse}
th,td{text-align:start;padding:.7rem .75rem;border-block-end:1px solid var(--line-strong);vertical-align:baseline}
thead th{border-block-end:2px solid var(--ink);font-size:.9rem;color:var(--muted);white-space:nowrap}
tbody th{font-weight:400;min-inline-size:14rem}
td{white-space:nowrap}
td.n{font-variant-numeric:tabular-nums}
.state{display:inline-flex;align-items:center;gap:.35rem;font-weight:700;font-size:.9rem;white-space:nowrap}
.state .ico{color:var(--tone-ink,var(--tone))}
.plain{color:var(--brand);font-weight:700}
footer{margin-block:5rem 3rem;color:var(--muted);font-size:.9rem;border-block-start:2px solid var(--ink);padding-block-start:1rem}
@media (max-width:860px){
.hero{grid-template-columns:1fr}.numeral{order:-1}
.figures{grid-template-columns:repeat(2,minmax(0,1fr))}
.figures li:nth-child(3){border-inline-start:0;padding-inline-start:0}
.chapter,.charts{grid-template-columns:1fr}
.donut-wrap{grid-template-columns:8.5rem minmax(0,1fr)}
.board{grid-template-columns:1fr;overflow-x:visible}
}
@media (max-width:600px){.burn .axis{font-size:20px}.burn .val{font-size:22px}}`;

export function render(m, { builtAt, source, now = new Date() }) {
  const repo = m.repo ? `https://github.com/${m.repo}` : null;
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="حالة مشروع ${esc(m.title)}: ما أُنجز، وما التالي، والمهام حسب حالتها.">
<title>حالة المشروع: ${esc(m.title)}</title>
<style>
${fontFaces()}
${CSS}
</style>
</head>
<body>
${sprite()}
<div class="wrap">
<header class="top">
  <span class="mark">${icon("chart")}حالة المشروع</span>
  <nav class="sections" aria-label="أقسام الصفحة">
    <a href="#next">${icon("compass")}ما التالي</a><a href="#progress">${icon("chart")}التقدم</a><a href="#board">${icon("columns")}لوحة العمل</a><a href="#groups">${icon("layers")}المجموعات</a><a href="#all">${icon("list")}كل المهام</a>
  </nav>
  ${repo ? link(repo, `${icon("github")}المستودع`, "btn") : ""}
</header>

<main>
<div class="hero">
  <div>
    <p class="eyebrow">${icon("clock")}آخر تحديث: ${esc(builtAt)} · ${esc(source)}</p>
    <h1>${esc(m.title)}</h1>
    <p class="lead">${lead(m)}</p>
  </div>
  <p class="numeral" style="--p:${m.percent}%" role="img" aria-label="أُنجز ${m.percent}% من الساعات المقدّرة"><span class="thin" aria-hidden="true">${m.percent}<small>%</small></span><span class="ink" aria-hidden="true">${m.percent}<small>%</small></span></p>
</div>
<hr class="rule">
<ul class="figures">
  <li>${icon("clock")}<p class="figure">${num(m.estimateDone)} <small>من ${num(m.estimateTotal)}</small></p><span>ساعة مقدّرة منجزة</span></li>
  <li>${icon("done")}<p class="figure">${m.count.done} <small>من ${m.total}</small></p><span>مهام منتهية</span></li>
  <li>${icon("ready")}<p class="figure">${m.count.ready}</p><span>جاهزة للبدء الآن</span></li>
  <li>${icon("hourglass")}<p class="figure">${num(m.hoursRemaining)}</p><span>ساعة متبقية</span></li>
</ul>

${nextSection(m)}

${chapter(2, "chart", "progress", "التقدم", "المهام حسب حالتها، والساعات المنجزة مع الوقت.")}
<div class="charts">${donut(m)}${burnUp(m, now)}</div></section>

${board(m)}

${groupsSection(m)}

${table(m)}
</main>

<footer>بُنيت بأمر <code>npm run status</code> من <code>docs/tasks.md</code>.</footer>
</div>
</body>
</html>
`;
}
