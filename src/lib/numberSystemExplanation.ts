import { BASES, parseBaseNumber, type BaseKey, type ConversionResult, type Fraction } from "./numberSystem";

export type ExplanationLanguage = "en" | "bn";

export interface ExplanationStep {
  heading: string;
  lines: string[];
  number?: number;
  mapping?: {
    integerGroups: string[];
    fractionalGroups: string[];
    integerPadding: number;
    fractionalPadding: number;
    integerOriginal: string;
    fractionalOriginal: string;
  };
}

export interface NumberSystemExplanation {
  target: BaseKey;
  title: string;
  steps: ExplanationStep[];
  finalValue: string;
  displayValue: string;
  groupedValue?: string;
  normalizationNote?: string;
  precisionNote?: string;
}

const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

const TARGETS: Record<BaseKey, BaseKey[]> = {
  dec: ["bin", "oct", "hex"],
  bin: ["dec", "oct", "hex"],
  oct: ["dec", "bin", "hex"],
  hex: ["dec", "bin", "oct"],
};

export const EXPLANATION_COPY = {
  en: {
    title: "Step-by-Step Conversion Explanation",
    subtitle: "Read the complete mathematical procedure, one clear stage at a time.",
    language: "Choose explanation language",
    empty: "Enter a valid number above to see its conversion steps.",
    invalid: "This value is not valid in the selected number system. Correct it to see the steps.",
    input: "Current input",
    final: "Result shown by the converter",
    groupedFinal: "Final instructional result",
    converterValue: "Value shown by the converter",
    groupedEquivalent: "The grouped result and the converter result have the same numerical value.",
    sourceBinaryNormalize: "The fixed-width source groups are shown above. The converter removes redundant leading integer zeros and trailing fractional zeros for display.",
    sourceBinaryIntegerNormalize: "The fixed-width source groups are shown above. The converter removes redundant leading integer zeros for display.",
    integerDivision: "First, divide the integer part by the target base.",
    fractionMultiplication: "Now convert the fractional part by repeated multiplication.",
    positional: "Use place values to calculate the decimal result.",
    integerPositions: "Calculate the integer-side place values",
    fractionalPositions: "Calculate the fractional-side place values",
    addTerms: "Add the place values and form the final result",
    hexIntegerBinary: "First, convert the integer-side hexadecimal digits to four-bit binary.",
    hexFractionBinary: "Now, convert the fractional-side hexadecimal digits to four-bit binary.",
    octIntegerBinary: "First, convert the integer-side octal digits to three-bit binary.",
    octFractionBinary: "Now, convert the fractional-side octal digits to three-bit binary.",
    completeBinary: "Complete binary representation",
    binaryToOctal: "Convert the complete binary number to octal.",
    binaryToHex: "Convert the complete binary number to hexadecimal.",
    original: "Original",
    padded: "Padded",
    groups: "Groups",
    groupedValue: "Grouped target value",
    integerGroupDirection: "Start immediately to the left of the binary point and move from right to left.",
    fractionGroupDirection: "Start immediately to the right of the binary point and move from left to right.",
    integerGroups: "Group the integer-side binary digits",
    fractionalGroups: "Group the fractional-side binary digits",
    integerMappings: "Integer-side groups",
    fractionalMappings: "Fractional-side groups",
    groupedDigits: "Convert every completed group to the target digit",
    sign: "Negative sign",
    hexadecimalMapping: "Hexadecimal digit reference",
    divisionOrder: "Read the remainders from bottom to top.",
    multiplicationOrder: "Read the extracted fractional digits from top to bottom.",
    noInteger: "The integer part is zero, so its representation begins with 0.",
    fractionFinished: "The remainder is now zero, so the fractional conversion ends exactly here.",
    emptyIntegerBits: "There are no integer bits; use 0 before the binary point.",
    pointSeparate: "The integer and fractional portions are grouped separately. No group crosses the binary point.",
    normalize: "Redundant leading integer zeros are removed. Fractions added by completed grouping remain visible here because they explain the three-digit or four-digit grouping procedure.",
    normalizeIntegerOnly: "Redundant leading integer zeros are removed.",
    negativeSign: "Keep the negative sign in front of the final magnitude.",
    hexRule: "For hexadecimal, 16 = 2⁴. Therefore every hexadecimal digit must be written as exactly four binary bits. If a digit's binary value needs less than four bits, add zeros to the LEFT to complete that individual four-bit representation.",
    octRule: "For octal, 8 = 2³. Therefore every octal digit must be written as exactly three binary bits. If the digit needs fewer than three bits, add zeros to the LEFT.",
    precisionTruncated: "The converter stops after 16 fractional digits while a non-zero remainder remains. The displayed value is truncated, not rounded.",
    hexMap: "Hexadecimal values 10–15 are written as A–F: 10=A, 11=B, 12=C, 13=D, 14=E, 15=F.",
  },
  bn: {
    title: "ধাপে ধাপে রূপান্তরের ব্যাখ্যা",
    subtitle: "একটি ধাপও না ফেলে সম্পূর্ণ গাণিতিক পদ্ধতি বুঝে নিন।",
    language: "ব্যাখ্যার ভাষা নির্বাচন করুন",
    empty: "রূপান্তরের ধাপ দেখতে উপরে একটি বৈধ সংখ্যা লিখুন।",
    invalid: "নির্বাচিত সংখ্যা-পদ্ধতিতে এই মানটি বৈধ নয়। ধাপ দেখতে মানটি ঠিক করুন।",
    input: "বর্তমান ইনপুট",
    final: "কনভার্টারে দেখানো ফলাফল",
    groupedFinal: "গ্রুপ অনুসারে চূড়ান্ত উত্তর",
    converterValue: "কনভার্টারে দেখানো মান",
    groupedEquivalent: "দল অনুযায়ী পাওয়া উত্তর এবং কনভার্টারের ফলাফলে একই সংখ্যার মান প্রকাশ পায়।",
    sourceBinaryNormalize: "ফাইনাল ফলাফলের পয়েন্টের একদম বাম দিকের শূন্যের কোনো দাম নেই। এবং ফাইনাল ফলাফলের পয়েন্টের একদম ডান দিকের শূন্যের কোনো দাম নেই। তাই ওই শূন্যগুলো ছাড়াও উত্তর লেখা যাবে যা নিচে লেখা হয়েছে।",
    sourceBinaryIntegerNormalize: "উপরের ধাপে উৎসের প্রতিটি অঙ্কের পূর্ণ বিট-দল দেখানো হয়েছে। কনভার্টার প্রদর্শনে পূর্ণসংখ্যার বামের অতিরিক্ত শূন্য বাদ দেয়।",
    integerDivision: "প্রথমে পূর্ণসংখ্যার অংশকে লক্ষ্যভিত্তিক সংখ্যা-পদ্ধতির ভিত্তি দিয়ে ভাগ করি",
    fractionMultiplication: "এখন পয়েন্টের ডান পাশের অংশ বারবার গুণ করে রূপান্তর করি",
    positional: "প্রতিটি অঙ্কের স্থানীয় মান নিয়ে দশমিক ফল হিসাব করি",
    integerPositions: "পূর্ণসংখ্যার অংশের স্থানীয় মান হিসাব",
    fractionalPositions: "ভগ্নাংশের অংশের স্থানীয় মান হিসাব",
    addTerms: "স্থানীয় মানগুলো যোগ করে চূড়ান্ত ফল পাই",
    hexIntegerBinary: "পূর্ণ সংখ্যার হেক্সাডেসিমাল অঙ্কগুলোকে চার বিট করে বাইনারিতে রূপান্তর করি",
    hexFractionBinary: "এখন পয়েন্টের ডান দিকের হেক্সাডেসিমাল অঙ্কগুলোকে চার বিট করে বাইনারিতে রূপান্তর করি",
    octIntegerBinary: "প্রথমে পয়েন্টের বাম দিকের অক্টাল অঙ্কগুলোকে তিন বিট করে বাইনারিতে রূপান্তর করি",
    octFractionBinary: "এখন পয়েন্টের ডান দিকের অক্টাল অঙ্কগুলোকে তিন বিট করে বাইনারিতে রূপান্তর করি",
    completeBinary: "সম্পূর্ণ বাইনারি মান",
    binaryToOctal: "প্রাপ্ত বাইনারি সংখ্যাটিকে অক্টালে রূপান্তর করি",
    binaryToHex: "প্রাপ্ত বাইনারি সংখ্যাটিকে হেক্সাডেসিমালে রূপান্তর করি",
    original: "প্রাথমিক",
    padded: "শূন্য যোগের পর",
    groups: "গ্রুপসমূহ",
    groupedValue: "গ্রুপ থেকে পাওয়া মান",
    integerGroupDirection: "",
    fractionGroupDirection: "",
    integerGroups: "প্রথমে পয়েন্টের বাম দিকের বাইনারি অঙ্কগুলো একত্রিত করি",
    fractionalGroups: "এখন পয়েন্টের ডান দিকের বাইনারি অঙ্কগুলো একত্রিত করি",
    integerMappings: "পূর্ণসংখ্যার অংশের দল",
    fractionalMappings: "ভগ্নাংশের অংশের দল",
    groupedDigits: "এবার প্রতিটি সম্পূর্ণ গ্রুপকে লক্ষ্য পদ্ধতির অঙ্কে রূপান্তর করি",
    sign: "ঋণাত্মক চিহ্ন",
    hexadecimalMapping: "হেক্সাডেসিমালের অঙ্কের মান",
    divisionOrder: "পূর্ণসংখ্যার অঙ্ক পেতে ভাগশেষগুলো নিচ থেকে ওপরে পড়ি",
    multiplicationOrder: "ভগ্নাংশের অঙ্ক পেতে গুণফল থেকে পাওয়া অঙ্কগুলো ওপর থেকে নিচে পড়ি",
    noInteger: "পূর্ণসংখ্যার অংশ শূন্য, তাই এটির প্রকাশ 0 দিয়ে শুরু হয়",
    fractionFinished: "এবার অবশিষ্টাংশ শূন্য হয়েছে, তাই ভগ্নাংশের রূপান্তর এখানেই শেষ",
    emptyIntegerBits: "পূর্ণসংখ্যার কোনো বিট নেই; বাইনারি বিন্দুর আগে 0 বসবে",
    pointSeparate: "পূর্ণসংখ্যা ও ভগ্নাংশের অংশ আলাদাভাবে দলবদ্ধ করা হয়েছে; কোনো দল বাইনারি পয়েন্ট পার হয়নি",
    normalize: "পূর্ণসংখ্যার বামের অতিরিক্ত শূন্য বাদ দেওয়া হয়েছে। গ্রুপ পূরণে ভগ্নাংশের ডানে যোগ করা শূন্যসহ এখানে গুণতে হয়েছে",
    normalizeIntegerOnly: "পূর্ণসংখ্যার বামে থাকা অতিরিক্ত শূন্য বাদ দেওয়া হয়েছে",
    negativeSign: "ফলাফলের সংখ্যার সামনে ঋণাত্মক চিহ্ন রাখি",
    hexRule: "প্রতিটি হেক্সাডেসিমাল অঙ্ককে ঠিক চার বিটের বাইনারিতে লিখতে হবে। কোনো অঙ্কের মান চার বিটের কম হলে সেই অঙ্কের বাম দিকে শূন্য যোগ করে চার বিট পূর্ণ করতে হবে। পয়েন্টের বাম ও ডান—উভয় পাশের অঙ্কের ক্ষেত্রেই এই নিয়ম কার্যকর।",
    octRule: "অক্টালের জন্য 8 = 2³। তাই প্রতিটি অক্টাল অঙ্ককে ঠিক তিন বিটের বাইনারিতে লিখতে হবে। কোনো অঙ্কের মান তিন বিটের কম হলে তার বাম দিকে শূন্য যোগ করে তিন বিট পূর্ণ করতে হবে।",
    precisionTruncated: "১৬টি ভগ্নাংশ-অঙ্ক নেওয়ার পরও অবশিষ্টাংশ শূন্য হয়নি। তাই দেখানো মানটি আসন্ন এবং কেটে নেওয়া হয়েছে, পরের অঙ্ক দেখে পূর্ণসংখ্যায় রূপ দেওয়া হয়নি",
    hexMap: "হেক্সাডেসিমালে ১০–১৫ যথাক্রমে A–F: 10=A, 11=B, 12=C, 13=D, 14=E, 15=F।",
  },
} as const;

