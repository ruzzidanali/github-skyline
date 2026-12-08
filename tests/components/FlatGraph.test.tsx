import { expect, test } from "vitest";
import { render } from "@testing-library/react";
import { FlatGraph } from "@/components/ui/FlatGraph";
import { makeYear } from "../helpers";

test("renders 7 weekday rows and the total", () => {
  const year = makeYear(2025, (i) => i % 4);
  const { container, getByText } = render(<FlatGraph year={year} />);
  expect(container.querySelectorAll("[data-row]")).toHaveLength(7);
  expect(container.querySelectorAll("[data-cell]")).toHaveLength(year.days.length);
  expect(getByText(`${year.total.toLocaleString()} contributions in 2025`)).toBeTruthy();
});
