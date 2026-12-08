import { expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ViewToggle } from "@/components/ui/ViewToggle";

test("switches between Board and Explore", () => {
  const onChange = vi.fn();
  render(<ViewToggle value="board" onChange={onChange} />);
  const board = screen.getByRole("button", { name: /board/i });
  const explore = screen.getByRole("button", { name: /explore/i });
  expect(board.getAttribute("aria-pressed")).toBe("true");
  expect(explore.getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(explore);
  expect(onChange).toHaveBeenCalledWith("explore");
});
