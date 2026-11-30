import type { DerivationStep, SimplificationResult, StepKind } from "../lib/simplify";
import { FunctionLine } from "./FunctionLine";

const LAW_STYLES: Record<StepKind, string> = {
  expand: "border-line-strong bg-paper-deep text-ink-soft",
  simplify: "border-line bg-paper-soft text-ink-soft",
  absorb: "border-line-strong bg-white text-ink-soft",
  combine: "border-line bg-paper-deep text-ink-soft",
  consensus: "border-line-strong bg-paper-soft text-ink-soft",
  order: "border-line bg-paper-deep text-ink-soft",
  cover: "border-line-strong bg-white text-ink-soft",
};

function StepCard({ step, index, final }: { step: DerivationStep; index: number; final: boolean }) {
  return (
    <li className="relative pb-7 pl-11 last:pb-0 sm:pl-12">
      <span
        className="absolute left-0 top-0 flex h-8 w-8 items-center justify-center rounded-full border border-line bg-white font-mono text-[10px] font-medium text-ink-soft shadow-[0_1px_0_rgba(23,33,43,0.03)]"
        aria-hidden="true"
      >
        {String(index + 1).padStart(2, "0")}
      </span>
      <span
        className="absolute bottom-0 left-4 top-8 w-px bg-gradient-to-b from-line to-line/30 sm:left-[1.1rem]"
        aria-hidden="true"
      />

      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1.5">
        <span
          className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[8.5px] font-medium uppercase tracking-[0.12em] ${LAW_STYLES[step.kind]}`}
        >
          {step.law}
        </span>
        <h3 className="font-serif text-[17px] font-medium leading-snug text-ink">{step.title}</h3>
      </div>

      {step.explanation && (
        <p className="mt-1.5 max-w-3xl text-[13px] leading-relaxed text-ink-soft">
          {step.explanation}
        </p>
      )}

      {step.detail && (
        <p className="mt-2 inline-block rounded-md border border-line/80 bg-paper-soft px-2 py-1 font-mono text-[10.5px] leading-relaxed text-ink-soft">
          {step.detail}
        </p>
      )}

      <div
        className={`mt-3 rounded-xl border px-3 py-1.5 sm:px-4 ${
          final
            ? "border-verified/25 bg-verified-soft/70"
            : "border-line/80 bg-paper-soft/55"
        }`}
      >
        <FunctionLine
          variables={[]}
          expr={step.after}
          showParameters={false}
          className="text-[15px] sm:text-[16px]"
          exprClassName={final ? "text-verified" : ""}
        />
      </div>
    </li>
  );
}

export function Explanation({ result }: { result: SimplificationResult }) {
  const steps = result.steps;

  return (
    <section className="overflow-hidden rounded-[28px] border border-line bg-white/85 card-shadow">
      <div className="flex flex-wrap items-start gap-4 border-b border-line px-5 py-5 sm:px-6">
        <span className="mt-0.5 font-mono text-[11px] font-medium tracking-[0.18em] text-accent">
          02
        </span>
        <div>
          <h2 className="font-serif text-[22px] font-medium leading-tight tracking-[-0.01em] text-ink">
            Step-by-step reasoning
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-faint">
            The same derivation, slowed down. Each move names the law that licenses it.
          </p>
        </div>
      </div>

      <div className="px-4 py-5 sm:px-6 sm:py-6">
        <div className="mb-6 rounded-xl border border-line bg-paper-soft/70 px-3 py-2 sm:px-4">
          <div className="mb-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-ink-faint">
            Start
          </div>
          <FunctionLine
            variables={result.variables}
            expr={result.initial}
            className="text-[16px]"
          />
        </div>

        {steps.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line-strong bg-paper-soft/40 px-4 py-5 text-[13px] leading-relaxed text-ink-soft">
            This expression is already in a minimal sum-of-products form. There were no
            transformations to explain.
          </div>
        ) : (
          <ol>
            {steps.map((step, index) => (
              <StepCard
                key={`${index}-${step.law}-${step.title}`}
                step={index === steps.length - 1 ? { ...step, after: result.final } : step}
                index={index}
                final={index === steps.length - 1}
              />
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
