import { useRef, type ReactNode } from "react";
import { AlertCircle, Check, Delete, Sparkles, X } from "lucide-react";
import { TOKENS, type EditorToken } from "../lib/editorTokens";
import { MathInput, type MathInputHandle } from "./MathInput";

export interface Example {
  label: string;
  expression: string;
}

const VARIABLES = ["A", "B", "C", "D"];

interface ExpressionEditorProps {
  value: string;
  error: string | null;
  errorPosition?: number;
  examples: Example[];
  onChange: (value: string) => void;
}

interface ToolButtonProps {
  onClick: () => void;
  label: string;
  title: string;
  children: ReactNode;
  className?: string;
}

function ToolButton({ onClick, label, title, children, className = "" }: ToolButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={title}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`inline-flex h-9 min-w-9 items-center justify-center rounded-lg border border-transparent px-2 text-[15px] text-ink-soft transition-colors hover:border-line-strong hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${className}`}
    >
      {children}
    </button>
  );
}

function GroupLabel({ children }: { children: ReactNode }) {
  return (
    <span className="mr-1 px-1 font-mono text-[9px] font-medium uppercase tracking-[0.18em] text-ink-faint">
      {children}
    </span>
  );
}

function KeyHint({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1">
      <kbd className="rounded border border-line bg-white px-1.5 py-0.5 font-mono text-[10px] leading-none text-ink-soft">
        {children}
      </kbd>
    </span>
  );
}

