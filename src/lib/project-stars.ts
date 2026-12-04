import type { Project } from "@/data/projects";

interface GitHubTarget {
  slug: string;
  kind: "repo" | "owner";
}

export function getGitHubTarget(project: Project): GitHubTarget | undefined {
  const match = /^https:\/\/github\.com\/([^/?#]+)(?:\/([^/?#]+))?\/?$/.exec(project.github ?? project.href);
  if (!match) return undefined;
  return match[2] ? { slug: `${match[1]}/${match[2]}`, kind: "repo" } : { slug: match[1], kind: "owner" };
}

function readStarCount(data: unknown): number | undefined {
  if (typeof data !== "object" || data === null || !("stargazers_count" in data)) return undefined;
  return typeof data.stargazers_count === "number" ? data.stargazers_count : undefined;
}

async function fetchJson(url: string, headers: Record<string, string>): Promise<unknown> {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(4000) });
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`GitHub API ${response.status}`);
  return response.json();
}

async function fetchTargetStars(target: GitHubTarget, headers: Record<string, string>): Promise<number | undefined> {
  if (target.kind === "repo") {
    return readStarCount(await fetchJson(`https://api.github.com/repos/${target.slug}`, headers));
  }

  const data =
    (await fetchJson(`https://api.github.com/orgs/${target.slug}/repos?per_page=100&type=public`, headers)) ??
    (await fetchJson(`https://api.github.com/users/${target.slug}/repos?per_page=100&type=public`, headers));
  if (!Array.isArray(data)) return undefined;

  let total = 0;
  for (const repo of data) {
    if (typeof repo !== "object" || repo === null || !("fork" in repo) || repo.fork !== false) continue;
    total += readStarCount(repo) ?? 0;
  }
  return total;
}

export async function fetchGitHubStars(projects: Project[]): Promise<Map<string, number>> {
  const targets = new Map<string, GitHubTarget>();
  for (const project of projects) {
    const target = getGitHubTarget(project);
    if (target) targets.set(target.slug, target);
  }

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "flwfdd-space",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const entries = await Promise.all(
    [...targets.values()].map(async (target) => {
      try {
        const count = await fetchTargetStars(target, headers);
        return count === undefined ? undefined : ([target.slug, count] as const);
      } catch {
        return undefined;
      }
    }),
  );

  return new Map(entries.filter((entry) => entry !== undefined));
}

export function formatStarCount(count: number): string {
  return count >= 1000 ? `${(count / 1000).toFixed(1)}k` : String(count);
}
