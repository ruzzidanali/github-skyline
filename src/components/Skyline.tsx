"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { gsap } from "gsap";
import type { Day, Profile, YearData } from "@/lib/skyline/types";
import { FlatGraph } from "@/components/ui/FlatGraph";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { Tooltip } from "@/components/ui/Tooltip";
import { YearTimeline } from "@/components/ui/YearTimeline";
import type { ErrorCode } from "@/lib/skyline/errorCopy";
import { StatsPanel } from "@/components/ui/StatsPanel";
import { ModeToggle, type Mode } from "@/components/ui/ModeToggle";
import { ExploreHint, ViewToggle } from "@/components/ui/ViewToggle";
import type { View } from "@/lib/camera/explore";
import { WeatherToggle } from "@/components/ui/WeatherToggle";
import { isNight, klClockLabel, klHours, type Weather } from "@/lib/env/klTime";
import { computeStats } from "@/lib/skyline/stats";
import { ExportMenu } from "@/components/ui/ExportMenu";
import { download, posterFileName, renderPoster } from "@/lib/export/poster";
import { SoundToggle } from "@/components/ui/SoundToggle";
import { createAmbience, levelFor, type Ambience } from "@/lib/sound/ambience";
import { createSoundscape, type Soundscape } from "@/lib/sound/soundscape";
import { listener, mixFor, soundZones } from "@/lib/sound/zones";
import { env } from "@/lib/env/store";
import { scaleMax } from "@/lib/skyline/heights";

const SkylineScene = dynamic(() => import("@/components/scene/SkylineScene"), {
  ssr: false,
  // While three.js loads: the plinth silhouette
  loading: () => (
    <div className="absolute inset-0 grid place-items-center">
      <div className="h-3 w-[min(80vw,900px)] animate-pulse rounded-sm bg-plinth shadow-[0_18px_40px_-18px_rgba(0,0,0,0.25)]" />
    </div>
  ),
});

