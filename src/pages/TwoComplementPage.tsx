import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowUpRight, Binary, Calculator, CheckCircle2 } from "lucide-react";
import { Link } from "../lib/router";
import { site } from "../site";
import {
  addOneToBits,
  calculateTwoComplement,
  formatBinaryMagnitude,
  formatInBase,
  invertBits,
  parseInteger,
  signedBounds,
  type ArithmeticOperation,
  type NumberBase,
  type TwoComplementResult,
} from "../lib/twosComplement";

type Language = "en" | "bn";

const COPY = {
  en: {
    tool: "Digital logic tool",
    developer: "Independent developer",
    booleanLab: "Boolean Lab",
    title: "Two’s complement",
    subtitle: "Add or subtract signed numbers, one register step at a time.",
    number1: "Number 1",
    number2: "Number 2",
    base: "Base",
    operation: "Operation",
    language: "Language",
    english: "English",
    bengali: "বাংলা",
    addition: "Addition (+)",
    subtraction: "Subtraction (−)",
    introduction: "Introduction",
    additionIntroduction: "Let's perform addition using 2's complement:",
    subtractionIntroduction: "Let's perform subtraction using 2's complement:",
    subtractionExplanation:
      "= Since the computer cannot perform subtraction directly, the subtraction sign must be changed to addition and the sign of the 2nd value will also change:",
    continueWithModified: "= Now we need to proceed with the modified values.",
    result: "Calculation",
    step1: "01 / Convert to binary",
    step1Text: "Both values are represented in binary using the selected {width}-bit register.",
    positiveOperandsText: "Both values are positive, so neither needs a separate two’s-complement conversion.",
    step2: "02 / Two’s complement",
    step3: "03 / Binary addition",
    additionText: "Add the two register bit patterns at the selected width.",
    step3Text: "Subtraction is changed to addition by negating the second operand, then adding the effective operands.",
    step4: "04 / Sign, carry & overflow",
    step5: "05 / Final answer",
    one: "Number 1",
    two: "Number 2",
    positiveUntouched: "Positive operands keep their ordinary binary representation.",
    noConversion: "No complement is needed because both effective operands are positive.",
    zeroSubtrahend: "Number 2 is zero, so its two’s complement remains zero.",
    oneComplement: "1’s complement",
    addOne: "+ 1",
    discardedCarry: "Carry-out is 1 and is discarded from the fixed-width register.",
    signBit: "Sign bit (MSB)",
    positive: "0 — the register result is positive.",
    negative: "1 — the register result is negative.",
    resultNegativeComplement: "Since the result is negative, it must be converted to 2's complement again.",
    overflow: "Overflow has occurred",
    noOverflow: "No signed overflow occurred.",
    overflowNote: "The exact arithmetic result is outside this register’s signed range. The stored bits wrap to the register value shown below.",
    registerValue: "Signed value represented by the register",
    exactResult: "Exact arithmetic result",
    binary: "Binary (register bits)",
    decimal: "Decimal",
    octal: "Octal",
    hexadecimal: "Hexadecimal",
    emptyLabel: "Ready to calculate",
    footer: "The calculation uses fixed-width two’s-complement arithmetic.",
  },
  bn: {
    tool: "ডিজিটাল লজিক টুল",
    developer: "স্বাধীন সফটওয়্যার নির্মাতা",
    booleanLab: "বুলিয়ান ল্যাব",
    title: "দুইয়ের পরিপূরক",
    subtitle: "ধাপে ধাপে চিহ্নযুক্ত সংখ্যার যোগ ও বিয়োগ।",
    number1: "প্রথম সংখ্যা",
    number2: "দ্বিতীয় সংখ্যা",
    base: "ভিত্তি",
    operation: "গাণিতিক ক্রিয়া",
    language: "ভাষা",
    english: "ইংরেজি",
    bengali: "বাংলা",
    addition: "যোগ (+)",
    subtraction: "বিয়োগ (−)",
    introduction: "প্রারম্ভিক ধাপ",
    additionIntroduction: "দুই এর পরিপূরকে যোগ করি :",
    subtractionIntroduction: "দুই এর পরিপূরকে বিয়োগ করি :",
    subtractionExplanation:
      "= এখন যেহেতু কম্পিউটার সরাসরি বিয়োগ করতে পারে না, তাই বিয়োগ চিহ্নকে যোগে পরিবর্তন করতে হবে এবং ২য় মানটির চিহ্নও পরিবর্তিত হবে :",
    continueWithModified: "= এখন পরিবর্তিত মানের জন্য কাজ করতে হবে।",
    result: "গণনা",
    step1: "০১ / বাইনারিতে রূপান্তর",
    step1Text: "নির্বাচিত {width}-বিট রেজিস্টার অনুযায়ী উভয় মানকে বাইনারিতে প্রকাশ করা হয়েছে।",
    positiveOperandsText: "উভয় মানই ধনাত্মক, তাই কোনো মানকেই আলাদাভাবে দুইয়ের পরিপূরক করতে হবে না।",
    step2: "০২ / দুইয়ের পরিপূরক",
    step3: "০৩ / বাইনারি যোগ",
    additionText: "নির্বাচিত বিট-প্রস্থে উভয় রেজিস্টারের বাইনারি উপস্থাপন যোগ করুন।",
    step3Text: "দ্বিতীয় অপারেন্ডের বিপরীত মান নিয়ে বিয়োগকে যোগে রূপান্তর করা হয়েছে, এরপর কার্যকর অপারেন্ড দুটি যোগ করা হয়েছে।",
    step4: "০৪ / চিহ্ন, ক্যারি ও ওভারফ্লো",
    step5: "০৫ / চূড়ান্ত উত্তর",
    one: "১ম মান",
    two: "২য় মান",
    positiveUntouched: "ধনাত্মক অপারেন্ডের সাধারণ বাইনারি উপস্থাপন অপরিবর্তিত থাকে।",
    noConversion: "কার্যকর উভয় অপারেন্ড ধনাত্মক হওয়ায় কোনো পরিপূরক প্রয়োজন নেই।",
    zeroSubtrahend: "দ্বিতীয় সংখ্যাটি শূন্য, তাই এর দুইয়ের পরিপূরকও শূন্য।",
    oneComplement: "১-এর পরিপূরক",
    addOne: "+ ১",
    discardedCarry: "বহির্গত ক্যারি ১; নির্দিষ্ট বিট-প্রস্থের রেজিস্টার থেকে এটি পরিত্যাগ করা হলো।",
    signBit: "চিহ্ন বিট (সর্বাধিক তাৎপর্যপূর্ণ বিট)",
    positive: "০ — রেজিস্টারের ফল ধনাত্মক।",
    negative: "১ — রেজিস্টারের ফল ঋণাত্মক।",
    resultNegativeComplement: "ফলাফল নেগেটিভ হওয়ায় আবার দুই এর পরিপূরক করতে হয়েছে।",
    overflow: "ওভারফ্লো ঘটেছে",
    noOverflow: "কোনো চিহ্নযুক্ত ওভারফ্লো ঘটেনি।",
    overflowNote: "সঠিক গাণিতিক ফল এই রেজিস্টারের চিহ্নযুক্ত সীমার বাইরে। সংরক্ষিত বিটগুলো আবর্তিত হয়ে নিচের রেজিস্টার মান নির্দেশ করে।",
    registerValue: "রেজিস্টারে উপস্থাপিত চিহ্নযুক্ত মান",
    exactResult: "সঠিক গাণিতিক ফল",
    binary: "বাইনারি (রেজিস্টার বিট)",
    decimal: "দশমিক",
    octal: "অক্টাল",
    hexadecimal: "হেক্সাডেসিমাল",
    emptyLabel: "গণনার জন্য প্রস্তুত",
    footer: "গণনায় নির্দিষ্ট বিট-প্রস্থের দুইয়ের পরিপূরক পদ্ধতি ব্যবহৃত হয়।",
  },
} as const;

