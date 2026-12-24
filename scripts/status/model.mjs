// Turns docs/tasks.md (and, when available, each issue's state on GitHub) into
// the numbers the status page shows. No rendering here, so it can be tested.

export const STATES = {
  done: "منتهية",
  progress: "جارية",
  blocked: "متوقفة",
  ready: "جاهزة للبدء",
  waiting: "تنتظر غيرها",
};

const hours = (value) => {
  const m = String(value ?? "").match(/^(\d+(?:\.\d+)?)h$/);
  return m ? Number(m[1]) : null;
};

// issues: Map of issue number -> { state: "open" | "closed", url }
export function buildModel({ title, groups, tasks }, issues = new Map(), repo = null) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const issueUrl = (n) => issues.get(n)?.url ?? (repo && n ? `https://github.com/${repo}/issues/${n}` : null);

  const isDone = (t) => t.mark === "x" || issues.get(t.issue)?.state === "closed";

  const items = tasks.map((t) => {
    const waitingOn = t.depends.filter((d) => byId.has(d) && !isDone(byId.get(d)));
    let state;
    if (isDone(t)) state = "done";
    else if (t.mark === "!") state = "blocked";
    else if (t.mark === "~") state = "progress";
    else if (waitingOn.length) state = "waiting";
    else state = "ready";
    return {
      id: t.id,
      title: t.title,
      group: t.group?.title ?? "",
      who: t.who,
      state,
      estimate: hours(t.estimate),
      actual: hours(t.fields?.actual),
      issue: t.issue,
      url: issueUrl(t.issue),
      waitingOn,
      blocked: t.blocked ?? null,
    };
  });

  const sum = (list, key) => list.reduce((s, i) => s + (i[key] ?? 0), 0);
  const done = items.filter((i) => i.state === "done");
  const estimateTotal = sum(items, "estimate");
  const estimateDone = sum(done, "estimate");

  // Correction factor (docs/estimate.md): agent tasks that are done and have an actual time.
  const measured = done.filter((i) => i.who === "agent" && i.actual !== null && i.estimate);
  const factor = measured.length ? sum(measured, "actual") / sum(measured, "estimate") : null;

  const count = Object.fromEntries(Object.keys(STATES).map((s) => [s, items.filter((i) => i.state === s).length]));

  return {
    title,
    repo,
    items,
    groups: groups.map((g) => {
      const own = items.filter((i) => i.group === g.title);
      return {
        title: g.title,
        issue: g.issue,
        url: issueUrl(g.issue),
        items: own,
        estimate: sum(own, "estimate"),
        estimateDone: sum(own.filter((i) => i.state === "done"), "estimate"),
      };
    }),
    count,
    total: items.length,
    estimateTotal,
    estimateDone,
    percent: estimateTotal ? Math.round((estimateDone / estimateTotal) * 100) : 0,
    measured,
    factor,
  };
}