const BASE_NAMES: Record<ExplanationLanguage, Record<BaseKey, string>> = {
  en: { dec: "Decimal", bin: "Binary", oct: "Octal", hex: "Hexadecimal" },
  bn: { dec: "দশমিক", bin: "বাইনারি", oct: "অক্টাল", hex: "হেক্সাডেসিমাল" },
};

function digitValue(char: string): number {
  if (char >= "0" && char <= "9") return char.charCodeAt(0) - 48;
  if (char >= "A" && char <= "Z") return char.charCodeAt(0) - 55;
  if (char >= "a" && char <= "z") return char.charCodeAt(0) - 87;
  return -1;
}

function splitInput(input: string) {
  let value = input.trim().replace(/\s+/g, "");
  const negative = value.startsWith("-");
  if (negative || value.startsWith("+")) value = value.slice(1);
  const [integer = "", fraction = ""] = value.split(".");
  return { integer, fraction, negative };
}

function hasFractionalPart(parts: ReturnType<typeof splitInput>): boolean {
  return [...parts.fraction].some((char) => digitValue(char) !== 0);
}

function exactDecimal(numerator: bigint, denominator: bigint): string {
  const integer = numerator / denominator;
  let remainder = numerator % denominator;
  let result = integer.toString();
  if (remainder === 0n) return result;
  let fractional = "";
  while (remainder !== 0n) {
    remainder *= 10n;
    const digit = remainder / denominator;
    remainder %= denominator;
    fractional += DIGITS[Number(digit)];
  }
  return `${result}.${fractional}`;
}

