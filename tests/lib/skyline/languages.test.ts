import { expect, test } from "vitest";
import { languageShares } from "@/lib/skyline/languages";

const repo = (name: string | null, color: string | null = "#111111") => ({ primaryLanguage: name ? { name, color } : null });

test("top 5 by repo count, shares of repos with a language, colour fallback", () => {
  const repos = [
    ...Array(4).fill(repo("TypeScript")),
    ...Array(3).fill(repo("Dart")),
    repo("C#"), repo("Python"), repo("Go"), repo("Rust", null),
    repo(null), repo(null),
  ];
  const s = languageShares(repos);
  expect(s.map((l) => l.name)).toEqual(["TypeScript", "Dart", "C#", "Go", "Python"]);
  expect(s[0].share).toBeCloseTo(4 / 11);
  expect(s.reduce((a, l) => a + l.share, 0)).toBeLessThanOrEqual(1);
  expect(languageShares([repo("Rust", null)])[0].color).toBe("#999999");
});

test("no languages → empty list", () => {
  expect(languageShares([repo(null)])).toEqual([]);
});