const BASE_OPTIONS: { value: NumberBase; label: string }[] = [
  { value: 2, label: "Binary · 2" },
  { value: 8, label: "Octal · 8" },
  { value: 10, label: "Decimal · 10" },
  { value: 16, label: "Hexadecimal · 16" },
];

function baseLabel(base: NumberBase, language: Language) {
  if (language === "en") return BASE_OPTIONS.find((option) => option.value === base)?.label ?? String(base);
  const labels: Record<NumberBase, string> = {
    2: "বাইনারি · ২",
    8: "অক্টাল · ৮",
    10: "দশমিক · ১০",
    16: "হেক্সাডেসিমাল · ১৬",
  };
  return labels[base];
}

function groupBits(bits: string) {
  return bits.replace(/\B(?=(\d{4})+(?!\d))/g, " ");
}

function toBengaliDigits(value: string) {
  return value.replace(/\d/g, (digit) => "০১২৩৪৫৬৭৮৯"[Number(digit)]);
}

function displayNumber(value: bigint, language: Language) {
  const text = value.toString();
  return language === "bn" ? toBengaliDigits(text) : text;
}

function displayBaseValue(value: bigint, base: NumberBase, language: Language) {
  const text = formatInBase(value, base);
  return language === "bn" ? toBengaliDigits(text) : text;
}