function digitToBinary(char: string, width: number): string {
  let value = BigInt(digitValue(char));
  let binary = "";
  for (let index = 0; index < width; index++) {
    binary = `${value % 2n}${binary}`;
    value /= 2n;
  }
  return binary;
}

function binaryGroupDigit(group: string): { value: bigint; digit: string } {
  let value = 0n;
  for (const bit of group) value = value * 2n + (bit === "1" ? 1n : 0n);
  return { value, digit: DIGITS[Number(value)] };
}

function groupIntegerBits(bits: string, width: number) {
  const padding = bits.length ? (width - (bits.length % width)) % width : 0;
  const padded = `${"0".repeat(padding)}${bits}`;
  const groups: string[] = [];
  for (let end = padded.length; end > 0; end -= width) groups.unshift(padded.slice(end - width, end));
  return { original: bits, padded, groups, padding };
}

function groupFractionBits(bits: string, width: number) {
  const padding = bits.length ? (width - (bits.length % width)) % width : 0;
  const padded = `${bits}${"0".repeat(padding)}`;
  const groups: string[] = [];
  for (let start = 0; start < padded.length; start += width) groups.push(padded.slice(start, start + width));
  return { original: bits, padded, groups, padding };
}

function normalizedGroupedResult(integerDigits: string, fractionalDigits: string, negative: boolean): string {
  const integer = integerDigits.replace(/^0+/, "") || "0";
  const fraction = fractionalDigits.replace(/0+$/, "");
  const magnitude = fraction ? `${integer}.${fraction}` : integer;
  return negative && magnitude !== "0" ? `-${magnitude}` : magnitude;
}

