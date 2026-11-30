/**
 * Core expression model for Boolean algebra.
 *
 * The AST intentionally stays close to the surface syntax so that every
 * intermediate derivation line can be rendered without re-parsing strings.
 */

export type Expr =
  | { type: "var"; name: string }
  | { type: "const"; value: 0 | 1 }
  | { type: "not"; arg: Expr }
  | { type: "and"; args: Expr[] }
  | { type: "or"; args: Expr[] }
  | { type: "xor"; args: Expr[] };

export const variable = (name: string): Expr => ({ type: "var", name });
export const constant = (value: 0 | 1): Expr => ({ type: "const", value });
export const negate = (arg: Expr): Expr => ({ type: "not", arg });

export function conjunction(...parts: Expr[]): Expr {
  const args = parts.flatMap((part) => (part.type === "and" ? part.args : [part]));
  if (args.length === 0) return constant(1);
  if (args.length === 1) return args[0];
  return { type: "and", args };
}

export function disjunction(...parts: Expr[]): Expr {
  const args = parts.flatMap((part) => (part.type === "or" ? part.args : [part]));
  if (args.length === 0) return constant(0);
  if (args.length === 1) return args[0];
  return { type: "or", args };
}

export function exclusive(...parts: Expr[]): Expr {
  const args = parts.flatMap((part) => (part.type === "xor" ? part.args : [part]));
  if (args.length === 0) return constant(0);
  if (args.length === 1) return args[0];
  return { type: "xor", args };
}

/** Collect variable names, uppercase, sorted A→Z. */
export function collectVariables(expr: Expr): string[] {
  const names = new Set<string>();
  const walk = (node: Expr) => {
    switch (node.type) {
      case "var":
        names.add(node.name);
        return;
      case "const":
        return;
      case "not":
        walk(node.arg);
        return;
      default:
        node.args.forEach(walk);
    }
  };
  walk(expr);
  return [...names].sort();
}

/** Evaluate under a complete assignment. */
export function evaluate(expr: Expr, assignment: Record<string, boolean>): boolean {
  switch (expr.type) {
    case "var":
      return assignment[expr.name] ?? false;
    case "const":
      return expr.value === 1;
    case "not":
      return !evaluate(expr.arg, assignment);
    case "and":
      return expr.args.every((arg) => evaluate(arg, assignment));
    case "or":
      return expr.args.some((arg) => evaluate(arg, assignment));
    case "xor":
      return expr.args.reduce((parity, arg) => parity !== evaluate(arg, assignment), false);
  }
}

/**
 * Structural key that ignores the order of operands in commutative
 * operations. Used to avoid recording no-op derivation steps.
 */
export function exprKey(expr: Expr): string {
  switch (expr.type) {
    case "var":
      return `v:${expr.name}`;
    case "const":
      return `c:${expr.value}`;
    case "not":
      return `!(${exprKey(expr.arg)})`;
    case "and":
      return `and(${expr.args.map(exprKey).sort().join(",")})`;
    case "or":
      return `or(${expr.args.map(exprKey).sort().join(",")})`;
    case "xor":
      return `xor(${expr.args.map(exprKey).sort().join(",")})`;
  }
}

const precedence = (expr: Expr): number => {
  switch (expr.type) {
    case "or":
      return 1;
    case "xor":
      return 2;
    case "and":
      return 3;
    case "not":
      return 4;
    default:
      return 5;
  }
};

/**
 * Render an expression as plain text, e.g. `A'B + AC`.
 * `'` is used for complement so the output pastes cleanly into the editor.
 */
export function exprToText(expr: Expr, parentPrecedence = 0): string {
  const wrap = (text: string) => (precedence(expr) < parentPrecedence ? `(${text})` : text);

  switch (expr.type) {
    case "var":
      return expr.name;
    case "const":
      return String(expr.value);
    case "not": {
      // A bar over a group is rendered as `(…)’` in plain text.
      if (expr.arg.type === "var") return `${expr.arg.name}'`;
      if (expr.arg.type === "const") return expr.arg.value === 1 ? "0" : "1";
      return `(${exprToText(expr.arg, 0)})'`;
    }
    case "and": {
      const pieces = expr.args.map((arg) => exprToText(arg, 3));
      const text = pieces.join("");
      return precedence(expr) < parentPrecedence ? `(${text})` : text;
    }
    case "or":
      return wrap(expr.args.map((arg) => exprToText(arg, 2)).join(" + "));
    case "xor":
      return wrap(expr.args.map((arg) => exprToText(arg, 3)).join(" ⊕ "));
  }
}