function formatSignedValue(value: bigint, base: NumberBase, language: Language) {
  const sign = value < 0n ? "−" : "+";
  const magnitude = displayBaseValue(value < 0n ? -value : value, base, language);
  const baseText = displayNumber(BigInt(base), language);
  return (
    <span className="whitespace-nowrap">
      ({sign}{magnitude})<sub>{baseText}</sub>
    </span>
  );
}

function formatOperand(value: bigint, base: NumberBase, language: Language) {
  const sign = value < 0n ? "−" : "+";
  const rawDigits = formatInBase(value < 0n ? -value : value, base);
  const digits = language === "bn" ? toBengaliDigits(rawDigits) : rawDigits;
  const baseText = displayNumber(BigInt(base), language);
  return (
    <span>
      ({sign}{digits})<sub>{baseText}</sub>
    </span>
  );
}

function Introduction({
  result,
  operation,
  base1,
  base2,
  language,
}: {
  result: TwoComplementResult;
  operation: ArithmeticOperation;
  base1: NumberBase;
  base2: NumberBase;
  language: Language;
}) {
  const t = COPY[language];
  const first = formatOperand(result.number1, base1, language);
  const second = formatOperand(result.number2, base2, language);

  return (
    <StepCard title={t.introduction}>
      {operation === "+" ? (
        <>
          <p className="text-[13px] leading-relaxed text-ink-soft">{t.additionIntroduction}</p>
          <p className="break-words font-mono text-[14px] font-medium leading-relaxed text-ink">
            {first} + {second}
          </p>
        </>
      ) : (
        <>
          <p className="text-[13px] leading-relaxed text-ink-soft">{t.subtractionIntroduction}</p>
          <p className="break-words font-mono text-[14px] font-medium leading-relaxed text-ink">
            {first} − {second}
          </p>
          <p className="text-[13px] leading-relaxed text-ink-soft">{t.subtractionExplanation}</p>
          <p className="break-words font-mono text-[14px] font-medium leading-relaxed text-ink">
            {first} + {formatOperand(-result.number2, base2, language)}
          </p>
          <p className="text-[13px] leading-relaxed text-ink-soft">{t.continueWithModified}</p>
        </>
      )}
    </StepCard>
  );
}

function StepCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-[24px] border border-line bg-white/80 card-shadow">
      <h2 className="border-b border-line px-5 py-4 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-soft sm:px-6">
        {title}
      </h2>
      <div className="space-y-4 p-5 sm:p-6">{children}</div>
    </section>
  );
}