function completedGroupedResult(integerDigits: string, fractionalDigits: string, negative: boolean): string {
  const integer = integerDigits.replace(/^0+/, "") || "0";
  const magnitude = fractionalDigits ? `${integer}.${fractionalDigits}` : integer;
  return negative && magnitude !== "0" ? `-${magnitude}` : magnitude;
}

function outputIsExact(fraction: Fraction, target: BaseKey, output: string): boolean {
  const displayed = parseBaseNumber(output, BASES[target]);
  if (!displayed) return false;
  return displayed.negative === fraction.negative
    && displayed.num * fraction.den === fraction.num * displayed.den;
}

function outputsHaveSameValue(left: string, right: string, base: number): boolean {
  const leftFraction = parseBaseNumber(left, base);
  const rightFraction = parseBaseNumber(right, base);
  if (!leftFraction || !rightFraction) return false;
  return leftFraction.negative === rightFraction.negative
    && leftFraction.num * rightFraction.den === rightFraction.num * leftFraction.den;
}

function decimalToBaseSteps(fraction: Fraction, target: BaseKey, language: ExplanationLanguage): ExplanationStep[] {
  const copy = EXPLANATION_COPY[language];
  const base = BASES[target];
  const baseBI = BigInt(base);
  const integer = fraction.num / fraction.den;
  const remainders: string[] = [];
  const divisionLines: string[] = [];

  let quotient = integer;
  if (quotient === 0n) {
    divisionLines.push(language === "en"
      ? `0 ÷ ${base} = 0, remainder 0`
      : `0 ÷ ${base} = 0, ভাগশেষ 0`);
    remainders.push("0");
  } else {
    while (quotient > 0n) {
      const current = quotient;
      quotient = current / baseBI;
      const remainder = current % baseBI;
      const digit = DIGITS[Number(remainder)];
      remainders.push(digit);
      divisionLines.push(language === "en"
        ? `${current} ÷ ${base} = ${quotient}, remainder ${digit}${target === "hex" && remainder >= 10n ? ` (${remainder})` : ""}`
        : `${current} ÷ ${base} = ${quotient}, ভাগশেষ ${digit}${target === "hex" && remainder >= 10n ? ` (${remainder})` : ""}`);
    }
  }
  divisionLines.push(language === "en"
    ? `${copy.divisionOrder} ${remainders.slice().reverse().join("")}`
    : `${copy.divisionOrder} ${remainders.slice().reverse().join("")}`);

  const steps: ExplanationStep[] = [{
    heading: copy.integerDivision,
    lines: [
      language === "en"
        ? `The target base is ${base}, so repeatedly divide the integer part by ${base}. The quotient is used for the next division, while each remainder becomes one target-base digit.`
        : `লক্ষ্য পদ্ধতির ভিত্তি ${base}, তাই পূর্ণসংখ্যার অংশকে বারবার ${base} দিয়ে ভাগ করতে হবে। প্রতিবার ভাগশেষটি একটি target digit, এবং নতুন ভাগশেষে পৌঁছাতে ভাগফল দিয়ে আবার ভাগ করতে হবে।`,
      ...divisionLines,
    ],
  }];

  if (target === "hex") steps.push({ heading: copy.hexadecimalMapping, lines: [copy.hexMap] });

  const firstRemainder = fraction.num % fraction.den;
  if (firstRemainder !== 0n) {
    const multiplicationLines: string[] = [];
    const fractionalDigits: string[] = [];
    let remainder = firstRemainder;
    for (let index = 0; index < 16 && remainder !== 0n; index++) {
      const currentFraction = exactDecimal(remainder, fraction.den);
      const product = remainder * baseBI;
      const digit = product / fraction.den;
      remainder = product % fraction.den;
      const digitText = target === "hex" && digit >= 10n
        ? `${DIGITS[Number(digit)]} (${digit})`
        : DIGITS[Number(digit)];
      fractionalDigits.push(DIGITS[Number(digit)]);
      multiplicationLines.push(language === "en"
        ? `${currentFraction} × ${base} = ${exactDecimal(product, fraction.den)} → integer digit ${digitText}; remaining fraction ${exactDecimal(remainder, fraction.den)}`
        : `${currentFraction} × ${base} = ${exactDecimal(product, fraction.den)} → অঙ্ক ${digitText}; অবশিষ্ট ভগ্নাংশ ${exactDecimal(remainder, fraction.den)}`);
    }
    multiplicationLines.push(`${copy.multiplicationOrder} ${fractionalDigits.join("")}`);
    if (remainder === 0n) multiplicationLines.push(copy.fractionFinished);
    steps.push({
      heading: copy.fractionMultiplication,
      lines: [
        language === "en"
          ? `For the fractional part, multiply by the target base repeatedly. The whole-number part of each product is one target-base digit; the remaining fractional part is carried into the next multiplication.`
          : `ভগ্নাংশের অংশকে লক্ষ্য ভিত্তি ${base} দিয়ে বারবার গুণ করতে হবে। প্রতিটি গুণফলের পূর্ণসংখ্যার অংশ একটি নতুন অঙ্ক; অবশিষ্ট ভগ্নাংশ নিয়ে পরবর্তী গুণ করি।`,
        ...multiplicationLines,
      ],
    });
  }

  if (fraction.negative) steps.push({ heading: copy.sign, lines: [copy.negativeSign] });
  return steps;
}

