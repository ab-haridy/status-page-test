// Renders the status page as one self-contained HTML file: no network, no
// scripts, the project's Arabic font embedded, light and dark themes.

import { existsSync, readFileSync } from "node:fs";
import { STATES } from "./model.mjs";

const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

// `code` in task titles, as in tasks.md.
const inline = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");

const num = (n) => (n === null || n === undefined ? "—" : Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, ""));

function fontFaces() {
  const faces = [
    ["app/fonts/IBMPlexSansArabic-Regular.woff2", 400],
    ["app/fonts/IBMPlexSansArabic-Bold.woff2", 700],
  ];
  return faces
    .filter(([file]) => existsSync(file))
    .map(
      ([file, weight]) =>
        `@font-face{font-family:"Plex Arabic";font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${readFileSync(file).toString("base64")}) format("woff2")}`,
    )
    .join("\n");
}

const NEW_TAB = '<span class="sr-only"> (تفتح في صفحة جديدة)</span>';

function issueLink(item) {
  if (!item.url) return '<span class="muted">بلا issue</span>';
  return `<a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">#${item.issue}${NEW_TAB}</a>`;
}

function badge(state) {
  return `<span class="badge s-${state}">${STATES[state]}</span>`;
}

function taskList(items, extra) {
  if (!items.length) return '<p class="muted">لا يوجد.</p>';
  return `<ul class="cards">${items
    .map(
      (i) => `<li class="card">
  <div class="card-head"><span class="id">${esc(i.id)}</span>${issueLink(i)}</div>
  <p class="card-title">${inline(i.title)}</p>
  <p class="muted small">${esc(i.group)} · ${num(i.estimate)} ساعة${i.who === "human" ? " · ينفذها إنسان" : ""}</p>
  ${extra ? extra(i) : ""}
</li>`,
    )
    .join("\n")}</ul>`;
}

function groupTable(g, index) {
  const pct = g.estimate ? Math.round((g.estimateDone / g.estimate) * 100) : 0;
  const head = g.url
    ? `<a href="${esc(g.url)}" target="_blank" rel="noopener noreferrer">${esc(g.title)}${NEW_TAB}</a>`
    : esc(g.title);
  return `<section class="group" aria-labelledby="g-${index + 1}">
  <div class="group-head">
    <h3 id="g-${index + 1}">${head}</h3>
    <p class="muted small">${num(g.estimateDone)} من ${num(g.estimate)} ساعة (${pct}%)</p>
  </div>
  <div class="bar" aria-hidden="true"><span style="inline-size:${pct}%"></span></div>
  <div class="table-wrap" role="region" aria-label="مهام ${esc(g.title)}" tabindex="0">
  <table>
    <thead><tr><th scope="col">المهمة</th><th scope="col">الحالة</th><th scope="col">التقدير (ساعة)</th><th scope="col">الفعلي (ساعة)</th><th scope="col">issue</th></tr></thead>
    <tbody>${g.items
      .map(
        (i) =>
          `<tr><th scope="row"><span class="id">${esc(i.id)}</span> ${inline(i.title)}</th><td>${badge(i.state)}</td><td>${num(i.estimate)}</td><td>${num(i.actual)}</td><td>${issueLink(i)}</td></tr>`,
      )
      .join("\n")}</tbody>
  </table>
  </div>
</section>`;
}

function estimateTable(m) {
  if (!m.measured.length) {
    return '<p class="muted">لا مهام منتهية لها وقت فعلي بعد. اكتب <code>actual</code> عند إغلاق كل مهمة (docs/estimate.md).</p>';
  }
  const rows = m.measured
    .map((i) => {
      const ratio = i.actual / i.estimate;
      return `<tr><th scope="row"><span class="id">${esc(i.id)}</span> ${inline(i.title)}</th><td>${num(i.estimate)}</td><td>${num(i.actual)}</td><td>${ratio.toFixed(2)}</td></tr>`;
    })
    .join("\n");
  const sumE = m.measured.reduce((s, i) => s + i.estimate, 0);
  const sumA = m.measured.reduce((s, i) => s + i.actual, 0);
  const note =
    m.measured.length < 5
      ? `<p class="muted small">المعامل تقريبي: يُحسب من ${m.measured.length} مهام فقط، والمستحسن خمس على الأقل.</p>`
      : "";
  return `<div class="panel"><div class="table-wrap" role="region" aria-label="جدول التقدير مقابل الفعلي" tabindex="0">
  <table>
    <thead><tr><th scope="col">المهمة</th><th scope="col">التقدير (ساعة)</th><th scope="col">الفعلي (ساعة)</th><th scope="col">الفعلي ÷ التقدير</th></tr></thead>
    <tbody>${rows}</tbody>
    <tfoot><tr><th scope="row">المجموع</th><td>${num(sumE)}</td><td>${num(sumA)}</td><td>${m.factor.toFixed(2)}</td></tr></tfoot>
  </table>
  </div>
  ${note}</div>`;
}

