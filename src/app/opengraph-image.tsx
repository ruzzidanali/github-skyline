import { GITHUB_LOGIN, TIMEZONE } from "@/config";
import { fetchYear } from "@/lib/github/client";
import { todayIn } from "@/lib/skyline/dates";
import { OG_SIZE, renderOgImage } from "@/lib/og/renderOg";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "GitHub Skyline: a year of ruzzidanali's contributions built as an architect's model";
export const revalidate = 3600;

export default function Image() {
  return renderOgImage({ fetchYear, today: () => todayIn(TIMEZONE), login: GITHUB_LOGIN });
}
