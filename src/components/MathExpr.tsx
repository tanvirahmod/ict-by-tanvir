import type { ReactNode } from "react";
import type { Expr } from "../lib/ast";

function render(
  expr: Expr,
  parentPrecedence = 0,
  preserveAndGroups = false,
  groupedAnd = false,
): ReactNode {
  const wrap = (children: ReactNode, value: number) =>
    value < parentPrecedence ? (
      <span className="math-paren">
        ({children})
      </span>
    ) : (
      children
    );

  switch (expr.type) {
    case "var":
      return (
        <span className="math-var" key={expr.name}>
          {expr.name}
        </span>
      );
    case "const":
      return (
        <span className="math-var not-italic" key={`const-${expr.value}`}>
          {expr.value}
        </span>
      );
    case "not":
      return (
        <span className="math-overline" key="not">
          {render(expr.arg, 0, preserveAndGroups)}
        </span>
      );
    case "and":
      return wrap(
        expr.args.map((arg, index) => (
          <span key={`and-${index}`}>
            {index > 0 && groupedAnd && <span className="math-op mx-1.5">·</span>}
            {preserveAndGroups && arg.type === "and" ? (
              <span className="math-paren">
                ({render(arg, 3, preserveAndGroups, true)})
              </span>
            ) : (
              render(arg, 3, preserveAndGroups)
            )}
          </span>
        )),
        3,
      );
    case "or":
      return wrap(
        <>
          {expr.args.map((arg, index) => (
            <span key={`or-${index}`}>
              {index > 0 && <span className="math-op mx-1.5">+</span>}
              {render(arg, 2, preserveAndGroups)}
            </span>
          ))}
        </>,
        1,
      );
    case "xor":
      return wrap(
        <>
          {expr.args.map((arg, index) => (
            <span key={`xor-${index}`}>
              {index > 0 && <span className="math-op mx-1.5">⊕</span>}
              {render(arg, 3, preserveAndGroups)}
            </span>
          ))}
        </>,
        2,
      );
  }
}

interface MathExprProps {
  expr: Expr;
  className?: string;
  preserveAndGroups?: boolean;
}

/** Render an expression with italic variables and true overline complements. */
export function MathExpr({
  expr,
  className = "",
  preserveAndGroups = false,
}: MathExprProps) {
  return (
    <span className={`math-serif ${className}`}>
      {render(expr, 0, preserveAndGroups)}
    </span>
  );
}