function Conversion({
  label,
  sourceBits,
  t,
  operandLabel,
}: {
  label?: string;
  sourceBits: string;
  t: (typeof COPY)[Language];
  operandLabel: string;
}) {
  const ones = invertBits(sourceBits);
  const twos = addOneToBits(ones);

  return (
    <div className="rounded-2xl border border-line bg-paper-soft p-4 sm:p-5">
      {label && <p className="text-[13px] font-medium text-ink">{label}</p>}
      <div className="mt-3 grid grid-cols-[minmax(104px,max-content)_12px_max-content] items-baseline justify-start gap-x-1 gap-y-2 font-mono text-[12px] leading-relaxed text-ink-soft sm:grid-cols-[minmax(144px,max-content)_16px_max-content] sm:gap-x-2 sm:text-[13px]">
        <span className="text-ink-faint">{operandLabel}</span>
        <span aria-hidden="true">:</span>
        <code className="whitespace-nowrap tracking-[0.035em] text-ink">{groupBits(sourceBits)}</code>
        <span className="text-ink-faint">{t.oneComplement}</span>
        <span aria-hidden="true">:</span>
        <code className="whitespace-nowrap tracking-[0.035em] text-ink">{groupBits(ones)}</code>
        <span className="col-start-3 justify-self-end pt-1 text-ink-soft">{t.addOne}</span>
        <span className="col-start-3 w-full border-t border-line-strong pt-1" aria-hidden="true" />
        <span className="text-ink-faint">=</span>
        <span aria-hidden="true" />
        <code className="whitespace-nowrap font-medium tracking-[0.035em] text-ink">{groupBits(twos)}</code>
      </div>
    </div>
  );
}

function conversionPrompt(
  number: bigint,
  base: NumberBase,
  language: Language,
  operand: "one" | "two",
): ReactNode {
  const signedValue = formatSignedValue(number, base, language);
  return language === "bn"
    ? <>{COPY.bn[operand]}টি {signedValue} মাইনাসের হওয়ায় দুই এর পরিপূরকে করতে হবে:</>
    : <>Since {signedValue} is negative, it must be converted using 2's complement:</>;
}

function formatError(error: unknown, language: Language) {
  const message = error instanceof Error ? error.message : "";
  if (language === "en") return message || "Unable to calculate this expression.";
  if (message.startsWith("Number 1")) return "প্রথম সংখ্যাটি সমর্থিত চিহ্নযুক্ত ১৬-বিট সীমার বাইরে।";
  if (message.startsWith("Number 2")) return "দ্বিতীয় সংখ্যাটি সমর্থিত চিহ্নযুক্ত ১৬-বিট সীমার বাইরে।";
  if (message.startsWith("Digit")) return "নির্বাচিত ভিত্তিতে একটি অকার্যকর অঙ্ক রয়েছে।";
  return "নির্বাচিত ভিত্তির উপযোগী একটি পূর্ণসংখ্যা লিখুন।";
}

function getConversionSteps(
  result: TwoComplementResult,
  operation: ArithmeticOperation,
  base1: NumberBase,
  base2: NumberBase,
  language: Language,
  t: (typeof COPY)[Language],
) {
  const steps: { key: string; label: ReactNode; bits: string; operandLabel: string }[] = [];

  if (result.number1 < 0n) {
    const label = conversionPrompt(result.number1, base1, language, "one");
    steps.push({
      key: "number1",
      label,
      bits: formatBinaryMagnitude(result.number1, result.width),
      operandLabel: t.one,
    });
  }

  const effectiveNumber2 = operation === "-" ? -result.number2 : result.number2;
  if (effectiveNumber2 < 0n) {
    steps.push({
      key: "number2",
      label: conversionPrompt(effectiveNumber2, base2, language, "two"),
      bits: formatBinaryMagnitude(effectiveNumber2, result.width),
      operandLabel: t.two,
    });
  } else if (operation === "-" && effectiveNumber2 === 0n) {
    steps.push({
      key: "zero-subtrahend",
      label: t.zeroSubtrahend,
      bits: "",
      operandLabel: t.two,
    });
  }

  if (steps.length === 0) {
    steps.push({
      key: "positive-operands",
      label: t.positiveUntouched,
      bits: "",
      operandLabel: "",
    });
  }

  return steps;
}

