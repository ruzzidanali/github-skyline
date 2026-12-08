export type Day = {
  date: string; // "YYYY-MM-DD"
  count: number;
  weekday: number; // 0 = Sunday
  week: number; // 0-based column within the year
};

export type YearData = {
  year: number;
  total: number;
  days: Day[];
  weeks: number;
  years: number[]; // every year the account has contributions for, ascending
};

export type Stats = {
  total: number;
  activeDays: number;
  longestStreak: number;
  currentStreak: number | null;
  bestDay: Day | null;
  busiestWeekday: string | null;
};

export type LanguageShare = { name: string; color: string; share: number };

export type Profile = { login: string; name: string | null; avatarUrl: string; languages: LanguageShare[] };
