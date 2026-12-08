"use client";

type Props = { onPoster: () => void; onStl: () => void; busy: "poster" | "stl" | null };

export function ExportMenu({ onPoster, onStl, busy }: Props) {
  const btn = "rounded-full px-3 py-1.5 transition-opacity disabled:cursor-wait disabled:opacity-50 hover:bg-current/10";
  return (
    <div role="group" aria-label="Export" className="flex rounded-full border border-current/15 p-1 text-xs backdrop-blur">
      <button type="button" className={btn} onClick={onPoster} disabled={busy !== null}>
        {busy === "poster" ? "Rendering…" : "↓ Poster"}
      </button>
      <button type="button" className={btn} onClick={onStl} disabled={busy !== null}>
        {busy === "stl" ? "Building…" : "↓ 3D print (STL)"}
      </button>
    </div>
  );
}