function CalculationSteps({
  result,
  operation,
  base1,
  base2,
  language,
}: {
  result: TwoComplementResult;
  operation: ArithmeticOperation;
  base1: NumberBase;
  base2: NumberBase;
  language: Language;
}) {
  const t = COPY[language];
  const conversionSteps = getConversionSteps(result, operation, base1, base2, language, t);
  const signBit = result.resultBits[0];
  const magnitudeBits = signBit === "1" ? addOneToBits(invertBits(result.resultBits)) : null;
  const { min, max } = signedBounds(result.width);
  const exactDecimal = displayNumber(result.exactResult, language);
  const registerDecimal = displayNumber(result.registerValue, language);
  const step1Text = t.step1Text.replace("{width}", displayNumber(BigInt(result.width), language));
  const effectiveNumber2 = operation === "-" ? -result.number2 : result.number2;
  const bothEffectiveOperandsPositive = result.number1 > 0n && effectiveNumber2 > 0n;
  const resultBits = groupBits(result.resultBits);
  const resultCarryLabel = language === "bn"
    ? `ক্যারি বিট [${displayNumber(1n, language)}]`
    : "carry bit [1]";
  const firstLabel = <>{formatSignedValue(result.number1, base1, language)} =</>;
  const secondLabel = <>{formatSignedValue(effectiveNumber2, base2, language)} = +</>;
  const sumLabel = result.registerValue >= 0n
    ? <>{formatSignedValue(result.registerValue, 10, language)} = {result.carry && resultCarryLabel}</>
    : result.carry ? `= ${resultCarryLabel}` : "=";
  const magnitudeLabel = <>{formatSignedValue(result.registerValue, 10, language)} =</>;
  const additionRows: Array<
    { label: ReactNode; value: string } | { rule: true } | { addOne: true }
  > = [
    { label: firstLabel, value: groupBits(result.number1Bits) },
    { label: secondLabel, value: groupBits(result.addend2Bits) },
    { rule: true },
    { label: sumLabel, value: resultBits },
  ];
  if (magnitudeBits) {
    additionRows.push(
      { label: t.oneComplement, value: groupBits(invertBits(result.resultBits)) },
      { addOne: true },
      { rule: true },
      { label: magnitudeLabel, value: groupBits(magnitudeBits) },
    );
  }
  const outputRows = [
    { label: t.binary, value: groupBits(result.resultBits) },
    { label: t.decimal, value: exactDecimal },
    { label: t.octal, value: displayBaseValue(result.exactResult, 8, language) },
    { label: t.hexadecimal, value: displayBaseValue(result.exactResult, 16, language) },
  ];

  return (
    <div className="mt-7 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-[26px] font-medium text-ink">{t.result}</h2>
        <span className="rounded-full border border-line bg-white px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft">
          {displayNumber(BigInt(result.width), language)}{language === "bn" ? "-বিট রেজিস্টার" : "-bit register"}
        </span>
      </div>

      <StepCard title={t.step1}>
        <p className="text-[13px] leading-relaxed text-ink-soft">
          {bothEffectiveOperandsPositive ? t.positiveOperandsText : step1Text}
        </p>
        {[result.number1, result.number2].map((number, index) => {
          const inputLabel = index === 0 ? t.number1 : t.number2;
          const base = index === 0 ? base1 : base2;
          const value = number < 0n ? -number : number;
          return (
            <div key={inputLabel} className="flex flex-col gap-1 border-b border-line/70 pb-3 last:border-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-[13px] text-ink-soft">
                {inputLabel}:{" "}
                <strong className="font-medium text-ink">{formatOperand(value, base, language)}</strong>
              </span>
              <code className="font-mono text-[13px] font-medium tracking-[0.06em] text-ink">
                {groupBits(formatBinaryMagnitude(value, result.width))}
              </code>
            </div>
          );
        })}
      </StepCard>

      <StepCard title={t.step2}>
        {conversionSteps.map((step) => (
          <div key={step.key}>
            <p className="text-[13px] leading-relaxed text-ink-soft">{step.label}</p>
            {step.bits && (
              <div className="mt-2">
                <Conversion
                  sourceBits={step.bits}
                  t={t}
                  operandLabel={step.operandLabel}
                />
              </div>
            )}
          </div>
        ))}
        {conversionSteps.length === 1 && conversionSteps[0].key === "positive-operands" && (
          <p className="text-[12px] text-ink-faint">{t.noConversion}</p>
        )}
      </StepCard>

      <StepCard title={t.step3}>
        <p className="text-[13px] leading-relaxed text-ink-soft">
          {operation === "+" ? t.additionText : t.step3Text}
        </p>
        {magnitudeBits && (
          <p className="text-[13px] leading-relaxed text-ink-soft">{t.resultNegativeComplement}</p>
        )}
        <div className="overflow-x-auto rounded-2xl bg-[#080808]">
          <div className="inline-grid grid-cols-[max-content_max-content] items-center gap-x-4 gap-y-0.5 whitespace-pre px-4 py-5 font-mono text-[12px] leading-[1.9] tracking-[0.045em] text-white sm:px-6 sm:text-[14px]">
            {additionRows.map((row, index) => {
              if ("rule" in row) {
                return (
                  <Fragment key={`rule-${index}`}>
                    <span aria-hidden="true" />
                    <code className="text-white/80">{"─".repeat(resultBits.length)}</code>
                  </Fragment>
                );
              }
              if ("addOne" in row) {
                return (
                  <Fragment key="add-one">
                    <span aria-hidden="true" />
                    <code className="text-right">{language === "bn" ? "+ ১" : "+ 1"}</code>
                  </Fragment>
                );
              }
              return (
                <Fragment key={`row-${index}`}>
                  <span>{row.label}</span>
                  <code>{row.value}</code>
                </Fragment>
              );
            })}
          </div>
        </div>
      </StepCard>

      <StepCard title={t.step4}>
        <div className={`grid gap-3 ${result.carry ? "sm:grid-cols-2" : ""}`}>
          {result.carry && (
            <div className="rounded-xl border border-line bg-paper-soft p-4">
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">
                {language === "bn" ? "ক্যারি বিট" : "Carry bit"}
              </p>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
                {t.discardedCarry}
              </p>
            </div>
          )}
          <div className="rounded-xl border border-line bg-paper-soft p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">
              {t.signBit}: <code className="text-ink">{language === "bn" ? toBengaliDigits(signBit) : signBit}</code>
            </p>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
              {signBit === "0" ? t.positive : t.negative}
            </p>
          </div>
        </div>
        <p className="text-[13px] text-ink-soft">
          {t.registerValue}: <strong className="font-medium text-ink">{registerDecimal}</strong>
        </p>
        <div className={`rounded-xl border p-4 text-[13px] leading-relaxed ${result.overflow ? "border-[#b42318]/25 bg-[#fef3f2] text-[#8a1c13]" : "border-line bg-paper-soft text-ink-soft"}`}>
          <p className="font-medium">{result.overflow ? t.overflow : t.noOverflow}</p>
          {result.overflow && <p className="mt-1">{t.overflowNote}</p>}
          {result.overflow && (
            <p className="mt-2">
              {t.exactResult}: <strong>{exactDecimal}</strong>
              {" · "}{language === "bn" ? "রেজিস্টার সীমা" : "register range"}: {displayNumber(min, language)} to {displayNumber(max, language)}
            </p>
          )}
        </div>
      </StepCard>

      <StepCard title={t.step5}>
        <dl className="divide-y divide-line/70">
          {outputRows.map((row) => (
            <div key={row.label} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-[12px] text-ink-faint">{row.label}</dt>
              <dd className="break-all font-mono text-[14px] font-medium tracking-[0.03em] text-ink">{row.value}</dd>
            </div>
          ))}
        </dl>
        {result.overflow && (
          <p className="border-t border-line pt-3 text-[12px] leading-relaxed text-ink-faint">
            {t.registerValue}: <code className="font-mono text-ink">{registerDecimal}</code>
          </p>
        )}
      </StepCard>
    </div>
  );
}