function positionalToDecimalSteps(
  parts: ReturnType<typeof splitInput>,
  source: BaseKey,
  fraction: Fraction,
  language: ExplanationLanguage,
): ExplanationStep[] {
  const copy = EXPLANATION_COPY[language];
  const base = BASES[source];
  const baseBI = BigInt(base);
  const integerLines: string[] = [];
  const fractionalLines: string[] = [];
  const terms: string[] = [];

  for (let index = 0; index < parts.integer.length; index++) {
    const char = parts.integer[index];
    const value = BigInt(digitValue(char));
    const power = parts.integer.length - index - 1;
    const term = value * baseBI ** BigInt(power);
    const digitLabel = source === "hex" && value >= 10n ? `${char.toUpperCase()} (${value})` : char.toUpperCase();
    integerLines.push(`${digitLabel} × ${base}^${power} = ${term}`);
    terms.push(term.toString());
  }

  const containsFraction = hasFractionalPart(parts);
  if (containsFraction) {
    for (let index = 0; index < parts.fraction.length; index++) {
      const char = parts.fraction[index];
      const value = BigInt(digitValue(char));
      const denominator = baseBI ** BigInt(index + 1);
      const term = exactDecimal(value, denominator);
      const digitLabel = source === "hex" && value >= 10n ? `${char.toUpperCase()} (${value})` : char.toUpperCase();
      fractionalLines.push(`${digitLabel} × ${base}^-${index + 1} = ${term}`);
      terms.push(term);
    }
  }

  if (!integerLines.length) integerLines.push(copy.noInteger);
  const steps: ExplanationStep[] = [];
  if (source === "hex") steps.push({ heading: copy.hexadecimalMapping, lines: [copy.hexMap] });
  steps.push({
    heading: copy.positional,
    lines: [
      language === "en"
        ? `Because this is a base-${base} number, each digit is multiplied by ${base} raised to its position. Positions to the left of the radix point use positive powers; positions to the right use negative powers.`
        : `এটি ${base} ভিত্তির সংখ্যা, তাই প্রতিটি অঙ্ককে সংশ্লিষ্ট স্থানীয় ঘাত দিয়ে গুণ করা হবে। পয়েন্টের বাম দিকের অবস্থান ধনাত্মক ঘাত এবং ডান দিকের অবস্থান ঋণাত্মক ঘাত ব্যবহার করে।`,
    ],
  });
  steps.push({ heading: copy.integerPositions, lines: [
    language === "en"
      ? "The rightmost integer digit has position 0. Moving left, the power increases by one for every digit."
      : "পূর্ণসংখ্যার ডানদিকের অঙ্কের অবস্থান 0। বাম দিকে প্রতি অঙ্কে অবস্থান ১ করে বাড়ে।",
    ...integerLines,
  ] });
  if (containsFraction) steps.push({
    heading: copy.fractionalPositions,
    lines: [
      language === "en"
        ? "The first digit to the right of the radix point has position -1, the next has -2, and the pattern continues."
        : "পয়েন্টের ডানদিকের প্রথম অঙ্কের অবস্থান -1, পরেরটি -2; এভাবে স্থানীয় মান ধারাবাহিকভাবে ব্যবহৃত হয়।",
      ...fractionalLines,
    ],
  });
  const positiveTotal = exactDecimal(fraction.num, fraction.den);
  const sumLine = `${terms.join(" + ")} = ${positiveTotal}`;
  const sumLines = [sumLine];
  if (fraction.negative) sumLines.push(copy.negativeSign);
  steps.push({
    heading: copy.addTerms,
    lines: [
      language === "en"
        ? "Finally, add all positional values. This sum is the equivalent decimal value."
        : "শেষে সব স্থানীয় মান যোগ করি। যোগফলই সংখ্যাটির দশমিক মান।",
      ...sumLines,
    ],
  });
  return steps;
}

