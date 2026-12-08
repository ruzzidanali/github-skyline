"use client";

import { getAudioContext } from "@/lib/sound/ambience";

/** Sound is off until clicked; the AudioContext is created inside the click only. */
export function SoundToggle({ on, onToggle }: { on: boolean; onToggle: (ctx: AudioContext) => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? "Sound on" : "Sound off"}
      onClick={() => onToggle(getAudioContext())}
      className="rounded-full border border-current/15 px-3 py-2 text-xs backdrop-blur transition-colors hover:bg-current/10"
    >
      {on ? "♪ Sound on" : "♪ Sound off"}
    </button>
  );
}
