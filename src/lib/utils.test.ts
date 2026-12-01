import { describe, expect, it } from "vitest";

import { formatOfferPay } from "./utils";

const norm = (s: string) => s.replace(/\s/g, " ");

describe("formatOfferPay", () => {
  it("formats CFA currencies as FCFA", () => {
    expect(norm(formatOfferPay(15000, "XAF"))).toBe("15 000 FCFA");
    expect(norm(formatOfferPay(15000, "XOF"))).toBe("15 000 FCFA");
  });
  it("treats a missing currency as XAF", () => {
    expect(norm(formatOfferPay(15000, undefined))).toBe("15 000 FCFA");
  });
  it("uses the narrow symbol for other currencies", () => {
    expect(norm(formatOfferPay(50, "USD"))).toBe("50 $");
    expect(norm(formatOfferPay(12.5, "USD"))).toBe("12,50 $");
  });
});
