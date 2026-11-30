import { describe, expect, it } from "vitest";
import { addNumberSystemOperands, subtractNumberSystemOperands } from "./numberSystemAddition";

describe("number system addition", () => {
  it("adds mixed-base integer operands and formats the chosen result base", () => {
    const result = addNumberSystemOperands([
      { value: "10", base: "dec" },
      { value: "10", base: "bin" },
      { value: "10", base: "oct" },
      { value: "10", base: "hex" },
    ], "dec");

    expect(result.valid).toBe(true);
    expect(result.formattedResult).toBe("36");
    expect(result.isExactDisplay).toBe(true);
  });

  it("adds fractions from different bases exactly", () => {
    const result = addNumberSystemOperands([
      { value: "0.1", base: "dec" },
      { value: "0.1", base: "bin" },
      { value: "0.4", base: "oct" },
      { value: "0.8", base: "hex" },
    ], "dec");

    expect(result.valid).toBe(true);
    expect(result.formattedResult).toBe("1.6");
    expect(result.isExactDisplay).toBe(true);
  });

  it("supports mixed positive and negative fractional values", () => {
    const result = addNumberSystemOperands([
      { value: "-10.1", base: "bin" },
      { value: "3.25", base: "dec" },
    ], "dec");

    expect(result.valid).toBe(true);
    expect(result.formattedResult).toBe("0.75");
    expect(result.isExactDisplay).toBe(true);
  });

  it("reports invalid operands and their position", () => {
    const result = addNumberSystemOperands([
      { value: "101", base: "bin" },
      { value: "8", base: "oct" },
    ], "hex");

    expect(result.valid).toBe(false);
    expect(result.errorIndex).toBe(1);
  });

  it("marks repeating output as truncated instead of exact", () => {
    const result = addNumberSystemOperands([
      { value: "0.1", base: "dec" },
      { value: "0", base: "bin" },
    ], "bin");

    expect(result.valid).toBe(true);
    expect(result.formattedResult).toBe("0.0001100110011001");
    expect(result.isExactDisplay).toBe(false);
  });

  it("subtracts mixed-base fractional operands and returns a negative result", () => {
    const result = subtractNumberSystemOperands([
      { value: "101.1", base: "bin" },
      { value: "10.25", base: "dec" },
    ], "hex");

    expect(result.valid).toBe(true);
    expect(result.formattedResult).toBe("-4.C");
    expect(result.isExactDisplay).toBe(true);
  });

  it("correctly subtracts a negative operand and continues left to right", () => {
    const result = subtractNumberSystemOperands([
      { value: "-10.1", base: "bin" },
      { value: "-10.25", base: "dec" },
      { value: "1", base: "oct" },
    ], "dec");

    expect(result.valid).toBe(true);
    expect(result.formattedResult).toBe("6.75");
    expect(result.isExactDisplay).toBe(true);
  });
});