function digitExpansionSteps(
  parts: ReturnType<typeof splitInput>,
  source: "oct" | "hex",
  language: ExplanationLanguage,
): { integerBits: string; fractionalBits: string; steps: ExplanationStep[] } {
  const copy = EXPLANATION_COPY[language];
  const width = source === "oct" ? 3 : 4;
  const baseLabel = source === "oct" ? "₈" : "₁₆";
  const containsFraction = hasFractionalPart(parts);
  const integerGroups = [...parts.integer].map((char) => digitToBinary(char, width));
  const fractionalGroups = containsFraction ? [...parts.fraction].map((char) => digitToBinary(char, width)) : [];
  const integerBits = integerGroups.join("");
  const fractionalBits = fractionalGroups.join("");
  const fullBinary = `${integerBits || "0"}${containsFraction ? `.${fractionalBits}` : ""}`;
  const integerLines = [...parts.integer].map((char, index) =>
    `${char.toUpperCase()}${baseLabel} (${digitValue(char)}) → ${integerGroups[index]}₂`);
  const fractionalLines = [...parts.fraction].map((char, index) =>
    `${char.toUpperCase()}${baseLabel} (${digitValue(char)}) → ${fractionalGroups[index]}₂`);

  const steps: ExplanationStep[] = [];
  if (source === "hex") steps.push({
    heading: copy.hexadecimalMapping,
    lines: [copy.hexMap],
  });
  steps.push({
    heading: source === "hex" ? copy.hexIntegerBinary : copy.octIntegerBinary,
    lines: [
      source === "hex" ? copy.hexRule : copy.octRule,
      language === "en"
        ? "Starting on the integer side, convert each digit separately. Do not combine digits until every digit has its complete fixed-width binary representation."
        : "",
      ...integerLines,
    ],
  });
  if (containsFraction) {
    steps.push({
      heading: source === "hex" ? copy.hexFractionBinary : copy.octFractionBinary,
      lines: [
        language === "en"
          ? "Now apply the same fixed-width rule to the fractional side. Each digit is converted independently and leading zeros are added on the LEFT, never on the right."
          : "এখন পয়েন্টের ডান পাশের প্রতিটি অঙ্ককে একই নিয়মে আলাদাভাবে রূপান্তর করি। যেখানে প্রয়োজন, প্রতিটি অঙ্কের বাইনারি মানের বামে শূন্য বসিয়ে নির্দিষ্ট বিট পূর্ণ করি; ডানে শূন্য বসাই না।",
        ...fractionalLines,
      ],
    });
  }
  steps.push({
    heading: copy.completeBinary,
    lines: [
      language === "en"
        ? "Read the complete binary value below. Integer digits come first, then the binary point, then fractional digits."
        : "পূর্ণসংখ্যার বাইনারি মান, ভগ্নাংশের বাইনারি মান—একত্রে সম্পূর্ণ বাইনারি মানটি হলো:",
      `(${fullBinary})₂`,
    ],
  });
  return { integerBits, fractionalBits, steps };
}

