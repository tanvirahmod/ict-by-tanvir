import { useMemo, useState } from "react";
import { ArrowLeft, ArrowUpRight, Minus, Plus } from "lucide-react";
import { Link } from "../lib/router";
import { BASES, type BaseKey } from "../lib/numberSystem";
import {
  addNumberSystemOperands,
  subtractNumberSystemOperands,
  type AdditionOperand,
} from "../lib/numberSystemAddition";
import { site } from "../site";

const BASE_OPTIONS: { key: BaseKey; label: string }[] = [
  { key: "bin", label: "Binary (base 2)" },
  { key: "oct", label: "Octal (base 8)" },
  { key: "dec", label: "Decimal (base 10)" },
  { key: "hex", label: "Hexadecimal (base 16)" },
];

const INITIAL_OPERANDS: AdditionOperand[] = [
  { value: "101.1", base: "bin" },
  { value: "10.25", base: "dec" },
];

function baseName(base: BaseKey) {
  return BASE_OPTIONS.find((option) => option.key === base)?.label ?? base;
}

export default function NumberSystemAdditionPage({
  operation = "addition",
}: {
  operation?: "addition" | "subtraction";
}) {
  const isSubtraction = operation === "subtraction";
  const [operands, setOperands] = useState<AdditionOperand[]>(INITIAL_OPERANDS);
  const [resultBase, setResultBase] = useState<BaseKey>("dec");
  const result = useMemo(
    () => isSubtraction
      ? subtractNumberSystemOperands(operands, resultBase)
      : addNumberSystemOperands(operands, resultBase),
    [isSubtraction, operands, resultBase],
  );
  const hasInput = operands.some((operand) => operand.value.trim() !== "");

  function updateCount(count: number) {
    setOperands((current) => Array.from({ length: count }, (_, index) =>
      current[index] ?? { value: "", base: "dec" }));
  }

  function updateOperand(index: number, patch: Partial<AdditionOperand>) {
    setOperands((current) => current.map((operand, operandIndex) =>
      operandIndex === index ? { ...operand, ...patch } : operand));
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link to="/ict-apps" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-slate-950">
            <ArrowLeft className="size-4" aria-hidden="true" />
            All ICT apps
          </Link>
          <Link to="/" className="text-sm font-bold tracking-tight text-slate-900">
            {site.name}<ArrowUpRight className="ml-1 inline size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <section className="overflow-hidden rounded-3xl bg-slate-950 px-5 py-8 text-white shadow-xl shadow-slate-900/10 sm:px-9 sm:py-10">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-sky-300">
            Number systems · {isSubtraction ? "Subtraction" : "Addition"}
          </p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Number System {isSubtraction ? "Subtraction" : "Addition"}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">
            {isSubtraction ? "Subtract numbers" : "Add numbers"} written in different number systems. Choose a base for each number and a base for the answer. Fractional values are supported.
          </p>
        </section>

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7" aria-labelledby="addition-options">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id="addition-options" className="text-lg font-bold">
                Set up your {isSubtraction ? "subtraction" : "addition"}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Choose how many numbers to {isSubtraction ? "subtract" : "add"}, then set each number’s base.
                {isSubtraction && " Numbers are subtracted from left to right."}
              </p>
            </div>
            <label className="grid gap-1.5 text-sm font-semibold text-slate-700">
              How many numbers?
              <select
                value={operands.length}
                onChange={(event) => updateCount(Number(event.target.value))}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-950 outline-none transition focus:border-sky-600 focus:ring-2 focus:ring-sky-100"
              >
                {Array.from({ length: 7 }, (_, index) => index + 2).map((count) => (
                  <option key={count} value={count}>{count} numbers</option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {operands.map((operand, index) => (
              <div key={index} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <label className="grid gap-1.5 text-sm font-semibold text-slate-700">
                  Number {index + 1} — number system
                  <select
                    value={operand.base}
                    onChange={(event) => updateOperand(index, { base: event.target.value as BaseKey })}
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-950 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100"
                  >
                    {BASE_OPTIONS.map((option) => (
                      <option key={option.key} value={option.key}>{option.label}</option>
                    ))}
                  </select>
                </label>
                <label className="mt-3 grid gap-1.5 text-sm font-semibold text-slate-700">
                  Number {index + 1}
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={operand.base === "hex" ? "e.g. A.F" : "Enter a value, e.g. 10.1"}
                    value={operand.value}
                    onChange={(event) => updateOperand(index, { value: event.target.value })}
                    className="min-h-12 rounded-xl border border-slate-300 bg-white px-3 font-mono text-lg text-slate-950 outline-none placeholder:font-sans placeholder:text-sm placeholder:text-slate-400 focus:border-sky-600 focus:ring-2 focus:ring-sky-100"
                    aria-label={`Number ${index + 1} in ${baseName(operand.base)}`}
                  />
                </label>
              </div>
            ))}
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <label className="grid gap-1.5 text-sm font-semibold text-slate-700">
              Answer number system
              <select
                value={resultBase}
                onChange={(event) => setResultBase(event.target.value as BaseKey)}
                className="min-h-12 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-950 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100"
              >
                {BASE_OPTIONS.map((option) => (
                  <option key={option.key} value={option.key}>{option.label}</option>
                ))}
              </select>
            </label>
            <div
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-sky-50 px-5 font-mono text-xl font-bold text-sky-800"
              aria-label={isSubtraction ? "Subtraction operation" : "Addition operation"}
            >
              {isSubtraction ? <Minus className="size-5" aria-hidden="true" /> : <Plus className="size-5" aria-hidden="true" />}
              {isSubtraction ? "Subtract" : "Add"}
            </div>
          </div>
        </section>

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7" aria-live="polite">
          <h2 className="text-lg font-bold">{isSubtraction ? "Difference" : "Sum"}</h2>
          {!hasInput ? (
            <p className="mt-3 text-sm text-slate-600">Enter numbers above to see their sum.</p>
          ) : !result.valid ? (
            <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
              {result.errorIndex !== undefined
                ? `Number ${result.errorIndex + 1} is not valid in ${baseName(operands[result.errorIndex].base)}. Check its digits and try again.`
                : `Enter at least two valid numbers to calculate a ${isSubtraction ? "difference" : "sum"}.`}
            </p>
          ) : (
            <>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {operands.map((operand, index) => (
                  <span key={index} className="inline-flex items-baseline gap-1 rounded-lg bg-slate-100 px-3 py-2 font-mono text-base font-semibold text-slate-800">
                    ({operand.value.trim()})<sub>{BASES[operand.base]}</sub>
                    {index < operands.length - 1 && (
                      <span className="ml-2 text-slate-500">{isSubtraction ? "−" : "+"}</span>
                    )}
                  </span>
                ))}
                <span className="px-1 text-xl font-bold text-slate-400">=</span>
                <span className="inline-flex items-baseline rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 font-mono text-xl font-extrabold text-sky-900">
                  ({result.formattedResult})<sub>{BASES[resultBase]}</sub>
                </span>
              </div>
              <p className="mt-4 text-sm leading-6 text-slate-600">
                {isSubtraction
                  ? "Operands are interpreted in their selected number systems and subtracted from left to right as exact rational values."
                  : "Each operand is interpreted in its selected number system and added as an exact rational value."}{" "}
                The result is expressed in {baseName(resultBase)}.
              </p>
              {result.isExactDisplay === false && (
                <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
                  This answer is truncated after 16 fractional digits because its expansion does not terminate in the selected number system.
                </p>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}

export function NumberSystemSubtractionPage() {
  return <NumberSystemAdditionPage operation="subtraction" />;
}