type Props = { initial: YearData; profile: Profile; today: string };

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function Skyline({ initial, profile, today }: Props) {
  const [year, setYear] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ code: ErrorCode; year: number } | null>(null);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const years = [...new Set([...initial.years, initial.year])].sort((a, b) => a - b);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [hovered, setHovered] = useState<Day | null>(null);
  const [mode, setMode] = useState<Mode>("studio");
  const [view, setView] = useState<View>("board");
  const [weather, setWeather] = useState<Weather>("auto");
  // The KL clock, refreshed every 30 s (it only matters in KL-time mode).
  const [hours, setHours] = useState(() => klHours(new Date()));
  useEffect(() => {
    const id = setInterval(() => setHours(klHours(new Date())), 30_000);
    return () => clearInterval(id);
  }, []);
  /** Lighting as it actually looks right now: KL time resolves to day or night. */
  const shown: "studio" | "night" = mode === "live" ? (isNight(hours) ? "night" : "studio") : mode;
  const stats = useMemo(() => computeStats(year, today), [year, today]);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [busy, setBusy] = useState<"poster" | "stl" | null>(null);

  // Ambient sound: follows the hovered day, or the year's average day when nothing is hovered
  const [soundOn, setSoundOn] = useState(false);
  const ambience = useRef<Ambience | null>(null);
  const max = useMemo(() => scaleMax(year.days), [year]);
  const restingLevel = useMemo(
    () => levelFor(year.days.length ? year.total / Math.max(1, stats.activeDays) : 0, max),
    [year, stats.activeDays, max],
  );
  const soundscape = useRef<Soundscape | null>(null);
  const toggleSound = (ctx: AudioContext) => {
    if (soundOn) {
      ambience.current?.stop();
      ambience.current = null;
      soundscape.current?.stop();
      soundscape.current = null;
      setSoundOn(false);
    } else {
      ambience.current = createAmbience(ctx);
      ambience.current.start(restingLevel);
      soundscape.current = createSoundscape(ctx);
      setSoundOn(true);
    }
  };
  // The city hum follows the hovered day; zooming in on a place brings in its own sound and
  // softens the hum. Rain and thunder follow the weather.
  const cityLevel = useRef(restingLevel);
  useEffect(() => {
    cityLevel.current = hovered ? levelFor(hovered.count, max) : restingLevel;
  }, [hovered, max, restingLevel]);
  useEffect(() => {
    if (!soundOn) return;
    const lite = window.matchMedia("(max-width: 767px)").matches;
    const zones = soundZones(lite ? "lite" : "full");
    let thunder = env.thunder;
    const id = setInterval(() => {
      const mix = mixFor(listener, zones);
      ambience.current?.setLevel(cityLevel.current * mix.city);
      soundscape.current?.setMix(mix, env.rain);
      if (env.thunder !== thunder) {
        thunder = env.thunder;
        soundscape.current?.thunder(0.6 + 0.4 * env.rain);
      }
    }, 150);
    return () => clearInterval(id);
  }, [soundOn]);
  useEffect(
    () => () => {
      ambience.current?.stop();
      soundscape.current?.stop();
    },
    [],
  );

  const exportPoster = async () => {
    if (!canvas.current) return;
    setBusy("poster");
    try {
      const blob = await renderPoster(canvas.current, { login: profile.login, year: year.year, total: year.total, mode: shown });
      download(blob, posterFileName(profile.login, year.year, "png"));
    } finally {
      setBusy(null);
    }
  };

  const exportStl = async () => {
    setBusy("stl");
    try {
      const { buildPrintable, toSTL } = await import("@/lib/export/stl"); // three exporters load on demand
      download(toSTL(buildPrintable(year)), posterFileName(profile.login, year.year, "stl"));
    } finally {
      setBusy(null);
    }
  };
  const totalEl = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    setWebgl(hasWebGL());
    setReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  // Count the total up
  useEffect(() => {
    const el = totalEl.current;
    if (!el) return;
    const counter = { v: 0 };
    const tween = gsap.to(counter, {
      v: year.total,
      duration: reducedMotion ? 0 : 2.2,
      ease: "power3.out",
      onUpdate: () => (el.textContent = Math.round(counter.v).toLocaleString()),
    });
    return () => {
      tween.kill();
    };
  }, [year.total, reducedMotion]);

  // Switch years: keep the current city on screen until the new data arrives.
  const changeYear = async (target: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/skyline?year=${target}`);
      const body = await res.json();
      if (!res.ok) throw body.error ?? "UPSTREAM";
      setYear(body as YearData);
    } catch (code) {
      setError({ code: (typeof code === "string" ? code : "UPSTREAM") as ErrorCode, year: target });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      className={`relative h-svh w-full overflow-hidden transition-colors duration-700 ${
        shown === "night" ? "bg-night text-paper" : "bg-paper text-ink"
      }`}
      onPointerMove={(e) => setPointer({ x: e.clientX, y: e.clientY })}
    >
      {webgl && (
        <SkylineScene year={year} login={profile.login} mode={mode} hours={hours} weather={weather} view={view} reducedMotion={reducedMotion} onHover={setHovered} onCanvas={(c) => (canvas.current = c)} />
      )}
      {webgl === false && (
        <div className="grid h-full place-items-center">
          <FlatGraph year={year} />
        </div>
      )}

      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-6 md:p-10">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted">GitHub Skyline</p>
          <h1 className="mt-2 text-lg font-medium">@{profile.login}</h1>
        </div>
        <div className="text-right">
          <p className="font-serif text-6xl font-light leading-none md:text-8xl">{year.year}</p>
          <p className="mt-2 font-mono text-sm text-muted">
            <span ref={totalEl} className="tabular-nums">{year.total.toLocaleString()}</span> contributions
          </p>
        </div>
      </header>

      <footer className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 p-6 md:p-10">
        {view === "explore" && <ExploreHint />}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <YearTimeline years={years} value={year.year} loading={loading} onChange={changeYear} />
          <ModeToggle value={mode} onChange={setMode} />
          {mode === "live" && <span className="font-mono text-xs opacity-70">KL {klClockLabel(hours)}</span>}
          <WeatherToggle value={weather} onChange={setWeather} />
          <ViewToggle value={view} onChange={setView} />
          {webgl && <ExportMenu onPoster={exportPoster} onStl={exportStl} busy={busy} />}
          <SoundToggle on={soundOn} onToggle={toggleSound} />
        </div>
      </footer>

      <aside className="absolute bottom-28 left-6 hidden md:block lg:left-10">
        <StatsPanel stats={stats} languages={profile.languages} year={year.year} />
      </aside>

      {error && (
        <div className="absolute inset-x-0 top-1/3 px-6">
          <ErrorPanel code={error.code} onRetry={() => changeYear(error.year)} />
        </div>
      )}

      <Tooltip day={hovered} x={pointer.x} y={pointer.y} />
    </main>
  );
}
