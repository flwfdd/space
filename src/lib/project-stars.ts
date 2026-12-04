import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Project } from "@/data/projects";

const CACHE_FILE = path.join(process.cwd(), "node_modules/.cache/project-stars.json");
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

interface GitHubTarget {
  slug: string;
  key: string;
  kind: "repo" | "owner";
}

interface StarCache {
  fetchedAt: number;
  stars: Record<string, number>;
}

export function getGitHubTargets(project: Project): GitHubTarget[] {
  const urls = project.github ? (Array.isArray(project.github) ? project.github : [project.github]) : [];
  const targets: GitHubTarget[] = [];
  for (const url of urls.length > 0 ? urls : [project.href]) {
    const match = /^https:\/\/github\.com\/([^/?#]+)(?:\/([^/?#]+))?\/?$/.exec(url);
    if (!match) continue;
    const slug = match[2] ? `${match[1]}/${match[2]}` : match[1];
    targets.push({ slug, key: slug.toLowerCase(), kind: match[2] ? "repo" : "owner" });
  }
  return targets;
}

async function readStarCache(): Promise<StarCache | undefined> {
  try {
    const parsed: unknown = JSON.parse(await readFile(CACHE_FILE, "utf8"));
    if (typeof parsed !== "object" || parsed === null || !("fetchedAt" in parsed) || !("stars" in parsed)) return undefined;
    const { fetchedAt, stars } = parsed as { fetchedAt: unknown; stars: unknown };
    if (typeof fetchedAt !== "number" || typeof stars !== "object" || stars === null || Array.isArray(stars)) return undefined;
    const entries = Object.entries(stars).filter((entry): entry is [string, number] => typeof entry[1] === "number");
    return { fetchedAt, stars: Object.fromEntries(entries) };
  } catch {
    return undefined;
  }
}

async function writeStarCache(cache: StarCache): Promise<void> {
  try {
    await mkdir(path.dirname(CACHE_FILE), { recursive: true });
    await writeFile(CACHE_FILE, JSON.stringify(cache), "utf8");
  } catch {
    // Read-only build environments simply skip caching.
  }
}

function readStarCount(data: unknown): number | undefined {
  if (typeof data !== "object" || data === null || !("stargazers_count" in data)) return undefined;
  return typeof data.stargazers_count === "number" ? data.stargazers_count : undefined;
}

async function fetchJson(url: string, headers: Record<string, string>): Promise<unknown> {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(4000) });
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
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
    for (const target of getGitHubTargets(project)) {
      targets.set(target.key, target);
    }
  }
  if (targets.size === 0) return new Map();

  const cache = await readStarCache();
  const cachedStars = cache?.stars ?? {};
  const cacheFresh = cache !== undefined && Date.now() - cache.fetchedAt < CACHE_TTL_MS;
  const pending = [...targets.values()].filter((target) => !cacheFresh || cachedStars[target.key] === undefined);
  const nextStars = { ...cachedStars };

  if (pending.length > 0) {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "flwfdd-space",
    };
    if (process.env.GITHUB_TOKEN) {
      headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    }

    const failures: string[] = [];
    await Promise.all(
      pending.map(async (target) => {
        try {
          const count = await fetchTargetStars(target, headers);
          if (count !== undefined) nextStars[target.key] = count;
          else failures.push(`${target.slug} (404)`);
        } catch (error) {
          const reason = error instanceof Error ? error.message : "network error";
          failures.push(`${target.slug} (${reason})`);
        }
      }),
    );

    if (failures.length > 0) {
      console.warn(`[projects] GitHub Star 获取失败，已回退缓存或省略：${failures.join(", ")}`);
    }
    await writeStarCache({ fetchedAt: Date.now(), stars: nextStars });
  }

  return new Map(
    [...targets.keys()]
      .filter((key) => typeof nextStars[key] === "number")
      .map((key) => [key, nextStars[key]]),
  );
}

export function formatStarCount(count: number): string {
  return count >= 1000 ? `${(count / 1000).toFixed(1)}k` : String(count);
}