export default function TwoComplementPage() {
  const [number1, setNumber1] = useState("1010");
  const [base1, setBase1] = useState<NumberBase>(2);
  const [operation, setOperation] = useState<ArithmeticOperation>("-");
  const [number2, setNumber2] = useState("111");
  const [base2, setBase2] = useState<NumberBase>(2);
  const [language, setLanguage] = useState<Language>("en");
  const t = COPY[language];

  useEffect(() => {
    const previousLanguage = document.documentElement.lang;
    document.documentElement.lang = language;
    document.title = language === "bn"
      ? "দুইয়ের পরিপূরক গণক — Tanvir"
      : "Two’s Complement Calculator — Tanvir";
    return () => {
      document.documentElement.lang = previousLanguage || "en";
    };
  }, [language]);

  const calculation = useMemo(() => {
    try {
      return {
        result: calculateTwoComplement({ number1, base1, operation, number2, base2 }),
        error: null,
      };
    } catch (error) {
      return { result: null, error: formatError(error, language) };
    }
  }, [number1, base1, operation, number2, base2, language]);

  const decimalInputs = useMemo(() => {
    try {
      return [
        parseInteger(number1, base1),
        parseInteger(number2, base2),
      ] as const;
    } catch {
      return null;
    }
  }, [number1, base1, number2, base2]);

  const inputClassName = "mt-2 min-h-12 w-full rounded-xl border border-line-strong bg-white px-3.5 font-mono text-[17px] text-ink outline-none transition focus:border-ink focus:ring-2 focus:ring-ink/10";
  const selectClassName = "mt-2 min-h-12 w-full rounded-xl border border-line-strong bg-white px-3 font-sans text-[13px] text-ink outline-none transition focus:border-ink focus:ring-2 focus:ring-ink/10";

  return (
    <div className="page-enter min-h-screen">
      <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[82px] max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label={`${site.name} — ${language === "bn" ? "হোম" : "home"}`} className="group flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-white card-shadow transition-colors group-hover:border-ink/40">
              <span className="relative -mt-1 font-serif text-[22px] font-medium italic leading-none text-ink">
                t<span>.</span>
              </span>
            </span>
            <span className="hidden sm:block">
              <span className="block font-serif text-[18px] font-medium leading-tight text-ink">{site.name}</span>
              <span className="mt-0.5 block font-mono text-[8px] uppercase tracking-[0.2em] text-ink-faint">{t.developer}</span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/boolean-lab"
              className="hidden items-center gap-2 rounded-full border border-line bg-white/70 px-3.5 py-2 font-mono text-[9px] font-medium uppercase tracking-[0.13em] text-ink-soft transition-colors hover:border-line-strong hover:bg-white hover:text-ink sm:inline-flex"
            >
              {t.booleanLab} <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-full border border-line bg-white/70 px-3.5 py-2 font-mono text-[9px] font-medium uppercase tracking-[0.13em] text-ink-soft transition-colors hover:border-line-strong hover:bg-white hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {language === "bn" ? "হোম" : "Home"}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-20 sm:px-6 lg:px-8">
        <section className="pb-7 pt-9 sm:pb-9 sm:pt-12">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[9px] uppercase tracking-[0.16em] text-ink-faint">
            <Link to="/" className="transition-colors hover:text-ink">{language === "bn" ? "হোম" : "Home"}</Link>
            <span aria-hidden="true">/</span>
            <span>{language === "bn" ? "ডিজিটাল লজিক" : "Digital logic"}</span>
          </div>
          <div className="mt-5 flex flex-wrap items-end justify-between gap-5">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-line bg-paper-deep px-3 py-1 font-mono text-[9px] font-medium uppercase tracking-[0.16em] text-ink-soft">
                <Binary className="h-3 w-3" aria-hidden="true" />
                {t.tool}
              </div>
              <h1 className="mt-4 font-serif text-[clamp(2.6rem,7vw,4.5rem)] font-medium leading-[0.98] tracking-[-0.045em] text-ink">
                {t.title}
              </h1>
              <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-ink-soft sm:text-[15px]">{t.subtitle}</p>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-ink-faint">
              <CheckCircle2 className="h-4 w-4 text-verified" aria-hidden="true" />
              {language === "bn" ? "সর্বোচ্চ ১৬-বিট চিহ্নযুক্ত রেজিস্টার" : "Up to a 16-bit signed register"}
            </div>
          </div>
        </section>

        <section className="rounded-[26px] border border-line bg-white/85 p-4 card-shadow sm:p-6" aria-label={t.result}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-[11px] font-medium text-ink-soft">
              {t.number1}
              <input
                type="text"
                inputMode="text"
                autoComplete="off"
                value={number1}
                onChange={(event) => setNumber1(event.target.value)}
                className={inputClassName}
                aria-label={t.number1}
                spellCheck={false}
              />
            </label>
            <label className="block text-[11px] font-medium text-ink-soft">
              {t.base} — {t.number1}
              <select value={base1} onChange={(event) => setBase1(Number(event.target.value) as NumberBase)} className={selectClassName}>
                {BASE_OPTIONS.map((base) => <option key={base.value} value={base.value}>{baseLabel(base.value, language)}</option>)}
              </select>
            </label>
            <label className="block text-[11px] font-medium text-ink-soft">
              {t.number2}
              <input
                type="text"
                inputMode="text"
                autoComplete="off"
                value={number2}
                onChange={(event) => setNumber2(event.target.value)}
                className={inputClassName}
                aria-label={t.number2}
                spellCheck={false}
              />
            </label>
            <label className="block text-[11px] font-medium text-ink-soft">
              {t.base} — {t.number2}
              <select value={base2} onChange={(event) => setBase2(Number(event.target.value) as NumberBase)} className={selectClassName}>
                {BASE_OPTIONS.map((base) => <option key={base.value} value={base.value}>{baseLabel(base.value, language)}</option>)}
              </select>
            </label>
            <label className="block text-[11px] font-medium text-ink-soft">
              {t.operation}
              <select value={operation} onChange={(event) => setOperation(event.target.value as ArithmeticOperation)} className={selectClassName}>
                <option value="+">{t.addition}</option>
                <option value="-">{t.subtraction}</option>
              </select>
            </label>
            <label className="block text-[11px] font-medium text-ink-soft">
              {t.language}
              <select value={language} onChange={(event) => setLanguage(event.target.value as Language)} className={selectClassName}>
                <option value="en">{t.english}</option>
                <option value="bn">{t.bengali}</option>
              </select>
            </label>
          </div>
          {decimalInputs && (
            <p className="mt-4 flex items-center gap-2 border-t border-line pt-4 text-[11px] text-ink-faint">
              <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
              {t.number1}: {displayNumber(decimalInputs[0], language)} ({t.base} {displayNumber(10n, language)})
              <span aria-hidden="true">·</span>
              {t.number2}: {displayNumber(decimalInputs[1], language)} ({t.base} {displayNumber(10n, language)})
            </p>
          )}
        </section>

        {calculation.error ? (
          <div role="alert" className="mt-5 rounded-2xl border border-[#b42318]/25 bg-[#fef3f2] px-4 py-3 text-[13px] leading-relaxed text-[#8a1c13]">
            {calculation.error}
          </div>
        ) : calculation.result ? (
          <>
            <div className="mt-5">
              <Introduction
                result={calculation.result}
                operation={operation}
                base1={base1}
                base2={base2}
                language={language}
              />
            </div>
            <CalculationSteps
              result={calculation.result}
              operation={operation}
              base1={base1}
              base2={base2}
              language={language}
            />
          </>
        ) : (
          <p className="mt-6 text-[13px] text-ink-faint">{t.emptyLabel}</p>
        )}

        <footer className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-line/80 py-6 text-center sm:flex-row sm:text-left">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">{t.footer}</p>
          <Link to="/boolean-lab" className="inline-flex items-center gap-1.5 text-[11px] text-ink-soft transition-colors hover:text-ink">
            {t.booleanLab}
            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </footer>
      </main>
    </div>
  );
}
