// Turns docs/tasks.md (and, when available, each issue's state on GitHub) into
// the numbers the status page shows. No rendering here, so it can be tested.

export const STATES = {
  done: "منتهية",
  progress: "جارية",
  blocked: "متوقفة",
  ready: "جاهزة للبدء",
  waiting: "تنتظر غيرها",
};
export const STATE_ORDER = ["done", "progress", "blocked", "ready", "waiting"];

const hours = (value) => {
  const m = String(value ?? "").match(/^(\d+(?:\.\d+)?)h$/);
  return m ? Number(m[1]) : null;
};

// issues: Map of issue number -> { state: "open" | "closed", url, closedAt }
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
    const closedAt = issues.get(t.issue)?.closedAt;
    return {
      id: t.id,
      title: t.title,
      group: t.group?.title ?? "",
      who: t.who,
      state,
      estimate: hours(t.estimate),
      issue: t.issue,
      url: issueUrl(t.issue),
      closedAt: state === "done" && closedAt ? closedAt : null,
      waitingOn,
      // Open tasks that wait directly on this one: finishing it moves them forward.
      // A finished task has nothing left to unblock.
      unblocks: state === "done" ? [] : tasks.filter((o) => o.depends.includes(t.id) && !isDone(o)).map((o) => o.id),
      blocked: t.blocked ?? null,
    };
  });

  const sum = (list) => list.reduce((s, i) => s + (i.estimate ?? 0), 0);
  const byState = (list) => Object.fromEntries(STATE_ORDER.map((s) => [s, sum(list.filter((i) => i.state === s))]));
  const done = items.filter((i) => i.state === "done");
  const estimateTotal = sum(items);
  const estimateDone = sum(done);

  // Where to start: ready tasks first, the ones that free the most work on top.
  // With none ready, the open tasks others are waiting for.
  const rank = (a, b) => b.unblocks.length - a.unblocks.length || a.id.localeCompare(b.id, "en", { numeric: true });
  const ready = items.filter((i) => i.state === "ready").sort(rank);
  const holding = items
    .filter((i) => (i.state === "progress" || i.state === "blocked") && i.unblocks.length)
    .sort(rank);

  // Hours done over time, from the dates GitHub closed each issue.
  let total = 0;
  const timeline = done
    .filter((i) => i.closedAt)
    .sort((a, b) => a.closedAt.localeCompare(b.closedAt))
    .map((i) => ({ at: i.closedAt, id: i.id, title: i.title, hours: (total += i.estimate ?? 0) }));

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
        estimate: sum(own),
        estimateDone: sum(own.filter((i) => i.state === "done")),
        hours: byState(own),
      };
    }),
    count: Object.fromEntries(STATE_ORDER.map((s) => [s, items.filter((i) => i.state === s).length])),
    total: items.length,
    estimateTotal,
    estimateDone,
    hoursRemaining: estimateTotal - estimateDone,
    percent: estimateTotal ? Math.round((estimateDone / estimateTotal) * 100) : 0,
    next: ready.length ? { kind: "ready", items: ready } : { kind: "holding", items: holding },
    timeline,
    // Done tasks with no close date (marked [x] without an issue) are not on the timeline.
    untimed: done.length - timeline.length,
  };
}
