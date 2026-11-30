import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Binary,
  CheckCircle2,
  ListOrdered,
  ShieldCheck,
  Sigma,
  Sparkles,
  Workflow,
} from "lucide-react";
import { collectVariables, type Expr } from "../lib/ast";
import { BooleanParseError, parseExpression } from "../lib/parser";
import { simplify, type SimplificationResult } from "../lib/simplify";
import { useCopy } from "../lib/useCopy";
import { Link } from "../lib/router";
import { site } from "../site";
import { ExpressionEditor, type Example } from "../components/ExpressionEditor";
import { ResultSummary } from "../components/ResultSummary";
import { TruthTable } from "../components/TruthTable";
import { Derivation } from "../components/Derivation";
import { ExpandedDerivation } from "../components/ExpandedDerivation";
import { Explanation } from "../components/Explanation";

const DEFAULT_EXPRESSION = "AB + A(B + C) + B(B + C)";

const EXAMPLES: Example[] = [
  { label: "Absorb", expression: DEFAULT_EXPRESSION },
  { label: "Consensus", expression: "AB + A'C + BC" },
  { label: "De Morgan", expression: "NOT(A + B) + AB" },
  { label: "XOR", expression: "A ⊕ B" },
  { label: "Reverse", expression: "A'B + AB' + AB" },
];

type Analysis =
  | { status: "empty" }
  | {
      status: "error";
      message: string;
      position?: number;
    }
  | {
      status: "ok";
      result: SimplificationResult;
    };

function analyze(input: string): Analysis {
  if (!input.trim()) return { status: "empty" };

  let ast: Expr;
  try {
    ast = parseExpression(input);
  } catch (error) {
    if (error instanceof BooleanParseError) {
      return {
        status: "error",
        message: error.message,
        position: error.position,
      };
    }
    return {
      status: "error",
      message: "This expression could not be read. Check its parentheses and operators.",
    };
  }

  const variables = collectVariables(ast);

  if (variables.length > 8) {
    return {
      status: "error",
      message: `This simplifier supports up to 8 variables (A–H). This expression uses ${variables.length}.`,
    };
  }

  try {
    return { status: "ok", result: simplify(input) };
  } catch (error) {
    return {
      status: "error",
      message:
        error instanceof Error
          ? error.message
          : "This expression could not be simplified. Try a smaller expression.",
    };
  }
}

