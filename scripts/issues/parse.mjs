// Reads docs/tasks.md (format: docs/templates/tasks.md) and lists every problem
// with its line number. Nothing is opened on GitHub while a problem remains.

const GROUP = /^## (\d+)\.\s+(.+?)(?:\s*·\s*issue:\s*#(\d+))?\s*$/;
const TASK = /^- \[([ x~!])\] (\d+\.\d+) (.+?)\s*$/;
const FIELDS = /^ {2}- (who:.*)$/;
const DETAIL = /^ {2}- (about|done|blocked):\s*(.*)$/;
const KEYS = new Set(["who", "owns", "depends_on", "estimate", "actual", "issue"]);
const NONE = new Set(["", "—", "-"]);

function list(value) {
  return (value ?? "")
    .split(",")
    .map((s) => s.trim().replace(/^`|`$/g, ""))
    .filter((s) => !NONE.has(s));
}

function overlaps(a, b) {
  return a === b || (a.endsWith("/") && b.startsWith(a)) || (b.endsWith("/") && a.startsWith(b));
}

export function parse(text) {
  const lines = text.split("\n");
  const groups = [];
  const tasks = [];
  const problems = [];
  const problem = (line, message) => problems.push({ line, message });

  lines.forEach((raw, i) => {
    const n = i + 1;
    const line = raw.replace(/\r$/, "");
    let m;
    if ((m = line.match(GROUP))) {
      groups.push({ number: m[1], title: m[2], issue: m[3] ? Number(m[3]) : null, line: n });
    } else if ((m = line.match(TASK))) {
      const group = groups.at(-1);
      if (!group) problem(n, `المهمة ${m[2]} خارج أي مجموعة (## )`);
      tasks.push({ mark: m[1], id: m[2], title: m[3], line: n, group, fields: null });
    } else if ((m = line.match(FIELDS)) && tasks.length) {
      const task = tasks.at(-1);
      task.fieldsLine = n;
      task.fields = {};
      for (const part of m[1].split("·")) {
        const [key, ...rest] = part.split(":");
        const k = key.trim();
        if (!KEYS.has(k)) problem(n, `حقل غير معروف: ${k}`);
        task.fields[k] = rest.join(":").trim();
      }
    } else if ((m = line.match(DETAIL)) && tasks.length) {
      tasks.at(-1)[m[1]] = m[2].trim();
    }
  });

  const ids = new Map();
  for (const t of tasks) {
    if (ids.has(t.id)) problem(t.line, `رقم المهمة ${t.id} مكرر (السطر ${ids.get(t.id).line})`);
    else ids.set(t.id, t);
  }

  for (const t of tasks) {
    const at = t.line;
    if (!t.fields) {
      problem(at, `المهمة ${t.id} بلا سطر الحقول (who: ...)`);
      t.owns = [];
      t.depends = [];
      continue;
    }
    const f = t.fields;
    t.who = f.who;
    t.owns = list(f.owns);
    t.depends = list(f.depends_on);
    t.estimate = f.estimate;
    const issue = (f.issue ?? "").match(/^#(\d+)$/);
    t.issue = issue ? Number(issue[1]) : null;

    if (!["agent", "human"].includes(f.who)) problem(t.fieldsLine, `المهمة ${t.id}: who يجب أن يكون agent أو human`);
    if (f.who === "agent" && !t.owns.length) problem(t.fieldsLine, `المهمة ${t.id}: مهمة agent بلا owns`);
    if (!/^\d+(\.\d+)?h$/.test(f.estimate ?? "")) problem(t.fieldsLine, `المهمة ${t.id}: estimate يُكتب بالساعات، مثل 3h`);
    if (f.issue && !NONE.has(f.issue) && !issue) problem(t.fieldsLine, `المهمة ${t.id}: issue يُكتب #رقم أو —`);
    for (const d of t.depends) {
      if (!ids.has(d)) problem(t.fieldsLine, `المهمة ${t.id} تعتمد على ${d}، ولا مهمة بهذا الرقم`);
      if (d === t.id) problem(t.fieldsLine, `المهمة ${t.id} تعتمد على نفسها`);
    }
    if (!t.about) problem(at, `المهمة ${t.id} بلا about`);
    if (!t.done) problem(at, `المهمة ${t.id} بلا done`);
    if (t.mark === "!" && !t.blocked) problem(at, `المهمة ${t.id} متوقفة [!] بلا سطر blocked`);
  }

  // A task "reaches" another when it depends on it, directly or through others.
  const reaches = (from, to, seen = new Set()) => {
    const t = ids.get(from);
    if (!t || seen.has(from)) return false;
    seen.add(from);
    return t.depends.includes(to) || t.depends.some((d) => reaches(d, to, seen));
  };

  for (const t of tasks) {
    if (reaches(t.id, t.id)) problem(t.fieldsLine ?? t.line, `المهمة ${t.id} في حلقة تبعيات`);
  }

  // Two open tasks owning the same file could change it at the same time. A
  // finished task [x] no longer changes anything, so it never conflicts.
  for (let i = 0; i < tasks.length; i++) {
    for (let j = i + 1; j < tasks.length; j++) {
      const [a, b] = [tasks[i], tasks[j]];
      if (a.mark === "x" || b.mark === "x") continue;
      const shared = a.owns.find((x) => b.owns.some((y) => overlaps(x, y)));
      if (shared && !reaches(a.id, b.id) && !reaches(b.id, a.id)) {
        problem(b.fieldsLine ?? b.line, `المهمتان ${a.id} و${b.id} تملكان ${shared} ولا تعتمد إحداهما على الأخرى`);
      }
    }
  }

  problems.sort((x, y) => x.line - y.line);
  return { lines, groups, tasks, problems };
}

// The issue text: about, then the done conditions as a list, then dev notes.
export function issueBody(task) {
  const conditions = task.done
    .split(/(?<=\.)\s+/)
    .map((s) => s.replace(/\.$/, "").trim())
    .filter(Boolean);
  const notes = [
    `- **المجموعة:** ${task.group?.title ?? "—"}`,
    `- **ينفذها:** ${task.who === "agent" ? "الوكيل" : "إنسان"}`,
    task.owns.length ? `- **الملفات:** ${task.owns.map((o) => `\`${o}\``).join("، ")}` : null,
    task.depends.length ? `- **تعتمد على:** ${task.depends.map((d) => `المهمة ${d}`).join("، ")}` : null,
    `- **التقدير:** ${task.estimate}`,
  ].filter(Boolean);
  return [
    task.about,
    "",
    "**تنتهي حين:**",
    ...conditions.map((c) => `- [ ] ${c}`),
    "",
    "---",
    ...notes,
  ].join("\n");
}

export function groupBody(group) {
  return `مجموعة المهام «${group.title}» من \`docs/tasks.md\`. مهامها تظهر هنا مهامًا فرعية، وتقدمها يظهر في شريط التقدم.`;
}

// Writes an issue number back into tasks.md: on a task's field line, or a group heading.
export function writeIssue(lines, lineNumber, number) {
  const i = lineNumber - 1;
  const line = lines[i];
  if (line.startsWith("## ")) {
    lines[i] = line.replace(/\s*·\s*issue:\s*#?\S*\s*$/, "") + ` · issue: #${number}`;
    return;
  }
  const prefix = line.match(/^\s*- /)[0];
  const parts = line.slice(prefix.length).trim().split(/\s*·\s*/);
  const at = parts.findIndex((p) => p.startsWith("issue:"));
  if (at === -1) parts.push(`issue: #${number}`);
  else parts[at] = `issue: #${number}`;
  lines[i] = prefix + parts.join(" · ");
}