function groupingSteps(
  integerBits: string,
  fractionalBits: string,
  target: "oct" | "hex",
  negative: boolean,
  language: ExplanationLanguage,
) {
  const copy = EXPLANATION_COPY[language];
  const width = target === "oct" ? 3 : 4;
  const targetBase = BASES[target];
  const integer = groupIntegerBits(integerBits, width);
  const hasFraction = fractionalBits.length > 0;
  const fraction = groupFractionBits(hasFraction ? fractionalBits : "", width);
  const integerDigits = integer.groups.map((group) => binaryGroupDigit(group).digit).join("");
  const fractionalDigits = hasFraction
    ? fraction.groups.map((group) => binaryGroupDigit(group).digit).join("")
    : "";
  const groupedValue = completedGroupedResult(integerDigits, fractionalDigits, negative);
  const targetBaseLabel = target === "oct" ? "₈" : "₁₆";

  const steps: ExplanationStep[] = [
    {
      heading: target === "oct" ? copy.binaryToOctal : copy.binaryToHex,
      lines: [
        language === "en"
          ? `We now have the complete binary number. Since ${width} binary bits represent one base-${targetBase} digit (2^${width} = ${targetBase}), group every ${width} bits.`
          : `এখন সম্পূর্ণ বাইনারি সংখ্যাটিকে যা করতে হবে: প্রতি ${width}টি বাইনারি বিট একত্রিত করলে ${targetBase} ভিত্তির একটি অঙ্ক পাওয়া যায়। তাই এখন বাইনারি অঙ্কগুলোকে ${width} বিট করে একত্রিত করি।`,
        language === "en"
          ? "Always begin next to the binary point. Start on the integer side from right to left, and on the fractional side from left to right. Never let a group cross the binary point."
          : "বাইনারি পয়েন্টের কাছ থেকেই একত্রিত করা শুরু করতে হবে।",
      ],
    },
  ];

  if (target === "hex") steps.push({
    heading: copy.hexadecimalMapping,
    lines: [copy.hexMap],
  });

  const mappingLines: string[] = [];
  if (integer.padding > 0) {
    mappingLines.push(
      language === "en"
        ? `${integer.padding} extra zero${integer.padding === 1 ? "" : "s"} added to the LEFT of the leftmost integer group to complete the ${width}-bit group.`
        : `বামদিকের পূর্ণসংখ্যা গ্রুপটি ${width} বিট পূর্ণ করতে বামে ${integer.padding}টি অতিরিক্ত শূন্য যোগ করা হয়েছে।`,
    );
  }
  if (fraction.padding > 0) {
    mappingLines.push(
      language === "en"
        ? `${fraction.padding} extra zero${fraction.padding === 1 ? "" : "s"} added to the RIGHT of the final fractional group to complete the ${width}-bit group.`
        : `ডানদিকের শেষ ভগ্নাংশ গ্রুপটি ${width} বিট পূর্ণ করতে ডানে ${fraction.padding}টি অতিরিক্ত শূন্য যোগ করা হয়েছে।`,
    );
  }
  steps.push({
    heading: language === "en"
      ? `Convert every group to ${target === "oct" ? "octal" : "hexadecimal"} digits`
      : `এবার প্রতিটি গ্রুপকে ${target === "oct" ? "অক্টাল" : "হেক্সাডেসিমাল"} পদ্ধতির অঙ্কে রূপান্তর করি`,
    lines: [
      language === "en"
        ? "Read every group from left to right. Keep the binary point in the same position between the integer and fractional digits."
        : "",
      ...mappingLines,
    ],
    mapping: {
      integerGroups: integer.groups,
      fractionalGroups: hasFraction ? fraction.groups : [],
      integerPadding: integer.padding,
      fractionalPadding: fraction.padding,
      integerOriginal: integer.original,
      fractionalOriginal: fraction.original,
    },
  });
  steps.push({
    heading: copy.groupedValue,
    lines: [
      `(${groupedValue})${targetBaseLabel}`,
    ],
  });
  steps.push({
    heading: language === "en" ? "Display note" : "প্রদর্শন-সংক্রান্ত নোট",
    lines: [hasFraction ? copy.normalize : copy.normalizeIntegerOnly],
  });
  if (negative) steps.push({ heading: copy.sign, lines: [copy.negativeSign] });
  return { steps, groupedValue };
}