function NotationGuide() {
  const rows = [
    { name: "AND", forms: "· button or Adjacency (AB)" },
    { name: "OR", forms: "+ button or type +" },
    { name: "NOT", forms: "overline, or type A'" },
    { name: "XOR", forms: "⊕ button or type ^" },
    { name: "Overline", forms: "select text → [ X̄ ] button" },
  ];

  return (
    <section className="mt-6 overflow-hidden rounded-[28px] border border-line bg-white/70 card-shadow">
      <div className="border-b border-line px-5 py-4 sm:px-6">
        <h2 className="font-serif text-[20px] font-medium text-ink">Notation, without ceremony</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-faint">
          The keypad and your keyboard both write real notation. Variables are single letters A–H;
          adjacency means AND, and negations draw a true overline.
        </p>
      </div>
      <dl className="grid gap-px bg-line/70 sm:grid-cols-2 lg:grid-cols-5">
        {rows.map((row) => (
          <div key={row.name} className="bg-paper-soft/80 px-4 py-3.5">
            <dt className="font-mono text-[9px] font-medium uppercase tracking-[0.16em] text-ink-faint">
              {row.name}
            </dt>
            <dd className="mt-1 font-mono text-[11px] leading-relaxed text-ink-soft">
              {row.forms}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function EmptyWorkspace() {
  const steps = [
    {
      icon: Binary,
      title: "Type it",
      description: "Type math directly or use the keypad. Symbols and overlines format as you go.",
    },
    {
      icon: ListOrdered,
      title: "Read the chain",
      description: "Follow each algebraic rewrite from the original expression to the minimum form.",
    },
    {
      icon: ShieldCheck,
      title: "Check the proof",
      description: "Every move is named and verified against the function's complete truth table.",
    },
  ];

  return (
    <section className="mt-6 grid gap-3 sm:grid-cols-3">
      {steps.map((step) => (
        <div
          key={step.title}
          className="rounded-2xl border border-line bg-white/60 px-4 py-4 card-shadow"
        >
          <step.icon className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2 className="mt-2 font-serif text-[17px] font-medium text-ink">{step.title}</h2>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-faint">{step.description}</p>
        </div>
      ))}
    </section>
  );
}

export default function BooleanLabPage() {
  const [input, setInput] = useState(DEFAULT_EXPRESSION);
  const [showTruthTable, setShowTruthTable] = useState(false);
  const { copiedKey, copy } = useCopy();

  const analysis = useMemo(() => analyze(input), [input]);
  const result = analysis.status === "ok" ? analysis.result : null;

  return (
    <div className="page-enter min-h-screen">
      <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[82px] max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            aria-label={`${site.name} — back to homepage`}
            className="group flex items-center gap-3"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-white card-shadow transition-colors group-hover:border-accent/30">
              <span className="relative -mt-1 font-serif text-[22px] font-medium italic leading-none text-ink">
                t<span className="text-accent">.</span>
              </span>
            </span>
            <span className="hidden sm:block">
              <span className="block font-serif text-[18px] font-medium leading-tight text-ink">
                {site.name}
              </span>
              <span className="mt-0.5 block font-mono text-[8px] uppercase tracking-[0.2em] text-ink-faint">
                Independent developer
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-2 rounded-full border border-line bg-white/55 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.13em] text-ink-faint md:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-verified" aria-hidden="true" />
              A–H · up to 8 variables
            </span>
            <Link
              to="/twos-complement"
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/70 px-3 py-2 font-mono text-[9px] font-medium uppercase tracking-[0.1em] text-ink-soft transition-colors hover:border-line-strong hover:bg-white hover:text-ink"
            >
              2&apos;s complement
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-full border border-line bg-white/70 px-3.5 py-2 font-mono text-[9px] font-medium uppercase tracking-[0.13em] text-ink-soft transition-colors hover:border-line-strong hover:bg-white hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Home
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <section className="pb-8 pt-10 sm:pb-10 sm:pt-12">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[9px] uppercase tracking-[0.16em] text-ink-faint">
            <Link to="/" className="transition-colors hover:text-ink">
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <span>Tools</span>
            <span aria-hidden="true">/</span>
            <span className="text-ink">Boolean Lab</span>
          </div>

          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-accent/15 bg-accent-soft/80 px-3 py-1 font-mono text-[9px] font-medium uppercase tracking-[0.16em] text-accent">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Boolean algebra, law by law
          </div>

          <h1 className="mt-4 max-w-3xl font-serif text-[38px] font-medium leading-[1.04] tracking-[-0.035em] text-ink sm:text-[52px]">
            Simplify the function.
            <span className="block italic text-accent">See every law behind it.</span>
          </h1>

          <p className="mt-4 max-w-2xl text-[14px] leading-relaxed text-ink-soft sm:text-[15px]">
            Type any Boolean expression. Boolean Lab shows a clean minimum-form chain alongside
            an expanded De Morgan route, explains the rewrites, and checks the answer against the
            function&apos;s complete truth table.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11.5px] text-ink-faint">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-verified" aria-hidden="true" />
              Deterministic symbolic engine
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-verified" aria-hidden="true" />
              Minimum-form check
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-verified" aria-hidden="true" />
              Machine-verified transformations
            </span>
          </div>
        </section>

        <ExpressionEditor
          value={input}
          error={analysis.status === "error" ? analysis.message : null}
          errorPosition={analysis.status === "error" ? analysis.position : undefined}
          examples={EXAMPLES}
          onChange={setInput}
        />

        {result ? (
          <div className="mt-6 space-y-5">
            <ResultSummary
              result={result}
              copied={copiedKey === "result"}
              showTruthTable={showTruthTable}
              onCopy={() => copy(result.finalText, "result")}
              onToggleTruthTable={() => setShowTruthTable((open) => !open)}
            />

            {showTruthTable && <TruthTable result={result} />}

            <Derivation
              result={result}
              copied={copiedKey === "derivation"}
              onCopy={(text) => copy(text, "derivation")}
            />

            <ExpandedDerivation
              result={result}
              copied={copiedKey === "expanded-derivation"}
              onCopy={(text) => copy(text, "expanded-derivation")}
            />

            <Explanation result={result} />

            <p className="flex items-start gap-2 px-1 pt-1 text-[11px] leading-relaxed text-ink-faint">
              <Workflow className="mt-0.5 h-3.5 w-3.5 shrink-0 text-verified" aria-hidden="true" />
              Every line is generated by a symbolic rewrite system and checked for equivalence
              across all {result.truthTable.length} assignments.{" "}
              {result.exactMinimum
                ? "The final sum of products was proven minimal by an exact Quine–McCluskey search."
                : "The final sum of products is checked against a Quine–McCluskey cover; the exact search was capped for this larger expression."}
            </p>
          </div>
        ) : (
          <>
            {analysis.status === "empty" && <EmptyWorkspace />}
            {analysis.status === "error" && <NotationGuide />}
          </>
        )}

        <footer className="mt-14 flex flex-col items-center justify-between gap-3 border-t border-line/80 py-6 text-center sm:flex-row sm:text-left">
          <p className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">
            <Sigma className="h-3.5 w-3.5" aria-hidden="true" />
            Parse → normalize → rewrite → verify
          </p>
          <p className="max-w-md text-[10.5px] leading-relaxed text-ink-faint">
            Boolean Lab by{" "}
            <Link to="/" className="font-medium text-ink-soft underline decoration-line-strong underline-offset-2 transition-colors hover:text-accent">
              {site.name}
            </Link>
            . A deterministic Boolean algebra workbench — no language model touches the derivation.
          </p>
        </footer>
      </main>
    </div>
  );
}
