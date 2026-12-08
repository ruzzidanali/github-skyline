import { expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ErrorPanel } from "@/components/ui/ErrorPanel";

test("shows the copy and calls onRetry", () => {
  const onRetry = vi.fn();
  render(<ErrorPanel code="RATE_LIMITED" onRetry={onRetry} />);
  expect(screen.getByText("Too many visitors. Try again in a minute.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /try again/i }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});
