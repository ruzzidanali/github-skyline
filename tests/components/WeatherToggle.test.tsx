import { expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { WeatherToggle } from "@/components/ui/WeatherToggle";
import { ModeToggle } from "@/components/ui/ModeToggle";

test("chooses the weather", () => {
  const onChange = vi.fn();
  render(<WeatherToggle value="auto" onChange={onChange} />);
  expect(screen.getByRole("button", { name: /auto/i }).getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: /storm/i }));
  expect(onChange).toHaveBeenCalledWith("storm");
});

test("offers KL time as a lighting mode", () => {
  const onChange = vi.fn();
  render(<ModeToggle value="studio" onChange={onChange} />);
  fireEvent.click(screen.getByRole("button", { name: /kl time/i }));
  expect(onChange).toHaveBeenCalledWith("live");
});
