import type { Expr } from "./ast";
import { parseExpression } from "./parser";

/**
 * Editor tokens are the single source of truth for the visual editor.
 *
 * Each token maps 1:1 to one glyph in the editor (or, for overline boundaries,
 * one zero-width caret slot), which keeps caret positions trivial: a caret is
 * simply an index between tokens. Tokens serialize to the plain notation the
 * parser/simplifier already understands.
 */
export type EditorToken =
  | { kind: "var"; name: string }
  | { kind: "const"; value: "0" | "1" }
  | { kind: "and" }
  | { kind: "or" }
  | { kind: "xor" }
  | { kind: "lparen" }
  | { kind: "rparen" }
  | { kind: "prime" }
  | { kind: "overline-open" }
  | { kind: "overline-close" };

export const TOKENS = {
  and: (): EditorToken => ({ kind: "and" }),
  or: (): EditorToken => ({ kind: "or" }),
  xor: (): EditorToken => ({ kind: "xor" }),
  lparen: (): EditorToken => ({ kind: "lparen" }),
  rparen: (): EditorToken => ({ kind: "rparen" }),
  prime: (): EditorToken => ({ kind: "prime" }),
  open: (): EditorToken => ({ kind: "overline-open" }),
  close: (): EditorToken => ({ kind: "overline-close" }),
  variable: (name: string): EditorToken => ({ kind: "var", name: name.toUpperCase() }),
  constant: (value: "0" | "1"): EditorToken => ({ kind: "const", value }),
};

export function caretAfterClosingGroups(tokens: EditorToken[], index: number): number {
  while (tokens[index]?.kind === "rparen" || tokens[index]?.kind === "overline-close") {
    index += 1;
  }
  return index;
}

