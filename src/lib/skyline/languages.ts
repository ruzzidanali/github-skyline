import type { LanguageShare } from "./types";

type Repo = { primaryLanguage: { name: string; color: string | null } | null };

/** Top 5 primary languages by repo count; share is of all repos that have a language. */
export function languageShares(repos: Repo[]): LanguageShare[] {
  const counts = new Map<string, { color: string; n: number }>();
  let withLanguage = 0;
  for (const r of repos) {
    const lang = r.primaryLanguage;
    if (!lang) continue;
    withLanguage++;
    const entry = counts.get(lang.name) ?? { color: lang.color ?? "#999999", n: 0 };
    entry.n++;
    counts.set(lang.name, entry);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([name, { color, n }]) => ({ name, color, share: n / withLanguage }));
}