function groupedConversionSteps(
  source: BaseKey,
  target: BaseKey,
  parts: ReturnType<typeof splitInput>,
  negative: boolean,
  language: ExplanationLanguage,
) {
  const copy = EXPLANATION_COPY[language];
  if (source === "bin") {
    if (target === "oct" || target === "hex") {
      return groupingSteps(parts.integer, hasFractionalPart(parts) ? parts.fraction : "", target, negative, language);
    }
    return { steps: [], groupedValue: "" };
  }

  if (source === "dec") return { steps: [], groupedValue: "" };
  const expanded = digitExpansionSteps(parts, source, language);
  if (target === "bin") {
    const normalized = normalizedGroupedResult(expanded.integerBits, expanded.fractionalBits, negative);
    return {
      groupedValue: "",
      steps: [
        ...expanded.steps,
        {
          heading: language === "en" ? "Write the normalized binary result" : "স্বাভাবিক বাইনারি ফল লিখুন",
          lines: [
            hasFractionalPart(parts) ? copy.sourceBinaryNormalize : copy.sourceBinaryIntegerNormalize,
            `${language === "en" ? "Normalized value" : "স্বাভাবিক মান"}: ${normalized}`,
            ...(negative ? [copy.negativeSign] : []),
          ],
        },
      ],
    };
  }
  if (target !== "oct" && target !== "hex") return { steps: [], groupedValue: "" };
  const grouped = groupingSteps(
    expanded.integerBits,
    expanded.fractionalBits,
    target,
    negative,
    language,
  );
  return {
    steps: [...expanded.steps, ...grouped.steps],
    groupedValue: grouped.groupedValue,
  };
}

export function generateNumberSystemExplanations(
  source: BaseKey,
  input: string,
  language: ExplanationLanguage,
  conversion: ConversionResult,
): NumberSystemExplanation[] {
  const fraction = parseBaseNumber(input, BASES[source]);
  if (!fraction || !conversion.valid) return [];
  const parts = splitInput(input);

  return TARGETS[source].map((target) => {
    let steps: ExplanationStep[];
    let groupedValue: string | undefined;

    if (source === "dec") {
      steps = decimalToBaseSteps(fraction, target, language);
    } else if (target === "dec") {
      steps = positionalToDecimalSteps(parts, source, fraction, language);
    } else {
      const grouped = groupedConversionSteps(source, target, parts, fraction.negative, language);
      steps = grouped.steps;
      groupedValue = grouped.groupedValue || undefined;
    }

    return {
      target,
      title: `${BASE_NAMES[language][source]} → ${BASE_NAMES[language][target]}`,
      steps,
      finalValue: conversion[target],
      displayValue: groupedValue ?? conversion[target],
      groupedValue,
      normalizationNote: groupedValue && groupedValue !== conversion[target]
        && outputsHaveSameValue(groupedValue, conversion[target], BASES[target])
        ? EXPLANATION_COPY[language].groupedEquivalent
        : undefined,
      precisionNote: outputIsExact(fraction, target, conversion[target])
        ? undefined
        : EXPLANATION_COPY[language].precisionTruncated,
    };
  });
}
