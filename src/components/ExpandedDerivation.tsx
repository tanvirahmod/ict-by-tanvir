import { Check, Copy } from "lucide-react";
import type { SimplificationResult } from "../lib/simplify";
import { FunctionLine } from "./FunctionLine";

interface ExpandedDerivationProps {
  result: SimplificationResult;
  copied: boolean;
  onCopy: (text: string) => void;
}

export function ExpandedDerivation({
  result,
  copied,
  onCopy,
}: ExpandedDerivationProps) {
  return (
    <section className="overflow-hidden rounded-[28px] border border-line bg-white/85 card-shadow">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line px-5 py-5 sm:px-6">
        <div className="flex items-start gap-4">
          <span className="mt-0.5 font-mono text-[11px] font-medium tracking-[0.18em] text-accent">
            02
          </span>
          <div>
            <h2 className="font-serif text-[22px] font-medium leading-tight tracking-[-0.01em] text-ink">
              Expanded derivation
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-faint">
              An alternate route that makes De Morgan&apos;s law and each expansion visible.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onCopy(result.alternateDerivation.join("\n"))}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper-soft px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft transition-colors hover:border-line-strong hover:bg-white hover:text-ink"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-verified" aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {copied ? "Copied" : "Copy chain"}
        </button>
      </div>

      <ol className="m-3 overflow-hidden rounded-2xl border border-line/80 bg-paper-soft/65 sm:m-4">
        {result.alternateDerivation.map((line, index) => {
          const isFinal = index === result.alternateDerivation.length - 1;
          return (
            <li
              key={`${index}-${line}`}
              className={`flex items-start gap-3 px-3 py-2 sm:gap-4 sm:px-4 ${
                index > 0 ? "border-t border-line/60" : ""
              } ${isFinal ? "bg-verified-soft/80" : ""}`}
            >
              <span
                className={`mt-1 w-6 shrink-0 font-mono text-[9px] tabular-nums ${
                  isFinal ? "text-verified" : "text-ink-faint/70"
                }`}
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <FunctionLine
                variables={result.variables}
                expr={result.alternateDerivationExpressions[index]}
                showParameters={false}
                className={`min-w-0 flex-1 overflow-x-auto py-0.5 font-mono text-[12px] leading-relaxed sm:text-[13px] ${
                  isFinal ? "text-verified" : "text-ink"
                }`}
                exprClassName={isFinal ? "text-verified" : ""}
                preserveAndGroups={index === 1}
                sourceText={index === 0 ? result.input : undefined}
              />
            </li>
          );
        })}
      </ol>
    </section>
  );
}
