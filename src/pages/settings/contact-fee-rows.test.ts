import { describe, expect, it } from "vitest";

import { toRows, toValue } from "./contact-fee-rows";

describe("contact fee rows", () => {
  it("reads the stored table, in its order", () => {
    expect(
      toRows(
        JSON.stringify({
          CD: { employer: 900, worker: 200, recommendation: 1500 },
          CG: { employer: 500, worker: 100, recommendation: 1000 },
        }),
      ),
    ).toEqual([
      { code: "CD", employer: "900", worker: "200", recommendation: "1500" },
      { code: "CG", employer: "500", worker: "100", recommendation: "1000" },
    ]);
  });

  it("reads nothing from a value that is not JSON", () => {
    expect(toRows("{oops")).toEqual([]);
  });

  it("writes the table back, without rows that have no country", () => {
    expect(
      toValue([
        { code: "CD", employer: "900", worker: "200", recommendation: "1500" },
        { code: "", employer: "1", worker: "1", recommendation: "1" },
      ]),
    ).toBe(JSON.stringify({ CD: { employer: 900, worker: 200, recommendation: 1500 } }));
  });

  it("sends an empty amount as null, for the backend to refuse in words", () => {
    expect(
      JSON.parse(toValue([{ code: "CD", employer: "900", worker: "", recommendation: "0" }])),
    ).toEqual({ CD: { employer: 900, worker: null, recommendation: 0 } });
  });
});
