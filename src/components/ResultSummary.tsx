import { Check, ChevronDown, Copy, ShieldCheck, Table2 } from "lucide-react";
import type { SimplificationResult } from "../lib/simplify";
import { FunctionLine } from "./FunctionLine";

interface ResultSummaryProps {
  result: SimplificationResult;
  copied: boolean;
  showTruthTable: boolean;
  onCopy: () => void;
  onToggleTruthTable: () => void;
}

export function ResultSummary({
  result,
  copied,
  showTruthTable,
  onCopy,
  onToggleTruthTable,
}: ResultSummaryProps) {
  const isConstant = result.final.type === "const";

  const stats = [
    { label: "Literals", value: String(result.literalCount) },
    { label: isConstant ? "Form" : "Products", value: isConstant ? "constant" : String(result.termCount) },
    { label: "Variables", value: String(result.variables.length) },
    { label: "1-minterms", value: String(result.minterms.length) },
  ];

  return (
    <section className="on-dark relative overflow-hidden rounded-[28px] bg-ink text-white result-glow">
      <div
        className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-white/10 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-32 -left-20 h-64 w-64 rounded-full bg-white/5 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        aria-hidden="true"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
          maskImage: "radial-gradient(60% 80% at 50% 0%, black, transparent)",
        }}
      />

      <div className="relative p-5 sm:p-7 lg:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-[9.5px] font-medium uppercase tracking-[0.2em] text-white/45">
              {isConstant ? "Constant function" : "Minimal sum of products"}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 font-mono text-[8.5px] font-medium uppercase tracking-[0.12em] text-white/85">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              {result.exactMinimum ? "Exact minimum · verified" : "Minimal cover · verified"}
            </span>
          </div>
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-white/35">
            {result.truthTable.length} assignments checked
          </span>
        </div>

        <div className="mt-5 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 flex-1">
            <FunctionLine
              variables={result.variables}
              expr={result.final}
              showParameters={false}
              className="text-[27px] leading-[1.35] text-white sm:text-[36px] lg:text-[40px]"
            />
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onCopy}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink transition-colors hover:bg-paper-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
            >
              {copied ? (
                <Check className="h-4 w-4 text-verified" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              {copied ? "Copied" : "Copy result"}
            </button>

            <button
              type="button"
              onClick={onToggleTruthTable}
              aria-expanded={showTruthTable}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-white/75 transition-colors hover:border-white/25 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <Table2 className="h-4 w-4" aria-hidden="true" />
              Truth table
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${showTruthTable ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/10 sm:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="bg-ink px-4 py-3">
              <div className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-white/40">
                {stat.label}
              </div>
              <div className="mt-0.5 font-serif text-[20px] leading-tight text-white/90">
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