export function render(m, { builtAt, source }) {
  const waitingExtra = (i) =>
    `<p class="small">تنتظر: ${i.waitingOn.map((d) => `<span class="id">${esc(d)}</span>`).join("، ")}</p>`;
  const blockedExtra = (i) => (i.blocked ? `<p class="small">السبب: ${inline(i.blocked)}</p>` : "");
  const active = m.items.filter((i) => i.state === "progress" || i.state === "blocked");

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="حالة مشروع ${esc(m.title)}: المهام المنتهية والجارية والجاهزة، والتقدير مقابل الوقت الفعلي.">
<title>حالة المشروع: ${esc(m.title)}</title>
<style>
${fontFaces()}
:root{--bg:#f6f7f9;--surface:#fff;--text:#1a1a1a;--muted:#555b66;--border:#dfe3e8;--accent:#1f5fbf;--track:#e6e9ee;
--done:#17613a;--done-bg:#e3f2e9;--progress:#1b4f9c;--progress-bg:#e6eefa;--blocked:#a3221a;--blocked-bg:#fbe9e7;
--ready:#0b5f5f;--ready-bg:#e0f1f1;--waiting:#4b515c;--waiting-bg:#eceef2;color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{--bg:#121417;--surface:#1b1e23;--text:#ececec;--muted:#a9b0bb;--border:#30353d;--accent:#8ab4ff;--track:#2b3037;
--done:#8fd9ad;--done-bg:#1c3326;--progress:#a9c7ff;--progress-bg:#1c2a42;--blocked:#ffb3ab;--blocked-bg:#3d1f1c;
--ready:#8edede;--ready-bg:#173535;--waiting:#c4c9d2;--waiting-bg:#2a2e35}}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:"Plex Arabic",system-ui,"Segoe UI",Tahoma,sans-serif;background:var(--bg);color:var(--text);line-height:1.7}
main{max-inline-size:72rem;margin-inline:auto;padding:2rem 1.25rem 4rem}
header{margin-block-end:1.75rem;overflow-wrap:anywhere}
h1{font-size:clamp(1.5rem,4vw,2rem);line-height:1.3}
h2{font-size:1.25rem;margin-block:2.25rem .75rem}
h3{font-size:1.05rem}
a{color:var(--accent)}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
code{font-size:.9em;padding-inline:.3em;border-radius:.25rem;background:var(--track)}
.muted{color:var(--muted)}.small{font-size:.875rem}
.sr-only{position:absolute;inline-size:1px;block-size:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(11rem,100%),1fr));gap:.75rem}
.kpi{background:var(--surface);border:1px solid var(--border);border-radius:.75rem;padding:1rem 1.1rem}
.kpi .label{color:var(--muted);font-size:.875rem}
.kpi .value{font-size:1.75rem;font-weight:700;line-height:1.3}
.kpi .value small{font-size:.95rem;font-weight:400;color:var(--muted)}
.bar{block-size:.5rem;background:var(--track);border-radius:1rem;overflow:hidden;margin-block-start:.5rem}
.bar span{display:block;block-size:100%;background:var(--done);border-radius:1rem}
.states{display:flex;flex-wrap:wrap;gap:.5rem;margin-block-start:1rem}
.badge{display:inline-block;font-size:.8rem;font-weight:700;padding:.1rem .6rem;border-radius:1rem;white-space:nowrap}
.s-done{color:var(--done);background:var(--done-bg)}.s-progress{color:var(--progress);background:var(--progress-bg)}
.s-blocked{color:var(--blocked);background:var(--blocked-bg)}.s-ready{color:var(--ready);background:var(--ready-bg)}
.s-waiting{color:var(--waiting);background:var(--waiting-bg)}
.cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(18rem,100%),1fr));gap:0 1.5rem}
.cards{list-style:none;display:grid;gap:.6rem}
.card{min-inline-size:0;background:var(--surface);border:1px solid var(--border);border-radius:.75rem;padding:.8rem 1rem}
.card-head{display:flex;justify-content:space-between;gap:1rem;font-size:.875rem}
.card-title{font-weight:700}
.id{font-variant-numeric:tabular-nums;color:var(--muted);font-weight:700}
.group{background:var(--surface);border:1px solid var(--border);border-radius:.75rem;padding:1rem 1.1rem;margin-block-end:1rem}
.group-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:.5rem}
.table-wrap{position:relative;overflow-x:auto;margin-block-start:.75rem}
.panel{background:var(--surface);border:1px solid var(--border);border-radius:.75rem;padding:.25rem 1.1rem 1rem}
table{inline-size:100%;border-collapse:collapse;font-size:.92rem}
th,td{text-align:start;padding:.5rem .6rem;border-block-end:1px solid var(--border);vertical-align:top}
thead th{color:var(--muted);font-weight:700;font-size:.82rem;white-space:nowrap}
tbody th{font-weight:400;min-inline-size:14rem}
td{white-space:nowrap;font-variant-numeric:tabular-nums}
tfoot th,tfoot td{font-weight:700;border-block-end:0}
footer{margin-block-start:3rem;color:var(--muted);font-size:.875rem}
</style>
</head>
<body>
<main>
<header>
  <h1>حالة المشروع: ${esc(m.title)}</h1>
  <p class="muted">آخر تحديث: ${esc(builtAt)} · ${esc(source)}${m.repo ? ` · <a href="https://github.com/${esc(m.repo)}" target="_blank" rel="noopener noreferrer">${esc(m.repo)}${NEW_TAB}</a>` : ""}</p>
