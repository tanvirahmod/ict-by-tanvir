import { describe, expect, it } from "vitest";
import {
  calculateTwoComplement,
  formatInBase,
  invertBits,
  parseInteger,
} from "./twosComplement";

describe("two's complement arithmetic", () => {
  it("parses signed integers in each supported base", () => {
    expect(parseInteger("-1010", 2)).toBe(-10n);
    expect(parseInteger("+17", 8)).toBe(15n);
    expect(parseInteger("-42", 10)).toBe(-42n);
    expect(parseInteger("2f", 16)).toBe(47n);
  });

  it("rejects digits that are invalid for the selected base", () => {
    expect(() => parseInteger("102", 2)).toThrow('Digit "2" is not valid in base 2.');
    expect(() => parseInteger("1G", 16)).toThrow(
      "Enter a whole number using digits valid for the selected base.",
    );
  });

  it("adds mixed-base values with an 8-bit register", () => {
    const result = calculateTwoComplement({
      number1: "1010",
      base1: 2,
      operation: "+",
      number2: "6",
      base2: 10,
    });

    expect(result.width).toBe(8);
    expect(result.number1Bits).toBe("00001010");
    expect(result.addend2Bits).toBe("00000110");
    expect(result.resultBits).toBe("00010000");
    expect(result.exactResult).toBe(16n);
    expect(result.overflow).toBe(false);
    expect(result.carry).toBe(false);
  });

  it("uses two's complement for a negative input", () => {
    const result = calculateTwoComplement({
      number1: "-5",
      base1: 10,
      operation: "+",
      number2: "2",
      base2: 10,
    });

    expect(result.number1Bits).toBe("11111011");
    expect(result.resultBits).toBe("11111101");
    expect(result.registerValue).toBe(-3n);
  });

  it("discards carry-out while preserving an in-range zero result", () => {
    const result = calculateTwoComplement({
      number1: "-1",
      base1: 10,
      operation: "+",
      number2: "1",
      base2: 10,
    });

    expect(result.width).toBe(8);
    expect(result.resultBits).toBe("00000000");
    expect(result.carry).toBe(true);
    expect(result.overflow).toBe(false);
  });

  it("subtracts by adding the two's complement of the second number", () => {
    const result = calculateTwoComplement({
      number1: "12",
      base1: 10,
      operation: "-",
      number2: "17",
      base2: 8,
    });

    expect(result.number2).toBe(15n);
    expect(result.addend2Bits).toBe("11110001");
    expect(result.resultBits).toBe("11111101");
    expect(result.registerValue).toBe(-3n);
  });

  it("subtracts a negative second operand by adding its positive magnitude", () => {
    const result = calculateTwoComplement({
      number1: "12",
      base1: 10,
      operation: "-",
      number2: "-5",
      base2: 10,
    });

    expect(result.exactResult).toBe(17n);
    expect(result.addend2Bits).toBe("00000101");
    expect(result.resultBits).toBe("00010001");
    expect(result.overflow).toBe(false);
  });

  it("subtracts zero without changing the addend or producing overflow", () => {
    const result = calculateTwoComplement({
      number1: "-12",
      base1: 10,
      operation: "-",
      number2: "0",
      base2: 10,
    });

    expect(result.exactResult).toBe(-12n);
    expect(result.addend2Bits).toBe("00000000");
    expect(result.resultBits).toBe("11110100");
    expect(result.overflow).toBe(false);
  });

  it("automatically selects 16 bits when an input or result exceeds 8 bits", () => {
    const largeInput = calculateTwoComplement({
      number1: "128",
      base1: 10,
      operation: "+",
      number2: "0",
      base2: 10,
    });
    const largeResult = calculateTwoComplement({
      number1: "100",
      base1: 10,
      operation: "+",
      number2: "50",
      base2: 10,
    });

    expect(largeInput.width).toBe(16);
    expect(largeResult.width).toBe(16);
    expect(largeResult.overflow).toBe(false);
  });

  it("detects signed 16-bit overflow while retaining the register result", () => {
    const result = calculateTwoComplement({
      number1: "30000",
      base1: 10,
      operation: "+",
      number2: "30000",
      base2: 10,
    });

    expect(result.width).toBe(16);
    expect(result.exactResult).toBe(60000n);
    expect(result.resultBits).toBe("1110101001100000");
    expect(result.registerValue).toBe(-5536n);
    expect(result.overflow).toBe(true);
  });

  it("rejects input values outside the supported 16-bit range", () => {
    expect(() => calculateTwoComplement({
      number1: "32768",
      base1: 10,
      operation: "+",
      number2: "1",
      base2: 10,
    })).toThrow("Number 1 is outside the supported signed 16-bit range.");
  });

  it("handles the signed 8-bit minimum without false overflow", () => {
    const result = calculateTwoComplement({
      number1: "-128",
      base1: 10,
      operation: "+",
      number2: "0",
      base2: 10,
    });

    expect(result.width).toBe(8);
    expect(result.resultBits).toBe("10000000");
    expect(result.registerValue).toBe(-128n);
    expect(result.overflow).toBe(false);
  });

  it("formats negative results and complements bit strings", () => {
    expect(formatInBase(-31n, 16)).toBe("-1F");
    expect(invertBits("00001111")).toBe("11110000");
  });
});
