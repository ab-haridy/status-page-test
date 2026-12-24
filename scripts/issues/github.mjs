// Talks to GitHub through the GitHub CLI (gh), so no token is kept in the project.

import { execFileSync } from "node:child_process";

function gh(args, input) {
  try {
    return execFileSync("gh", args, {
      input,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    });
  } catch (error) {
    if (error.code === "ENOENT") {
      throw new Error("لم يُعثر على GitHub CLI. ثبّته من https://cli.github.com ثم شغّل gh auth login");
    }
    throw new Error((error.stderr || error.message).trim());
  }
}

export function api(method, path, body) {
  const args = ["api", "-X", method, "-H", "Accept: application/vnd.github+json", path];
  if (body) args.push("--input", "-");
  const out = gh(args, body ? JSON.stringify(body) : undefined);
  return out.trim() ? JSON.parse(out) : null;
}

export function currentRepo() {
  return gh(["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"]).trim();
}

export function connect(repo) {
  const ids = new Map();
  const id = (number) => {
    if (!ids.has(number)) ids.set(number, api("GET", `repos/${repo}/issues/${number}`).id);
    return ids.get(number);
  };
  const linkedIds = (number, kind) =>
    new Set(api("GET", `repos/${repo}/issues/${number}/${kind}?per_page=100`).map((i) => i.id));

  return {
    repo,
    // Issues by exact title, so an interrupted run does not open the same issue twice.
    byTitle() {
      const found = new Map();
      for (let page = 1; ; page++) {
        const batch = api("GET", `repos/${repo}/issues?state=all&per_page=100&page=${page}`);
        for (const issue of batch) if (!issue.pull_request) found.set(issue.title, issue.number);
        if (batch.length < 100) return found;
      }
    },
    create(title, body) {
      return api("POST", `repos/${repo}/issues`, { title, body }).number;
    },
    addSubIssue(parent, child) {
      if (linkedIds(parent, "sub_issues").has(id(child))) return false;
      api("POST", `repos/${repo}/issues/${parent}/sub_issues`, { sub_issue_id: id(child) });
      return true;
    },
    addBlockedBy(blocked, blocker) {
      if (linkedIds(blocked, "dependencies/blocked_by").has(id(blocker))) return false;
      api("POST", `repos/${repo}/issues/${blocked}/dependencies/blocked_by`, { issue_id: id(blocker) });
      return true;
    },
  };
}
