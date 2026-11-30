import { useMemo, useState } from "react";
import { Fragment } from "react";
import {
  EXPLANATION_COPY,
  generateNumberSystemExplanations,
  type ExplanationLanguage,
} from "../lib/numberSystemExplanation";
import { BASES, type BaseKey, type ConversionResult } from "../lib/numberSystem";

const LANGUAGES: { id: ExplanationLanguage; label: string }[] = [
  { id: "bn", label: "বাংলা" },
  { id: "en", label: "English" },
];

function PowerText({ text }: { text: string }) {
  const parts = text.split(/([A-Za-z0-9]+)\^(-?\d+)/g);
  if (parts.length === 1) return <>{text}</>;

  return (
    <>
      {parts.map((part, index) => {
        if (index % 3 === 0) return <Fragment key={index}>{part}</Fragment>;
        if (index % 3 === 1) return <Fragment key={index}>{part}</Fragment>;
        return (
          <sup key={index} className="ml-px align-super text-[0.72em]">
            {part}
          </sup>
        );
      })}
    </>
  );
}

function MappingLine({ line }: { line: string }) {
  const matches = Array.from(line.matchAll(/([01]+)₂\s*=\s*([0-9A-F]+)/g));
  if (matches.length === 0) return null;

  return (
    <div className="mt-1 flex flex-wrap items-start gap-2" dir="ltr">
      {matches.map((match, index) => (
        <div key={`${match[1]}-${index}`} className="flex min-w-14 flex-col items-center">
          <code className="rounded-md bg-slate-100 px-2 py-1 font-mono text-base font-bold text-slate-900">
            ({match[1]})<sub>2</sub>
          </code>
          <span className="my-1 h-3 w-px bg-sky-500" />
          <code className="rounded-md border border-sky-200 bg-sky-50 px-2 py-1 font-mono text-base font-bold text-sky-800">
            ({match[2]})
          </code>
        </div>
      ))}
    </div>
  );
}

function SourceBinaryMappingLine({ line }: { line: string }) {
  const match = line.match(/^(.+?)(₁₆|₈)\s*(?:\(([^)]+)\))?\s*→\s*([01]+)₂$/);
  if (!match) return null;

  const [, digit, base, decimalValue, binary] = match;
  const sourceBase = base === "₁₆" ? 16 : 8;
  const sourceValue = decimalValue ? Number(decimalValue) : Number.parseInt(digit.trim(), sourceBase);
  const naturalWidthBinary = sourceValue.toString(2);
  const addedZeroCount = Math.max(0, binary.length - naturalWidthBinary.length);
  return (
    <div className="mt-1 inline-flex items-center gap-3 align-top" dir="ltr">
      <div className="flex min-w-14 flex-col items-center">
        <code className="rounded-md bg-slate-100 px-2 py-1 font-mono text-base font-bold text-slate-900">
          ({digit.trim()})<sub>{base === "₁₆" ? "16" : "8"}</sub>
        </code>
        <span className="my-1 h-3 w-px bg-sky-500" />
        <code className="rounded-md border border-sky-200 bg-sky-50 px-2 py-1 font-mono text-base font-bold text-sky-800">
          (
          {addedZeroCount > 0 ? (
            <>
              <span className="rounded-sm bg-rose-100 text-rose-700">{binary.slice(0, addedZeroCount)}</span>
              {binary.slice(addedZeroCount)}
            </>
          ) : binary}
          )<sub>2</sub>
        </code>
        {addedZeroCount > 0 && (
          <span className="mt-1 whitespace-nowrap text-[11px] font-semibold text-rose-600">
            +{addedZeroCount} zero{addedZeroCount === 1 ? "" : "s"}
          </span>
        )}
        {decimalValue && (
          <code className="mt-1 text-xs font-semibold text-slate-500" dir="ltr">
            ({decimalValue})
          </code>
        )}
      </div>
    </div>
  );
}