export function ExpressionEditor({
  value,
  error,
  errorPosition,
  examples,
  onChange,
}: ExpressionEditorProps) {
  const inputRef = useRef<MathInputHandle>(null);

  const insert = (tokens: EditorToken[]) => inputRef.current?.insert(tokens);

  return (
    <section className="rise-in overflow-hidden rounded-[28px] border border-line bg-paper-soft/95 card-shadow">
      <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-ink-faint">
            Expression
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-verified/20 bg-verified-soft px-2 py-0.5 font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-verified">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-verified/50" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-verified" />
            </span>
            Live
          </span>
        </div>

        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => inputRef.current?.clear()}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint transition-colors hover:bg-paper-deep hover:text-ink"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          Clear
        </button>
      </div>

      <div className="px-3 pt-3 sm:px-4 sm:pt-4">
        <div
          className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-white/80 p-1.5"
          role="toolbar"
          aria-label="Boolean expression keypad"
        >
          <span className="inline-flex items-center gap-0.5">
            <GroupLabel>Vars</GroupLabel>
            {VARIABLES.map((name) => (
              <ToolButton
                key={name}
                label={`Insert variable ${name}`}
                title={`Insert ${name}`}
                onClick={() => insert([TOKENS.variable(name)])}
                className="font-serif italic font-medium text-ink"
              >
                {name}
              </ToolButton>
            ))}
          </span>

          <span className="mx-0.5 h-6 w-px bg-line" aria-hidden="true" />

          <span className="inline-flex items-center gap-0.5">
            <GroupLabel>Ops</GroupLabel>
            <ToolButton label="Insert AND" title="AND (·)" onClick={() => insert([TOKENS.and()])}>
              <span className="font-serif">·</span>
            </ToolButton>
            <ToolButton label="Insert OR" title="OR (+)" onClick={() => insert([TOKENS.or()])}>
              <span className="font-serif">+</span>
            </ToolButton>
            <ToolButton label="Insert XOR" title="XOR (⊕)" onClick={() => insert([TOKENS.xor()])}>
              <span className="font-serif">⊕</span>
            </ToolButton>
            <ToolButton
              label="Insert NOT"
              title="NOT — bars the selection, or starts a bar"
              onClick={() => inputRef.current?.wrapOverline()}
            >
              <span className="font-serif">¬</span>
            </ToolButton>
          </span>

          <span className="mx-0.5 h-6 w-px bg-line" aria-hidden="true" />

          <span className="inline-flex items-center gap-0.5">
            <GroupLabel>Groups</GroupLabel>
            <ToolButton
              label="Wrap in parentheses"
              title="Wrap selection in parentheses"
              onClick={() => inputRef.current?.wrapParens()}
            >
              <span className="font-serif">( )</span>
            </ToolButton>
            <ToolButton
              label="Insert complement"
              title="Complement — prime (or bar the selection)"
              onClick={() => inputRef.current?.insertPrime()}
            >
              <span className="font-serif">′</span>
            </ToolButton>
          </span>

          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => inputRef.current?.wrapOverline()}
            aria-label="Wrap selection in an overline"
            title="Wrap selection in an overline — bars the term"
            className="ml-auto inline-flex h-9 items-center gap-2 rounded-lg border border-accent/20 bg-accent-soft px-2.5 text-accent transition-colors hover:border-accent/35 hover:bg-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            <span className="inline-flex flex-col items-center leading-none">
              <span className="mb-0.5 h-px w-4 bg-current" />
              <span className="font-serif text-[15px] italic">X</span>
            </span>
            <span className="hidden font-mono text-[9px] font-medium uppercase tracking-[0.14em] sm:inline">
              Overline
            </span>
          </button>

          <ToolButton
            label="Delete previous character"
            title="Backspace"
            onClick={() => inputRef.current?.backspace()}
            className="text-ink-faint"
          >
            <Delete className="h-4 w-4" aria-hidden="true" />
          </ToolButton>
        </div>
      </div>

      <div className="px-3 pb-1 pt-2 sm:px-5">
        <div className="rounded-xl border border-line/80 bg-white/70 px-3 transition-colors focus-within:border-accent/35 focus-within:bg-white sm:px-4">
          <MathInput
            ref={inputRef}
            value={value}
            onChange={onChange}
            ariaLabel="Boolean expression, formatted as you type"
            placeholder="A·B + A·(B + C) + B·(B + C)"
            className="py-2.5"
          />
        </div>

        {error ? (
          <div className="mb-3 mt-2 flex items-start gap-2 rounded-xl border border-rose-200/80 bg-rose-50/80 px-3 py-2 text-[13px] leading-snug text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
            <span>
              {error}
              {typeof errorPosition === "number" && (
                <span className="ml-2 font-mono text-[10px] text-rose-500">
                  at character {errorPosition + 1}
                </span>
              )}
            </span>
          </div>
        ) : value.trim() ? (
          <p className="mb-3 mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-[11px] leading-relaxed text-ink-faint">
            <span className="inline-flex items-center gap-1 text-verified">
              <Check className="h-3 w-3" aria-hidden="true" />
              Syntax OK
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="inline-flex items-center gap-1">
                <KeyHint>&apos;</KeyHint> prime
              </span>
              <span className="inline-flex items-center gap-1">
                <KeyHint>!</KeyHint> overline
              </span>
              <span className="inline-flex items-center gap-1">
                <KeyHint>space</KeyHint> inserts ·
              </span>
              <span className="inline-flex items-center gap-1">
                <KeyHint>*</KeyHint>
                <KeyHint>^</KeyHint>
                <KeyHint>|</KeyHint> become · ⊕ +
              </span>
            </span>
          </p>
        ) : (
          <p className="mb-3 mt-2 px-1 font-mono text-[10px] leading-relaxed text-ink-faint">
            Type math directly — or use the keypad. Notation formats as you go.
          </p>
        )}
      </div>

      <div className="border-t border-line bg-paper-deep/45 px-4 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[9px] font-medium uppercase tracking-[0.16em] text-ink-faint">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Try
          </span>
          {examples.map((example) => (
            <button
              key={example.label}
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onChange(example.expression)}
              title={example.expression}
              className="group inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-white/70 py-1 pl-2.5 pr-3 text-left transition-colors hover:border-line-strong hover:bg-white"
            >
              <span className="font-mono text-[11px] text-ink transition-colors group-hover:text-accent">
                {example.label}
              </span>
              <span className="font-serif text-[13px] italic text-ink-faint">
                {example.expression.length > 30
                  ? `${example.expression.slice(0, 28)}…`
                  : example.expression}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
