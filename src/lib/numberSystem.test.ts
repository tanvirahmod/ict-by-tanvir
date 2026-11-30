import { describe, expect, it } from "vitest";
import { convertAll } from "./numberSystem";

describe("number system conversion", () => {
  it("converts integers and exact fractions between all supported bases", () => {
    expect(convertAll(10, "255")).toMatchObject({
      dec: "255",
      hex: "FF",
      oct: "377",
      bin: "11111111",
      valid: true,
    });
    expect(convertAll(10, "25.625")).toMatchObject({
      dec: "25.625",
      hex: "19.A",
      oct: "31.5",
      bin: "11001.101",
      valid: true,
    });
  });

  it("truncates non-terminating fractions after sixteen digits", () => {
    expect(convertAll(10, "0.1").bin).toBe("0.0001100110011001");
  });

  it("accepts signs, lowercase digits, whitespace, and fractions without an integer part", () => {
    expect(convertAll(16, "-ff").dec).toBe("-255");
    expect(convertAll(16, "+2A").dec).toBe("42");
    expect(convertAll(2, "1 0 1").dec).toBe("5");
    expect(convertAll(10, ".5").dec).toBe("0.5");
    expect(convertAll(10, "1.").dec).toBe("1");
    expect(convertAll(10, "-0").dec).toBe("0");
  });

  it("rejects malformed numbers and digits outside the selected base", () => {
    expect(convertAll(8, "9").valid).toBe(false);
    expect(convertAll(2, "2").valid).toBe(false);
    expect(convertAll(10, "1.2.3").valid).toBe(false);
    expect(convertAll(10, "abc").valid).toBe(false);
    expect(convertAll(10, "-").valid).toBe(false);
    expect(convertAll(10, "").valid).toBe(false);
  });

  it("preserves precision for long binary values", () => {
    const binary = "1".repeat(60);
    const result = convertAll(2, binary);
    expect(result.valid).toBe(true);
    expect(BigInt(result.dec)).toBe((1n << 60n) - 1n);
    expect(result.bin).toBe(binary);
  });
});
