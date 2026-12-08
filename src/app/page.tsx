import { GITHUB_LOGIN, TIMEZONE } from "@/config";
import { fetchProfile, fetchYear } from "@/lib/github/client";
import { isSkylineError } from "@/lib/github/errors";
import { todayIn } from "@/lib/skyline/dates";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { Skyline } from "@/components/Skyline";

export const revalidate = 3600;

export default async function Page() {
  const today = todayIn(TIMEZONE);
  const currentYear = Number(today.slice(0, 4));

  try {
    const [year, profile] = await Promise.all([fetchYear(GITHUB_LOGIN, currentYear, today), fetchProfile(GITHUB_LOGIN)]);
    return <Skyline initial={year} profile={profile} today={today} />;
  } catch (e) {
    return (
      <main className="grid min-h-svh place-items-center px-6">
        <ErrorPanel code={isSkylineError(e) ? e.code : "UPSTREAM"} />
      </main>
    );
  }
}
