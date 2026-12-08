import { expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { YearTimeline } from "@/components/ui/YearTimeline";
import { Tooltip } from "@/components/ui/Tooltip";

test("marks the current year, reports clicks, disables while loading", () => {
  const onChange = vi.fn();
  const { rerender } = render(<YearTimeline years={[2024, 2025, 2026]} value={2026} loading={false} onChange={onChange} />);
  expect(screen.getByRole("button", { name: "2026" }).getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "2024" }));
  expect(onChange).toHaveBeenCalledWith(2024);
  rerender(<YearTimeline years={[2024, 2025, 2026]} value={2026} loading onChange={onChange} />);
  expect((screen.getByRole("button", { name: "2025" }) as HTMLButtonElement).disabled).toBe(true);
});

test("tooltip pluralises", () => {
  const { rerender } = render(<Tooltip day={{ date: "2026-10-14", count: 1, weekday: 3, week: 41 }} x={0} y={0} />);
  expect(screen.getByText("Wed 14 Oct · 1 contribution")).toBeTruthy();
  rerender(<Tooltip day={{ date: "2026-10-14", count: 2, weekday: 3, week: 41 }} x={0} y={0} />);
  expect(screen.getByText("Wed 14 Oct · 2 contributions")).toBeTruthy();
});