const precedenceOf = (expr: Expr): number => {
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

const joinWith = (parts: EditorToken[][], separator: EditorToken): EditorToken[] =>
  parts.flatMap((part, index) => (index === 0 ? part : [separator, ...part]));

/**
 * Convert an AST into editor tokens. Complements of compound expressions become
 * real overline groups; complements of single variables become primes.
 */
export function tokensFromAst(expr: Expr, parentPrecedence = 0): EditorToken[] {
  let tokens: EditorToken[];

  switch (expr.type) {
    case "var":
      tokens = [TOKENS.variable(expr.name)];
      break;
    case "const":
      tokens = [TOKENS.constant(expr.value === 1 ? "1" : "0")];
      break;
    case "not": {
      const inner = tokensFromAst(expr.arg, 0);
      tokens =
        expr.arg.type === "var" || expr.arg.type === "const"
          ? [...inner, TOKENS.prime()]
          : [TOKENS.open(), ...inner, TOKENS.close()];
      break;
    }
    case "and":
      tokens = joinWith(
        expr.args.map((arg) => tokensFromAst(arg, 3)),
        TOKENS.and(),
      );
      break;
    case "or":
      tokens = joinWith(
        expr.args.map((arg) => tokensFromAst(arg, 2)),
        TOKENS.or(),
      );
      break;
    case "xor":
      tokens = joinWith(
        expr.args.map((arg) => tokensFromAst(arg, 3)),
        TOKENS.xor(),
      );
      break;
  }

  if (precedenceOf(expr) < parentPrecedence) {
    return [TOKENS.lparen(), ...tokens, TOKENS.rparen()];
  }
  return tokens;
}

/** Parse free-form notation into editor tokens, or null when it is unreadable. */
export function tokensFromText(text: string): EditorToken[] | null {
  if (!text.trim()) return [];
  try {
    return tokensFromAst(parseExpression(text));
  } catch {
    return null;
  }
}

/** Tokenize whatever text is available, even if it does not parse. */
export function tokensFromPlainText(text: string): EditorToken[] {
  const parsed = tokensFromText(text);
  if (parsed) return parsed;

  const tokens: EditorToken[] = [];
  for (const char of text) {
    switch (char) {
      case "+":
      case "|":
        tokens.push(TOKENS.or());
        break;
      case "·":
      case "⋅":
      case "&":
      case "*":
        tokens.push(TOKENS.and());
        break;
      case "⊕":
      case "⊻":
      case "^":
        tokens.push(TOKENS.xor());
        break;
      case "'":
      case "’":
      case "′":
        tokens.push(TOKENS.prime());
        break;
      case "(":
        tokens.push(TOKENS.lparen());
        break;
      case ")":
        tokens.push(TOKENS.rparen());
        break;
      case "0":
      case "1":
        tokens.push(TOKENS.constant(char));
        break;
      default:
        if (/[A-Za-z]/.test(char)) tokens.push(TOKENS.variable(char));
    }
  }
  return balanceTokens(tokens);
}

/**
 * Serialize editor tokens into notation the parser understands.
 *
 * Overline groups become `NOT(…)`; a prime that follows a group is wrapped so
 * the result stays parseable (`(NOT(A + B))'`).
 *
 * Adjacent operands are joined with an explicit conjunction so that typing
 * `N O T` still produces `NOT(...)` rather than the parser keyword `NOT`.
 */
export function tokensToText(tokens: EditorToken[]): string {
  let out = "";
  let atomStart = -1;
  let atomEndsWithCall = false;
  const frames: { kind: "paren" | "overline"; start: number }[] = [];
  // The most recently emitted token was an operand closer (`rparen`/`overline-close`),
  // so the next operand needs an explicit `·` so it is never silently dropped or
  // misread as a keyword.
  let needAnd = false;

  const flushAnd = () => {
    if (needAnd) {
      out += "·";
      atomStart = -1;
    }
    needAnd = false;
  };

  for (const token of tokens) {
    switch (token.kind) {
      case "var":
        flushAnd();
        out += token.name;
        atomStart = out.length - token.name.length;
        atomEndsWithCall = false;
        break;
      case "const":
        flushAnd();
        out += token.value;
        atomStart = out.length - 1;
        atomEndsWithCall = false;
        break;
      case "and":
        out += "·";
        atomStart = -1;
        needAnd = false;
        break;
      case "or":
        out += "+";
        atomStart = -1;
        needAnd = false;
        break;
      case "xor":
        out += "⊕";
        atomStart = -1;
        needAnd = false;
        break;
      case "lparen":
        flushAnd();
        frames.push({ kind: "paren", start: out.length });
        out += "(";
        atomStart = -1;
        atomEndsWithCall = false;
        break;      case "rparen": {
        out += ")";
        const frame = frames.pop();
        atomStart = frame ? frame.start : out.length - 1;
        atomEndsWithCall = false;
        needAnd = true;
        break;
      }
      case "overline-open":
        frames.push({ kind: "overline", start: out.length });
        out += "NOT(";
        atomStart = -1;
        atomEndsWithCall = false;
        needAnd = false;
        break;
      case "overline-close": {
        const frame = frames.pop();
        // A bar with nothing under it is still being written; it contributes
        // no notation, so incomplete input stays quiet instead of erroring.
        if (out.endsWith("NOT(")) {
          out = out.slice(0, -4);
          atomStart = -1;
          atomEndsWithCall = false;
          needAnd = false;
          break;
        }
        out += ")";
        atomStart = frame ? frame.start : out.length - 1;
        atomEndsWithCall = true;
        needAnd = true;
        break;
      }
      case "prime": {
        if (atomEndsWithCall && atomStart >= 0) {
          out = `${out.slice(0, atomStart)}(${out.slice(atomStart)})'`;
        } else {
          flushAnd();
          out += "'";
        }
        atomEndsWithCall = false;
        break;
      }
    }
  }

  return out;
}
/** Drop overline boundaries that lost their partner. */
export function balanceTokens(tokens: EditorToken[]): EditorToken[] {
  const opened: EditorToken[] = [];
  let depth = 0;

  for (const token of tokens) {
    if (token.kind === "overline-open") {
      depth += 1;
      opened.push(token);
      continue;
    }
    if (token.kind === "overline-close") {
      if (depth === 0) continue;
      depth -= 1;
      opened.push(token);
      continue;
    }
    opened.push(token);
  }

  const result: EditorToken[] = [];
  let openDepth = 0;
  for (let index = opened.length - 1; index >= 0; index -= 1) {
    const token = opened[index];
    if (token.kind === "overline-close") {
      openDepth += 1;
      result.push(token);
      continue;
    }
    if (token.kind === "overline-open") {
      if (openDepth === 0) continue;
      openDepth -= 1;
      result.push(token);
      continue;
    }
    result.push(token);
  }

  return result.reverse();
}

/** Index of the `(` or overline-open that pairs with the closer at `closer`. */
export function matchingOpenIndex(tokens: EditorToken[], closer: number): number {
  let depth = 0;
  for (let index = closer; index >= 0; index -= 1) {
    const token = tokens[index];
    if (token.kind === "rparen" || token.kind === "overline-close") depth += 1;
    else if (token.kind === "lparen" || token.kind === "overline-open") {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return -1;
}

export const endsOperand = (token: EditorToken | undefined): boolean =>
  !!token &&
  (token.kind === "var" ||
    token.kind === "const" ||
    token.kind === "rparen" ||
    token.kind === "prime" ||
    token.kind === "overline-close");

export const startsOperand = (token: EditorToken | undefined): boolean =>
  !!token &&
  (token.kind === "var" ||
    token.kind === "const" ||
    token.kind === "lparen" ||
    token.kind === "overline-open");
