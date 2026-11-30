import {
  conjunction,
  constant,
  disjunction,
  exclusive,
  negate,
  variable,
  type Expr,
} from "./ast";

/** A user-facing parse failure with a caret position. */
export class BooleanParseError extends Error {
  position: number;

  constructor(message: string, position: number) {
    super(message);
    this.name = "BooleanParseError";
    this.position = position;
  }
}

type TokenType =
  | "var"
  | "const"
  | "and"
  | "or"
  | "xor"
  | "not"
  | "lparen"
  | "rparen"
  | "prime"
  | "eof";

interface Token {
  type: TokenType;
  value?: string;
  position: number;
  symbol: string;
}

const KEYWORD_PATTERN = /^(AND|OR|XOR|NOT)\b/i;

const SYMBOLS: Record<string, TokenType> = {
  "+": "or",
  "∨": "or",
  "|": "or",
  "·": "and",
  "⋅": "and",
  "∧": "and",
  "&": "and",
  "*": "and",
  ".": "and",
  "⊕": "xor",
  "⊻": "xor",
  "^": "xor",
  "!": "not",
  "~": "not",
  "¬": "not",
  "(": "lparen",
  ")": "rparen",
  "'": "prime",
  "’": "prime",
  "′": "prime",
  "¯": "not",
  "0": "const",
  "1": "const",
};

/**
 * Tokenizer notes:
 * - Variables are single letters, so `AB` means A AND B (implicit AND).
 * - Words AND / OR / XOR / NOT are recognised case-insensitively.
 * - `&&`, `||` are folded into their single-character equivalents.
 */
function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const char = input[i];

    if (/\s/.test(char)) {
      i += 1;
      continue;
    }

    if (char === "&" && input[i + 1] === "&") {
      tokens.push({ type: "and", position: i, symbol: "&&" });
      i += 2;
      continue;
    }

    if (char === "|" && input[i + 1] === "|") {
      tokens.push({ type: "or", position: i, symbol: "||" });
      i += 2;
      continue;
    }

    if (/[A-Za-z_]/.test(char)) {
      const rest = input.slice(i);
      const keyword = rest.match(KEYWORD_PATTERN);
      if (keyword) {
        const word = keyword[0].toUpperCase();
        const type: TokenType =
          word === "AND" ? "and" : word === "OR" ? "or" : word === "XOR" ? "xor" : "not";
        tokens.push({ type, position: i, symbol: word });
        i += keyword[0].length;
        continue;
      }

      // Variables are single letters. Runs such as "AB" therefore become
      // A, B and are joined by an implicit AND in the parser.
      const name = char.toUpperCase();
      tokens.push({ type: "var", value: name, position: i, symbol: name });
      i += 1;
      continue;
    }

    if (char === "0" || char === "1") {
      tokens.push({ type: "const", value: char, position: i, symbol: char });
      i += 1;
      continue;
    }

    const type = SYMBOLS[char];
    if (type) {
      tokens.push({ type, value: type === "const" ? char : undefined, position: i, symbol: char });
      i += 1;
      continue;
    }

    throw new BooleanParseError(
      `"${char}" is not a valid symbol. Use variables A–Z, 0/1, +, ·, ⊕, ¬, ', and parentheses.`,
      i,
    );
  }

  tokens.push({ type: "eof", position: input.length, symbol: "end of input" });
  return tokens;
}

class Parser {
  private tokens: Token[];
  private index = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  parse(): Expr {
    const expr = this.parseOr();
    const token = this.peek();
    if (token.type !== "eof") {
      if (token.type === "rparen") {
        throw new BooleanParseError("Unexpected ')'. Remove it, or add a matching opening '('.", token.position);
      }
      throw new BooleanParseError(`Unexpected "${token.symbol}" after the expression.`, token.position);
    }
    return expr;
  }

  private peek(offset = 0): Token {
    return this.tokens[Math.min(this.index + offset, this.tokens.length - 1)];
  }

  private advance(): Token {
    const token = this.peek();
    this.index += 1;
    return token;
  }

  private match(type: TokenType): Token | null {
    if (this.peek().type !== type) return null;
    return this.advance();
  }

  private parseOr(): Expr {
    const parts = [this.parseXor()];
    while (this.match("or")) {
      parts.push(this.parseXor());
    }
    return disjunction(...parts);
  }

  private parseXor(): Expr {
    const parts = [this.parseAnd()];
    while (this.match("xor")) {
      parts.push(this.parseAnd());
    }
    return exclusive(...parts);
  }

  private parseAnd(): Expr {
    const parts = [this.parseUnary()];

    for (;;) {
      if (this.match("and")) {
        parts.push(this.parseUnary());
        continue;
      }
      // Implicit multiplication: AB, A(B + C), (A + B)(C + D).
      if (this.startsUnary(this.peek().type)) {
        parts.push(this.parseUnary());
        continue;
      }
      break;
    }

    return conjunction(...parts);
  }

  private startsUnary(type: TokenType): boolean {
    return type === "var" || type === "const" || type === "not" || type === "lparen";
  }

  private parseUnary(): Expr {
    if (this.match("not")) {
      if (this.peek().type === "eof") {
        throw new BooleanParseError("The negation symbol needs an expression after it.", this.peek().position);
      }
      return negate(this.parseUnary());
    }
    return this.parsePostfix();
  }

  private parsePostfix(): Expr {
    let expr = this.parseAtom();
    while (this.match("prime")) {
      expr = negate(expr);
    }
    return expr;
  }

  private parseAtom(): Expr {
    const token = this.advance();

    switch (token.type) {
      case "var":
        return variable(token.value!);
      case "const":
        return constant(token.value === "1" ? 1 : 0);
      case "lparen": {
        if (this.peek().type === "rparen") {
          throw new BooleanParseError("Empty parentheses. Put an expression inside them.", this.peek().position);
        }
        if (this.peek().type === "eof") {
          throw new BooleanParseError(
            "Missing closing parenthesis. Add a ')' to close the '(' at the end.",
            token.position,
          );
        }
        const inner = this.parseOr();
        const closing = this.match("rparen");
        if (!closing) {
          throw new BooleanParseError(
            "Missing closing parenthesis. Every '(' needs a matching ')'.",
            token.position,
          );
        }
        return inner;
      }
      case "eof": {
        const previous = this.tokens[Math.max(0, this.index - 2)];
        if (previous.type === "and") {
          throw new BooleanParseError("The expression ends with an AND operator — add a term after it.", token.position);
        }
        if (previous.type === "or") {
          throw new BooleanParseError("The expression ends with '+' — add a term after it.", token.position);
        }
        if (previous.type === "xor") {
          throw new BooleanParseError("The expression ends with '⊕' — add a term after it.", token.position);
        }
        if (previous.type === "not") {
          throw new BooleanParseError("The negation symbol needs an expression after it.", token.position);
        }
        throw new BooleanParseError("The expression is incomplete. Add a variable or constant.", token.position);
      }
      case "rparen":
        throw new BooleanParseError("Unexpected ')'. There is no matching '(' for it.", token.position);
      case "prime":
        throw new BooleanParseError(
          "A complement mark (') must follow a variable or a closing parenthesis.",
          token.position,
        );
      default:
        throw new BooleanParseError(
          `Unexpected "${token.symbol}". Put a variable or '(' here instead.`,
          token.position,
        );
    }
  }
}

/** Parse user input into an AST, or throw a BooleanParseError. */
export function parseExpression(input: string): Expr {
  if (!input.trim()) {
    throw new BooleanParseError("Enter a Boolean expression to simplify.", 0);
  }
  return new Parser(tokenize(input)).parse();
}
