#!/usr/bin/env node
// Builds the project status page from docs/tasks.md and the issues on GitHub.
//
//   npm run status                    builds scripts/status/out/index.html
//   npm run status -- --offline       from docs/tasks.md alone, without GitHub
//   npm run status -- <file> --out <path> --repo <owner>/<name>

import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { api } from "../issues/github.mjs";
import { parse } from "../issues/parse.mjs";
import { buildModel } from "./model.mjs";
import { encrypt, lockedPage, MIN_LENGTH } from "./protect.mjs";
import { render } from "./render.mjs";

const args = process.argv.slice(2);
const offline = args.includes("--offline");
const outFlag = args.indexOf("--out");
const repoFlag = args.indexOf("--repo");
const out = outFlag !== -1 ? args[outFlag + 1] : "scripts/status/out/index.html";
const file = args.find((a, i) => !a.startsWith("--") && !["--out", "--repo"].includes(args[i - 1])) ?? "docs/tasks.md";

function fail(message) {
  console.error(message);
  process.exit(1);
}

let text;
try {
  text = readFileSync(file, "utf8");
} catch {
  fail(`لا يوجد ملف ${file}. انسخ docs/templates/tasks.md إليه أولًا.`);
}

const parsed = parse(text);
if (parsed.problems.length) {
  console.error(`في ${file} ${parsed.problems.length} مشكلة، أصلحها ثم أعد البناء:`);
  for (const p of parsed.problems) console.error(`  السطر ${p.line}: ${p.message}`);
  process.exit(1);
}
const heading = text.match(/^# (?:مهام المشروع:\s*)?(.+)$/m);
const title = heading ? heading[1].trim() : path.basename(file);

// The repository from the git remote, so issue links work even offline.
function repoFromGit() {
  try {
    const url = execFileSync("git", ["remote", "get-url", "origin"], { encoding: "utf8" }).trim();
    return url.match(/github\.com[:/](.+?\/.+?)(?:\.git)?$/)?.[1] ?? null;
  } catch {
    return null;
  }
}

const repo = repoFlag !== -1 ? args[repoFlag + 1] : repoFromGit();
const issues = new Map();
const relative = path.relative(process.cwd(), path.resolve(file));
const shown = relative && !relative.startsWith("..") ? relative : path.resolve(file);
let source = `من ${shown}`;
if (!offline && repo && parsed.tasks.some((t) => t.issue)) {
  try {
    for (let page = 1; ; page++) {
      const batch = api("GET", `repos/${repo}/issues?state=all&per_page=100&page=${page}`);
      for (const i of batch) if (!i.pull_request) issues.set(i.number, { state: i.state, url: i.html_url, closedAt: i.closed_at });
      if (batch.length < 100) break;
    }
    source = `من ${shown} وحالة الـissues على GitHub`;
  } catch (error) {
    console.warn(`تعذّر الوصول إلى GitHub، فبُنيت الصفحة من ${file} وحده: ${error.message.split("\n")[0]}`);
    source = `من ${shown} وحده (بلا GitHub)`;
  }
} else if (offline) {
  source = `من ${shown} وحده (بلا GitHub)`;
}

const model = buildModel({ title, groups: parsed.groups, tasks: parsed.tasks }, issues, repo);
// With the time zone: on GitHub Actions the clock is UTC.
const builtAt = new Date().toLocaleString("ar-SA-u-nu-latn", {
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});
let html = render(model, { builtAt, source });

// STATUS_PASSWORD set: the page is encrypted and opens only with that password.
const password = process.env.STATUS_PASSWORD;
if (password) {
  if ([...password].length < MIN_LENGTH) {
    fail(`STATUS_PASSWORD قصير: ${MIN_LENGTH} حرفًا على الأقل، لأن الصفحة المشفرة منشورة لكل أحد.`);
  }
  html = lockedPage(await encrypt(html, password));
}

mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, html);

console.log(`بُنيت صفحة الحالة${password ? "، محمية برمز" : ""}: ${out}`);
console.log(
  `  المنجز ${model.estimateDone} من ${model.estimateTotal} ساعة (${model.percent}%) · منتهية ${model.count.done} · جارية ${model.count.progress} · متوقفة ${model.count.blocked} · جاهزة ${model.count.ready} · تنتظر ${model.count.waiting}`,
);
console.log(`  افتحها في المتصفح: file://${path.resolve(out)}`);
