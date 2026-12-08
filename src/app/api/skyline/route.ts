import { GITHUB_LOGIN, TIMEZONE } from "@/config";
import { createSkylineHandler } from "@/lib/api/skylineHandler";
import { fetchYear } from "@/lib/github/client";
import { todayIn } from "@/lib/skyline/dates";

export const GET = createSkylineHandler({ fetchYear, today: () => todayIn(TIMEZONE), login: GITHUB_LOGIN });
