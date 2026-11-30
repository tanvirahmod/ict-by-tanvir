import { describe, expect, it } from "vitest";
import { convertAll } from "./numberSystem";
import {
  EXPLANATION_COPY,
  generateNumberSystemExplanations,
  type ExplanationLanguage,
} from "./numberSystemExplanation";

const EXAMPLES = [
  { source: "dec", input: "25.625", targets: ["bin", "oct", "hex"] },
  { source: "bin", input: "10101.101", targets: ["dec", "oct", "hex"] },
  { source: "oct", input: "31.5", targets: ["dec", "bin", "hex"] },
  { source: "hex", input: "19.A", targets: ["dec", "bin", "oct"] },
] as const;

function explanations(source: "dec" | "bin" | "oct" | "hex", input: string, language: ExplanationLanguage = "en") {
  return generateNumberSystemExplanations(source, input, language, convertAll(
    { dec: 10, bin: 2, oct: 8, hex: 16 }[source],
    input,
  ));
}

describe("number system conversion explanations", () => {
  it("explains all twelve directed conversions using the converter's exact output", () => {
    for (const example of EXAMPLES) {
      const conversion = convertAll(
        { dec: 10, bin: 2, oct: 8, hex: 16 }[example.source],
        example.input,
      );
      const result = generateNumberSystemExplanations(example.source, example.input, "en", conversion);

      expect(result.map((item) => item.target)).toEqual(example.targets);
      for (const item of result) {
        expect(item.finalValue).toBe(conversion[item.target]);
        expect(item.steps.length).toBeGreaterThan(0);
        const normalizedLine = item.steps
          .flatMap((step) => step.lines)
          .find((line) => line.startsWith("Normalized value: "));
        if (normalizedLine) {
          expect(normalizedLine.replace("Normalized value: ", "")).toBe(item.finalValue);
        }
      }
    }
  });

  it("omits fractional instructions for integer inputs in both languages", () => {
    const examples = [
      { source: "dec", input: "25" },
      { source: "bin", input: "10101" },
      { source: "oct", input: "31" },
      { source: "hex", input: "19" },
    ] as const;
    const fractionalHeadings = [
      EXPLANATION_COPY.en.fractionMultiplication,
      EXPLANATION_COPY.en.fractionalPositions,
      EXPLANATION_COPY.en.hexFractionBinary,
      EXPLANATION_COPY.en.octFractionBinary,
      EXPLANATION_COPY.en.fractionalGroups,
    ];

    for (const { source, input } of examples) {
      for (const language of ["en", "bn"] as const) {
        const result = explanations(source, input, language);
        const explanationText = JSON.stringify(result);
        const headings = language === "en"
          ? fractionalHeadings
          : [
            EXPLANATION_COPY.bn.fractionMultiplication,
            EXPLANATION_COPY.bn.fractionalPositions,
            EXPLANATION_COPY.bn.hexFractionBinary,
            EXPLANATION_COPY.bn.octFractionBinary,
            EXPLANATION_COPY.bn.fractionalGroups,
          ];

        for (const heading of headings) {
          expect(explanationText).not.toContain(heading);
        }
        expect(explanationText).not.toContain(language === "en" ? "no fractional part" : "কোনো ভগ্নাংশের অংশ নেই");
      }
    }
  });

  it("treats an all-zero fractional part as non-fractional in the explanation", () => {
    const hexadecimal = explanations("hex", "19.00");
    const text = JSON.stringify(hexadecimal);

    expect(text).not.toContain(EXPLANATION_COPY.en.hexFractionBinary);
    expect(text).not.toContain(EXPLANATION_COPY.en.fractionalGroups);
    expect(text).not.toContain("trailing fractional zeros");
    expect(hexadecimal.find((item) => item.target === "bin")?.displayValue).toBe("11001");
  });

  it("uses natural Bangla headings for binary grouping", () => {
    const octal = explanations("bin", "10101", "bn").find((item) => item.target === "oct");
    const heading = octal?.steps.find((step) => step.heading === EXPLANATION_COPY.bn.binaryToOctal);
    const groupedDigits = octal?.steps.find((step) =>
      step.heading === "এবার প্রতিটি গ্রুপকে অক্টাল পদ্ধতির অঙ্কে রূপান্তর করি");

    expect(heading).toBeDefined();
    expect(groupedDigits).toBeDefined();
  });

  it("shows repeated division, multiplication, and hexadecimal digit mapping", () => {
    const result = explanations("dec", "25.625");
    const binary = result.find((item) => item.target === "bin");
    const hexadecimal = result.find((item) => item.target === "hex");

    expect(binary?.steps[0].lines.join(" ")).toContain("25 ÷ 2 = 12");
    expect(binary?.steps[1].lines.join(" ")).toContain("0.625 × 2 = 1.25");
    expect(binary?.finalValue).toBe("11001.101");
    expect(hexadecimal?.steps.some((step) => step.lines.join(" ").includes("10=A, 11=B, 12=C"))).toBe(true);
    expect(hexadecimal?.finalValue).toBe("19.A");
  });

  it("shows all positional weights, including fractional positions", () => {
    const result = explanations("hex", "19.A").find((item) => item.target === "dec");
    const lines = result?.steps.flatMap((step) => step.lines) ?? [];

    expect(lines).toContain("1 × 16^1 = 16");
    expect(lines).toContain("9 × 16^0 = 9");
    expect(lines).toContain("A (10) × 16^-1 = 0.625");
    expect(result?.finalValue).toBe("25.625");
  });

  it("pads binary groups on the correct side of the binary point", () => {
    const octal = explanations("bin", "1.1").find((item) => item.target === "oct");
    const integerGroups = octal?.steps.find((step) => step.heading === EXPLANATION_COPY.en.integerGroups);
    const fractionalGroups = octal?.steps.find((step) => step.heading === EXPLANATION_COPY.en.fractionalGroups);

    expect(integerGroups).toBeUndefined();
    expect(fractionalGroups).toBeUndefined();
    const mapping = octal?.steps.find((step) => step.mapping)?.mapping;
    expect(mapping?.integerGroups).toEqual(["001"]);
    expect(mapping?.fractionalGroups).toEqual(["100"]);
    expect(octal?.finalValue).toBe("1.4");
  });

  it("uses only appended zeros in visual padding for 111.0101", () => {
    const octal = explanations("bin", "111.0101").find((item) => item.target === "oct");
    const hexadecimal = explanations("bin", "111.0101").find((item) => item.target === "hex");
    const octalMapping = octal?.steps.find((step) => step.mapping)?.mapping;
    const hexadecimalMapping = hexadecimal?.steps.find((step) => step.mapping)?.mapping;

    expect(octalMapping?.fractionalOriginal).toBe("0101");
    expect(octalMapping?.fractionalPadding).toBe(2);
    expect(octalMapping?.fractionalGroups).toEqual(["010", "100"]);
    expect(hexadecimalMapping?.fractionalOriginal).toBe("0101");
    expect(hexadecimalMapping?.fractionalPadding).toBe(0);
    expect(hexadecimalMapping?.fractionalGroups).toEqual(["0101"]);
  });

  it("expands octal digits before grouping separately into hexadecimal", () => {
    const result = explanations("oct", "25.62").find((item) => item.target === "hex");
    const lines = result?.steps.flatMap((step) => step.lines) ?? [];

    expect(lines).toContain("2₈ (2) → 010₂");
    expect(lines).toContain("6₈ (6) → 110₂");
    expect(lines).toContain("(010101.110010)₂");
    expect(lines).not.toContain("0001₂ = 1, 0101₂ = 5");
    expect(result?.finalValue).toBe("15.C8");
    expect(result?.groupedValue).toBe("15.C8");
    expect(result?.displayValue).toBe("15.C8");
  });

  it("explains hexadecimal-to-octal strictly as hexadecimal-to-binary, then binary-to-octal", () => {
    const result = explanations("hex", "5B.1C").find((item) => item.target === "oct");
    const steps = result?.steps ?? [];
    const lines = steps.flatMap((step) => step.lines);

    expect(steps[0].heading).toBe(EXPLANATION_COPY.en.hexadecimalMapping);
    expect(steps[1].heading).toBe(EXPLANATION_COPY.en.hexIntegerBinary);
    expect(steps[1].lines).toContain("5₁₆ (5) → 0101₂");
    expect(steps[1].lines).toContain("B₁₆ (11) → 1011₂");
    expect(steps[2].heading).toBe(EXPLANATION_COPY.en.hexFractionBinary);
    expect(steps[2].lines).toContain("1₁₆ (1) → 0001₂");
    expect(steps[2].lines).toContain("C₁₆ (12) → 1100₂");
    expect(lines).toContain("(01011011.00011100)₂");
    expect(lines.some((line) => line.includes("2^3 = 8"))).toBe(true);
    expect(steps.some((step) => step.heading === EXPLANATION_COPY.en.integerGroups)).toBe(false);
    expect(steps.some((step) => step.heading === EXPLANATION_COPY.en.fractionalGroups)).toBe(false);
    const mapping = steps.find((step) => step.mapping)?.mapping;
    expect(mapping?.integerGroups).toEqual(["001", "011", "011"]);
    expect(mapping?.fractionalGroups).toEqual(["000", "111", "000"]);
    expect(result?.finalValue).toBe("133.07");
    expect(result?.groupedValue).toBe("133.070");
    expect(result?.displayValue).toBe("133.070");
    expect(result?.normalizationNote).toBe(EXPLANATION_COPY.en.groupedEquivalent);
  });

  it("preserves completed fractional group zeros while showing the converter's normalized value", () => {
    const binary = explanations("bin", "00101.100").find((item) => item.target === "oct");
    const hexadecimal = explanations("hex", "000A.F00").find((item) => item.target === "oct");
    const regrouped = explanations("hex", "A.F").find((item) => item.target === "oct");
    const paddedBinary = explanations("bin", "1.1000").find((item) => item.target === "oct");

    expect(binary?.finalValue).toBe("5.4");
    expect(binary?.groupedValue).toBe("5.4");
    expect(hexadecimal?.finalValue).toBe("12.74");
    expect(hexadecimal?.groupedValue).toBe("12.7400");
    expect(hexadecimal?.normalizationNote).toBe(EXPLANATION_COPY.en.groupedEquivalent);
    expect(regrouped?.finalValue).toBe("12.74");
    expect(regrouped?.groupedValue).toBe("12.74");
    expect(paddedBinary?.finalValue).toBe("1.4");
    expect(paddedBinary?.groupedValue).toBe("1.40");
  });

  it("keeps positional explanations exact for very large integer inputs", () => {
    const input = "1".repeat(60);
    const conversion = convertAll(2, input);
    const decimal = generateNumberSystemExplanations("bin", input, "en", conversion)
      .find((item) => item.target === "dec");
    const expected = ((1n << 60n) - 1n).toString();
    const sum = decimal?.steps.flatMap((step) => step.lines).find((line) => line.endsWith(`= ${expected}`));

    expect(decimal?.finalValue).toBe(expected);
    expect(sum).toBeDefined();
  });

  it("handles all-zero and fraction-only values and identifies truncated results", () => {
    const zero = explanations("hex", "0").find((item) => item.target === "dec");
    const fractionOnly = explanations("dec", ".5").find((item) => item.target === "bin");
    const repeating = explanations("dec", "0.1").find((item) => item.target === "bin");

    expect(zero?.finalValue).toBe("0");
    expect(fractionOnly?.finalValue).toBe("0.1");
    expect(repeating?.precisionNote).toContain("16 fractional digits");
  });

  it("returns no steps for invalid input and provides fully localized Bangla copy", () => {
    expect(explanations("oct", "9")).toEqual([]);
    const bangla = explanations("hex", "19.A", "bn");

    expect(bangla[0].title).toBe("হেক্সাডেসিমাল → দশমিক");
    expect(bangla[0].steps.some((step) => step.heading === EXPLANATION_COPY.bn.positional)).toBe(true);
    expect(JSON.stringify(bangla)).not.toContain("Place-value calculation");
  });
});
