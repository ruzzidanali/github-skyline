import { afterEach, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SoundToggle } from "@/components/ui/SoundToggle";

afterEach(() => vi.unstubAllGlobals());

test("off by default, no AudioContext until clicked, created once", () => {
  const ctor = vi.fn(function (this: Record<string, unknown>) {
    this.state = "running";
    this.resume = vi.fn();
  });
  vi.stubGlobal("AudioContext", ctor);
  const onToggle = vi.fn();
  const { rerender } = render(<SoundToggle on={false} onToggle={onToggle} />);
  const button = screen.getByRole("button", { name: /sound/i });
  expect(button.getAttribute("aria-pressed")).toBe("false");
  expect(ctor).not.toHaveBeenCalled();
  fireEvent.click(button);
  expect(ctor).toHaveBeenCalledTimes(1);
  expect(onToggle).toHaveBeenCalledTimes(1);
  rerender(<SoundToggle on onToggle={onToggle} />);
  fireEvent.click(screen.getByRole("button", { name: /sound/i }));
  expect(ctor).toHaveBeenCalledTimes(1);
});
