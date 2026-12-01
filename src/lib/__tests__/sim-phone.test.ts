import { describe, expect, it } from "vitest";

import { formatSimPhone, normalizeSimPhone } from "../sim-phone";

describe("normalizeSimPhone", () => {
  it("keeps an E.164 number, whatever the spacing", () => {
    expect(normalizeSimPhone("+242069917686")).toBe("+242069917686");
    expect(normalizeSimPhone(" +242 06 991 76 86 ")).toBe("+242069917686");
    expect(normalizeSimPhone("+33 6 12 34 56 78")).toBe("+33612345678");
  });

  it("prefixes local digits with +242, leading 0 included", () => {
    expect(normalizeSimPhone("069917686")).toBe("+242069917686");
    expect(normalizeSimPhone("06 991 76 86")).toBe("+242069917686");
    expect(normalizeSimPhone("05-123-4567")).toBe("+242051234567");
  });

  it("reads a country code written without the plus", () => {
    expect(normalizeSimPhone("242069917686")).toBe("+242069917686");
    expect(normalizeSimPhone("00242069917686")).toBe("+242069917686");
    expect(normalizeSimPhone("0033612345678")).toBe("+33612345678");
  });

  it("rejects what cannot be a number", () => {
    expect(normalizeSimPhone("")).toBeNull();
    expect(normalizeSimPhone("   ")).toBeNull();
    expect(normalizeSimPhone("abc")).toBeNull();
    expect(normalizeSimPhone("06 99 abc")).toBeNull();
    expect(normalizeSimPhone("+12")).toBeNull();
    expect(normalizeSimPhone("+1234567890123456")).toBeNull();
    expect(normalizeSimPhone("+0612345678")).toBeNull();
  });
});

describe("formatSimPhone", () => {
  it("groups a Congolese number", () => {
    expect(formatSimPhone("+242069917686")).toBe("+242 06 991 7686");
  });

  it("leaves other numbers untouched", () => {
    expect(formatSimPhone("+33612345678")).toBe("+33612345678");
  });
});
