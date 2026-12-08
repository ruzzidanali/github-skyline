import { expect, test } from "vitest";
import { errorCopy } from "@/lib/skyline/errorCopy";

test("copy per error code", () => {
  expect(errorCopy("NO_TOKEN")).toBe("The city is closed for maintenance.");
  expect(errorCopy("BAD_TOKEN")).toBe("The city is closed for maintenance.");
  expect(errorCopy("RATE_LIMITED")).toBe("Too many visitors. Try again in a minute.");
  expect(errorCopy("UPSTREAM")).toBe("Couldn't reach GitHub right now.");
  expect(errorCopy("NOT_FOUND")).toBe("Couldn't reach GitHub right now.");
  expect(errorCopy("BAD_YEAR")).toBe("Couldn't reach GitHub right now.");
});
