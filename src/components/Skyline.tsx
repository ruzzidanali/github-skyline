"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import type { Day, Profile, YearData } from "@/lib/skyline/types";
import { FlatGraph } from "@/components/ui/FlatGraph";

const SkylineScene = dynamic(() => import("@/components/scene/SkylineScene"), { ssr: false });

type Props = { initial: YearData; profile: Profile; today: string };

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function Skyline({ initial, profile }: Props) {
  const [year] = useState(initial);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [, setHovered] = useState<Day | null>(null);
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

  return (
    <main className="relative h-svh w-full overflow-hidden bg-paper">
      {webgl && (
        <SkylineScene year={year} login={profile.login} reducedMotion={reducedMotion} onHover={setHovered} />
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
            <span ref={totalEl} className="tabular-nums text-ink">0</span> contributions
          </p>
        </div>
      </header>
    </main>
  );
}
