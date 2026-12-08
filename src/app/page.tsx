import { GITHUB_LOGIN, TIMEZONE } from "@/config";
import { fetchProfile, fetchYear } from "@/lib/github/client";
import { isSkylineError } from "@/lib/github/errors";
import { todayIn } from "@/lib/skyline/dates";
import { ErrorPanel } from "@/components/ui/ErrorPanel";

export const revalidate = 3600;

export default async function Page() {
  const today = todayIn(TIMEZONE);
  const currentYear = Number(today.slice(0, 4));

  try {
    const [year] = await Promise.all([fetchYear(GITHUB_LOGIN, currentYear, today), fetchProfile(GITHUB_LOGIN)]);
    // Task 5 replaces this summary with the 3D <Skyline />.
    return (
      <main className="grid min-h-svh place-items-center">
        <h1 className="font-serif text-5xl font-light">{year.total.toLocaleString()} contributions in {year.year}</h1>
      </main>
    );
  } catch (e) {
    return (
      <main className="grid min-h-svh place-items-center px-6">
        <ErrorPanel code={isSkylineError(e) ? e.code : "UPSTREAM"} />
      </main>
    );
  }
}
