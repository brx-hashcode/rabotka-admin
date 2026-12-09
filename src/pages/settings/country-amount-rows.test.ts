import { describe, expect, it } from "vitest";
import { toRows, toValue } from "./country-amount-rows";

describe("toRows", () => {
  it("reads the stored table in order", () => {
    expect(toRows('{"CG":1000,"CD":1500}')).toEqual([
      { code: "CG", amount: "1000" },
      { code: "CD", amount: "1500" },
    ]);
  });

  it("gives no rows for an empty or invalid value", () => {
    expect(toRows("")).toEqual([]);
    expect(toRows("{}")).toEqual([]);
    expect(toRows("not json")).toEqual([]);
  });
});

describe("toValue", () => {
  it("writes the rows back as the stored table", () => {
    expect(
      toValue([
        { code: "CG", amount: "1000" },
        { code: "CD", amount: "0" },
      ]),
    ).toBe('{"CG":1000,"CD":0}');
  });

  it("leaves out a row without a country", () => {
    expect(toValue([{ code: "", amount: "500" }])).toBe("{}");
  });

  it("sends an empty amount as null so the backend refuses it", () => {
    expect(toValue([{ code: "CG", amount: " " }])).toBe('{"CG":null}');
  });

  it("round-trips", () => {
    const value = '{"CG":1000,"CD":1500}';
    expect(toValue(toRows(value))).toBe(value);
  });
});
