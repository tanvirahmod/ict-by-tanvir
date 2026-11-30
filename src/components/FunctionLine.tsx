import { exprToText, type Expr } from "../lib/ast";
import { MathExpr } from "./MathExpr";
import { OriginalExpression } from "./OriginalExpression";

interface FunctionLineProps {
  variables: string[];
  expr: Expr;
  showParameters?: boolean;
  className?: string;
  exprClassName?: string;
  preserveAndGroups?: boolean;
  sourceText?: string;
}

/** `F(A, B, C) = …` with serif math typography. */
export function FunctionLine({
  variables,
  expr,
  showParameters = true,
  className = "",
  exprClassName = "",
  preserveAndGroups = false,
  sourceText,
}: FunctionLineProps) {
  return (
    <div
      className={`math-line flex flex-wrap items-baseline gap-x-2.5 ${className}`}
      aria-label={`F equals ${sourceText ?? exprToText(expr)}`}
    >
      <span className="whitespace-nowrap">
        <span className="math-var">F</span>
        {showParameters && (
          <span className="math-paren">
            (
            {variables.map((name, index) => (
              <span key={name}>
                <span className="math-var">{name}</span>
                {index < variables.length - 1 && <span className="math-op">, </span>}
              </span>
            ))}
            )
          </span>
        )}
      </span>
      <span className="math-op">=</span>
      {sourceText === undefined ? (
        <MathExpr
          expr={expr}
          className={exprClassName}
          preserveAndGroups={preserveAndGroups}
        />
      ) : (
        <OriginalExpression source={sourceText} />
      )}
    </div>
  );
}
