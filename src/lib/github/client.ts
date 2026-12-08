import "server-only";
import type { Profile, YearData } from "@/lib/skyline/types";
import { languageShares } from "@/lib/skyline/languages";
import { SkylineError } from "./errors";
import { parseCalendar, type CalendarResponse } from "./parse";
import { CALENDAR_QUERY, PROFILE_QUERY } from "./query";

const ENDPOINT = "https://api.github.com/graphql";

type GraphQLBody<T> = { data?: T; errors?: { type?: string; message?: string }[] };

async function graphql<T>(query: string, variables: Record<string, unknown>): Promise<GraphQLBody<T>> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new SkylineError("NO_TOKEN", "GITHUB_TOKEN is not set");

  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables }),
      next: { revalidate: 3600 },
    } as RequestInit);
  } catch {
    throw new SkylineError("UPSTREAM", "Could not reach GitHub");
  }

  if (res.status === 401) throw new SkylineError("BAD_TOKEN");
  if (res.status === 403 || res.status === 429) throw new SkylineError("RATE_LIMITED");
  if (!res.ok) throw new SkylineError("UPSTREAM", `GitHub responded ${res.status}`);

  const body = (await res.json()) as GraphQLBody<T>;
  if (body.errors?.some((e) => e.type === "RATE_LIMITED")) throw new SkylineError("RATE_LIMITED");
  return body;
}

export async function fetchYear(login: string, year: number, today: string): Promise<YearData> {
  const body = await graphql<CalendarResponse["data"]>(CALENDAR_QUERY, {
    login,
    from: `${year}-01-01T00:00:00Z`,
    to: `${year}-12-31T23:59:59Z`,
  });
  if (!body.data?.user) throw new SkylineError("NOT_FOUND", `No GitHub user ${login}`);
  return parseCalendar({ data: body.data }, year, today);
}

type ProfileData = {
  user: {
    login: string;
    name: string | null;
    avatarUrl: string;
    repositories: { nodes: { primaryLanguage: { name: string; color: string | null } | null }[] };
  } | null;
};

export async function fetchProfile(login: string): Promise<Profile> {
  const body = await graphql<ProfileData>(PROFILE_QUERY, { login });
  const user = body.data?.user;
  if (!user) throw new SkylineError("NOT_FOUND", `No GitHub user ${login}`);
  return {
    login: user.login,
    name: user.name,
    avatarUrl: user.avatarUrl,
    languages: languageShares(user.repositories.nodes),
  };
}