</header>

<section aria-labelledby="summary">
  <h2 id="summary" class="sr-only">الملخص</h2>
  <div class="kpis">
    <div class="kpi">
      <p class="label">الساعات المقدّرة المنجزة</p>
      <p class="value">${num(m.estimateDone)} <small>من ${num(m.estimateTotal)} (${m.percent}%)</small></p>
      <div class="bar" role="img" aria-label="أُنجز ${m.percent}% من الساعات المقدّرة"><span style="inline-size:${m.percent}%"></span></div>
    </div>
    <div class="kpi"><p class="label">المهام المنتهية</p><p class="value">${m.count.done} <small>من ${m.total}</small></p></div>
    <div class="kpi"><p class="label">جاهزة للبدء الآن</p><p class="value">${m.count.ready}</p></div>
    <div class="kpi"><p class="label">معامل التصحيح (الفعلي ÷ التقدير)</p><p class="value">${m.factor === null ? "—" : m.factor.toFixed(2)}</p></div>
  </div>
  <p class="states">${Object.keys(STATES)
    .map((s) => `${badge(s)}<span class="small">${m.count[s]}</span>`)
    .join(" ")}</p>
</section>

<div class="cols">
  <section aria-labelledby="ready"><h2 id="ready">جاهزة للبدء</h2>${taskList(m.items.filter((i) => i.state === "ready"))}</section>
  <section aria-labelledby="active"><h2 id="active">جارية ومتوقفة</h2>${taskList(active, (i) => `${badge(i.state)}${blockedExtra(i)}`)}</section>
  <section aria-labelledby="waiting"><h2 id="waiting">تنتظر غيرها</h2>${taskList(m.items.filter((i) => i.state === "waiting"), waitingExtra)}</section>
</div>

<section aria-labelledby="all">
  <h2 id="all">كل المهام</h2>
  ${m.groups.map(groupTable).join("\n")}
</section>

<section aria-labelledby="estimate">
  <h2 id="estimate">التقدير مقابل الفعلي</h2>
  ${estimateTable(m)}
</section>

<footer>بُنيت بأمر <code>npm run status</code> من <code>docs/tasks.md</code>.</footer>
</main>
</body>
</html>
`;
}