function VisualMappingGrid({
  groups,
  padding,
  paddingSide,
  target,
  original,
}: {
  groups: string[];
  padding: number;
  paddingSide: "left" | "right";
  target: "oct" | "hex";
  original: string;
}) {
  return (
    <div className="mt-2 flex flex-wrap items-start gap-3" dir="ltr">
      {groups.map((group, index) => {
        let value = 0;
        for (const bit of group) value = value * 2 + (bit === "1" ? 1 : 0);
        const digit = value.toString(16).toUpperCase();
        const paddedLeft = paddingSide === "left" && index === 0;
        const paddedRight = paddingSide === "right" && original.length > 0 && index === groups.length - 1;
        const effectivePadding = padding > 0
          ? Math.min(padding, (paddedRight ? group.length : 0) || group.length)
          : 0;

        return (
          <div key={`${group}-${index}`} className="flex min-w-14 flex-col items-center">
            <code className="rounded-md bg-slate-100 px-2 py-1 font-mono text-base font-bold text-slate-900">
              (
              {paddingSide === "left" && paddedLeft
                ? (
                  <>
                    <span className="rounded-sm bg-rose-100 text-rose-700">{group.slice(0, effectivePadding)}</span>
                    {group.slice(effectivePadding)}
                  </>
                )
                : paddingSide === "right" && paddedRight
                  ? (
                    <>
                      {group.slice(0, Math.max(0, group.length - effectivePadding))}
                      {effectivePadding > 0 && (
                        <span className="rounded-sm bg-rose-100 text-rose-700">
                          {group.slice(-effectivePadding)}
                        </span>
                      )}
                    </>
                  )
                  : group}
              )<sub>2</sub>
            </code>
            <span className="my-1 h-3 w-px bg-sky-500" />
            <code className="rounded-md border border-sky-200 bg-sky-50 px-2 py-1 font-mono text-base font-bold text-sky-800">
              ({target === "oct" ? value : digit})
            </code>
            {effectivePadding > 0 && ((paddedLeft) || paddedRight) && (
              <span className="mt-1 whitespace-nowrap text-[11px] font-semibold text-rose-600">
                +{effectivePadding} zero{effectivePadding === 1 ? "" : "s"}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function NumberSystemExplanations({
  source,
  input,
  conversion,
}: {
  source: BaseKey;
  input: string;
  conversion: ConversionResult | null;
}) {
  const [language, setLanguage] = useState<ExplanationLanguage>("en");
  const copy = EXPLANATION_COPY[language];
  const explanations = useMemo(
    () => conversion?.valid
      ? generateNumberSystemExplanations(source, input, language, conversion)
      : [],
    [source, input, language, conversion],
  );
  const isEmpty = input.trim() === "";

  return (
    <section className="mt-10 border-t border-slate-200 pt-8" aria-labelledby="conversion-explanation-title">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="conversion-explanation-title" className="text-2xl font-extrabold tracking-tight text-slate-950">
            {copy.title}
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600 sm:text-base">{copy.subtitle}</p>
        </div>
        <div className="shrink-0">
          <span className="mb-2 block text-sm font-semibold text-slate-700">{copy.language}</span>
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1" role="group" aria-label={copy.language}>
            {LANGUAGES.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={language === id}
                onClick={() => setLanguage(id)}
                className={`min-h-10 rounded-lg px-4 text-sm font-semibold transition ${
                  language === id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {isEmpty ? (
        <p className="mt-6 rounded-xl border border-slate-200 bg-white px-4 py-4 text-sm leading-6 text-slate-600">
          {copy.empty}
        </p>
      ) : !conversion?.valid ? (
        <p className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm leading-6 text-rose-800">
          {copy.invalid}
        </p>
      ) : (
        <div className="mt-6 space-y-4">
          {explanations.map((explanation) => (
            <article key={explanation.target} className="card rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h3 className="text-lg font-bold text-slate-950 sm:text-xl">{explanation.title}</h3>
              <p className="mt-3 text-sm font-semibold text-slate-600">
                {copy.input}:{" "}
                <code className="font-mono text-slate-900" dir="ltr">
                  ({input.trim().replace(/\s+/g, "")})<sub>{BASES[source]}</sub>
                </code>
              </p>

              <div className="mt-5 space-y-5">
                {explanation.steps.map((step, index) => (
                  <section key={`${step.heading}-${index}`} aria-label={step.heading}>
                    <h4 className="flex items-start gap-2 text-sm font-bold text-slate-800 sm:text-base">
                      {step.number !== undefined && (
                        <span className="mt-0.5 font-mono text-xs text-slate-400">{String(step.number).padStart(2, "0")}</span>
                      )}
                      <PowerText text={step.heading} />
                    </h4>
                    <ul className="mt-2 space-y-1.5 border-l border-slate-200 pl-4">
                      {step.lines.map((line, lineIndex) => (
                        <li
                          key={`${lineIndex}-${line}`}
                          className={`break-words text-sm leading-6 text-slate-600 sm:text-base ${
                            line.match(/[₁₆₈].*→\s*[01]+₂$/) ? "mr-3 inline-block align-top" : ""
                          }`}
                          dir="auto"
                        >
                          {step.mapping && (
                            line.match(/(?:[01]+)₂\s*=/)
                            || line === copy.integerMappings
                            || line === copy.fractionalMappings
                          ) ? null : line.match(/(?:[01]+)₂\s*=/) ? (
                            <div>
                              <MappingLine line={line} />
                            </div>
                          ) : line.match(/[₁₆₈].*→\s*[01]+₂$/) ? (
                            <div>
                              <SourceBinaryMappingLine line={line} />
                            </div>
                          ) : (
                            <PowerText text={line} />
                          )}
                        </li>
                      ))}
                    </ul>
                    {step.mapping && (
                      <div className="mt-3 border-l border-slate-200 pl-4">
                        <p className="text-sm font-bold text-slate-700">{copy.integerMappings}</p>
                        <VisualMappingGrid
                          groups={step.mapping.integerGroups}
                          padding={step.mapping.integerPadding}
                          paddingSide="left"
                          target={explanation.target as "oct" | "hex"}
                          original={step.mapping.integerOriginal}
                        />
                        {step.mapping.fractionalGroups.length > 0 && (
                          <>
                            <p className="mt-3 text-sm font-bold text-slate-700">{copy.fractionalMappings}</p>
                            <VisualMappingGrid
                              groups={step.mapping.fractionalGroups}
                              padding={step.mapping.fractionalPadding}
                              paddingSide="right"
                              target={explanation.target as "oct" | "hex"}
                              original={step.mapping.fractionalOriginal}
                            />
                          </>
                        )}
                      </div>
                    )}
                  </section>
                ))}
              </div>

              {explanation.precisionNote && (
                <p className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm leading-6 text-amber-900">
                  {explanation.precisionNote}
                </p>
              )}

              <div className="mt-5 flex flex-wrap items-baseline gap-x-2 gap-y-1 border-t border-slate-200 pt-4">
                <span className="text-sm font-bold text-slate-700">
                  {explanation.groupedValue ? copy.groupedFinal : copy.final}:
                </span>
                <code className="break-all font-mono text-lg font-bold text-slate-950" dir="ltr">
                  ({explanation.displayValue})<sub>{BASES[explanation.target]}</sub>
                </code>
              </div>
              {explanation.groupedValue && explanation.finalValue !== explanation.displayValue && (
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {copy.converterValue}:{" "}
                  <code className="font-mono text-slate-900" dir="ltr">
                    ({explanation.finalValue})<sub>{BASES[explanation.target]}</sub>
                  </code>
                  {explanation.normalizationNote && <span className="block">{explanation.normalizationNote}</span>}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
