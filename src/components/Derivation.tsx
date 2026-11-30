import { Check, Copy } from "lucide-react";
import { exprKey, exprToText } from "../lib/ast";
import type { SimplificationResult } from "../lib/simplify";
import { FunctionLine } from "./FunctionLine";

interface DerivationProps {
  result: SimplificationResult;
  copied: boolean;
  onCopy: (text: string) => void;
}

export function derivationLines(result: SimplificationResult) {
  const lines = [result.initial, ...result.steps.map((step) => step.after)];
  const last = lines[lines.length - 1];
  if (!last) return [result.final];
  if (exprKey(last) === exprKey(result.final)) {
    lines[lines.length - 1] = result.final;
  } else {
    lines.push(result.final);
  }
  return lines;
}

export function derivationText(result: SimplificationResult): string {
  const lines = derivationLines(result);
  const signature = result.variables.length
    ? `F(${result.variables.join(", ")})`
    : "F";
  return lines
    .map((expr, index) => `${index === 0 ? signature : "F"} = ${exprToText(expr)}`)
    .join("\n");
}

export function Derivation({ result, copied, onCopy }: DerivationProps) {
  const lines = derivationLines(result);

  return (
    <section className="overflow-hidden rounded-[28px] border border-line bg-white/85 card-shadow">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line px-5 py-5 sm:px-6">
        <div className="flex items-start gap-4">
          <span className="mt-0.5 font-mono text-[11px] font-medium tracking-[0.18em] text-accent">
            01
          </span>
          <div>
            <h2 className="font-serif text-[22px] font-medium leading-tight tracking-[-0.01em] text-ink">
              Clean derivation
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-faint">
              The unbroken algebraic chain, from the original function to its minimum form.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onCopy(derivationText(result))}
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

      <div className="p-3 sm:p-4">
        <ol className="overflow-hidden rounded-2xl border border-line/80 bg-paper-soft/65">
          {lines.map((expr, index) => {
            const isFinal = index === lines.length - 1 && lines.length > 1;
            return (
              <li
                key={`${index}-${exprToText(expr)}`}
                className={`group flex items-start gap-3 px-3 py-1.5 transition-colors sm:gap-4 sm:px-4 ${
                  index > 0 ? "border-t border-line/60" : ""
                } ${isFinal ? "bg-verified-soft/80" : "hover:bg-white/55"}`}
              >
                <span
                  className={`mt-[0.72rem] w-6 shrink-0 font-mono text-[9px] tabular-nums ${
                    isFinal ? "text-verified" : "text-ink-faint/70"
                  }`}
                >
                  {String(index + 1).padStart(2, "0")}
                </span>

                <div className="min-w-0 flex-1 py-1">
                  <FunctionLine
                    variables={result.variables}
                    expr={expr}
                    showParameters={index === 0}
                    exprClassName={isFinal ? "text-verified" : ""}
                  />
                </div>

                {isFinal && (
                  <span className="mt-[0.62rem] shrink-0 rounded-full border border-verified/20 bg-white px-2 py-0.5 font-mono text-[8px] font-medium uppercase tracking-[0.12em] text-verified">
                    Minimal
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
