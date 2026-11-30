import { describe, expect, it } from "vitest";
import { evaluate, collectVariables, type Expr } from "./ast";
import { caretAfterClosingGroups, TOKENS, tokensToText } from "./editorTokens";
import { BooleanParseError, parseExpression } from "./parser";
import { minimumCover } from "./qm";
import { simplify } from "./simplify";

const variablesOf = (expr: Expr) => collectVariables(expr);

function assignments(variables: string[]): Record<string, boolean>[] {
  const total = 1 << variables.length;
  const rows: Record<string, boolean>[] = [];
  for (let index = 0; index < total; index += 1) {
    const row: Record<string, boolean> = {};
    variables.forEach((name, i) => {
      row[name] = (index & (1 << (variables.length - 1 - i))) !== 0;
    });
    rows.push(row);
  }
  return rows;
}

function equivalent(a: Expr, b: Expr): boolean {
  const variables = [...new Set([...variablesOf(a), ...variablesOf(b)])].sort();
  return assignments(variables).every((assignment) => evaluate(a, assignment) === evaluate(b, assignment));
}

function expressionForMinterms(minterms: number[], variables: string[]): string {
  const n = variables.length;
  const terms = minterms.map((minterm) =>
    variables
      .map((name, index) => (((minterm >> (n - 1 - index)) & 1) === 1 ? name : `${name}'`))
      .join(""),
  );
  return terms.length === 0 ? "0" : terms.join(" + ");
}

describe("parser", () => {
  it("accepts the documented input styles", () => {
    for (const input of [
      "A' + B'C",
      "!A + B && C",
      "NOT(A + B)",
      "A + B.C",
      "A'+B*C",
      "¬A ∨ (B ∧ C)",
      "A ⊕ B",
      "A B + C",
      "(A + B)'",
    ]) {
      expect(() => parseExpression(input)).not.toThrow();
    }
  });

  it("treats adjacent letters as implicit AND", () => {
    const expr = parseExpression("AB");
    expect(equivalent(expr, parseExpression("A && B"))).toBe(true);
  });

  it("keeps implicit multiplication between adjacent parenthesized groups outside the groups", () => {
    const text = tokensToText([
      TOKENS.lparen(),
      TOKENS.variable("A"),
      TOKENS.or(),
      TOKENS.variable("B"),
      TOKENS.rparen(),
      TOKENS.lparen(),
      TOKENS.variable("A"),
      TOKENS.or(),
      TOKENS.variable("C"),
      TOKENS.rparen(),
    ]);

    expect(text).toBe("(A+B)·(A+C)");
    expect(equivalent(parseExpression(text), parseExpression("(A+B)(A+C)"))).toBe(true);
    expect(equivalent(parseExpression(text), parseExpression("(A+B).(A+C)"))).toBe(true);
  });

  it("keeps a following variable outside a single-variable overline", () => {
    const text = tokensToText([
      TOKENS.open(),
      TOKENS.variable("A"),
      TOKENS.close(),
      TOKENS.variable("B"),
    ]);

    expect(text).toBe("NOT(A)·B");
    expect(equivalent(parseExpression(text), parseExpression("A'B"))).toBe(true);
    expect(equivalent(parseExpression(text), parseExpression("(AB)'"))).toBe(false);
  });

  it("moves the caret outside an enclosing whole-expression overline", () => {
    const tokens = [
      TOKENS.open(),
      TOKENS.variable("A"),
      TOKENS.open(),
      TOKENS.variable("B"),
      TOKENS.close(),
      TOKENS.close(),
      TOKENS.variable("C"),
    ];

    expect(caretAfterClosingGroups(tokens, 4)).toBe(6);
    const text = tokensToText(tokens);
    expect(text).toBe("NOT(ANOT(B))·C");
    expect(equivalent(parseExpression(text), parseExpression("NOT(ANOT(B))C"))).toBe(true);
  });

  it("gives friendly errors for malformed expressions", () => {
    expect(() => parseExpression("")).toThrow(BooleanParseError);
    expect(() => parseExpression("A +")).toThrow(/ends with '\+'/);
    expect(() => parseExpression("(A + B")).toThrow(/Missing closing parenthesis/);
    expect(() => parseExpression("A + B)")).toThrow(/Unexpected '\)'/);
    expect(() => parseExpression("A + * B")).toThrow(BooleanParseError);
    expect(() => parseExpression("A @ B")).toThrow(/not a valid symbol/);
  });
});

describe("simplification", () => {
  it("adds a separately verified expanded derivation without changing the clean result", () => {
    const result = simplify("A(B')' + A(B + C) + B((B')' + (C')')'");

    expect(result.finalText).toBe("AB + AC");
    expect(result.alternateDerivation).toEqual([
      "F = A(B')' + A(B + C) + B((B')' + (C')')'",
      "F = AB + A(B + C) + B(B'C')",
      "F = AB + AB + AC + BB'C'",
      "F = AB + AC + 0",
      "F = AB + AC",
    ]);
    const expandedTerms = result.alternateDerivationExpressions[2];
    expect(expandedTerms.type).toBe("or");
    if (expandedTerms.type === "or") {
      const lastTerm = expandedTerms.args.at(-1);
      expect(lastTerm?.type).toBe("and");
      if (lastTerm?.type === "and") {
        expect(lastTerm.args.map((factor) => factor.type)).toEqual([
          "var",
          "not",
          "not",
        ]);
      }
    }
    for (const line of result.alternateDerivation) {
      const expression = line.slice(line.indexOf("=") + 1).trim();
      expect(equivalent(parseExpression(expression), result.initial)).toBe(true);
    }
  });

  it("shows a double-prime alternative for the expanded bracket example", () => {
    const result = simplify("AB'' + A(B + C) + B(B'' + C'')'");

    expect(result.alternateDerivation).toEqual([
      "F = AB'' + A(B + C) + B(B'' + C'')'",
      "F = AB + A(B + C) + B(B'C')",
      "F = AB + AB + AC + BB'C'",
      "F = AB + AC + 0",
      "F = AB + AC",
    ]);
  });

  it("reduces a complementary factor before expanding the factored expression again", () => {
    const result = simplify("A'BC' + AB'C' + A'B'C' + A'B'C'");

    expect(result.alternateDerivation).toEqual([
      "F = A'BC' + AB'C' + A'B'C' + A'B'C'",
      "F = A'BC' + AB'C' + A'B'C'",
      "F = A'C'(B + B') + AB'C'",
      "F = A'C' + AB'C'",
      "F = C'(A' + AB')",
      "F = C'(A' + B')",
      "F = C'A' + C'B'",
    ]);
  });

  it("expands a complemented XOR as XNOR before distributing its factor", () => {
    const result = simplify("AB + A(B + C) + B((B ⊕ C)')");

    expect(result.alternateDerivation).toEqual([
      "F = AB + A(B + C) + B((B ⊕ C)')",
      "F = AB + A(B + C) + B(B'C' + BC)",
      "F = AB + AB + AC + BB'C' + BBC",
      "F = AB + AC + 0 + BC",
      "F = AB + AC + BC",
    ]);
  });

  it("skips a factor-and-expand detour after removing a contradiction", () => {
    const result = simplify("AB + A(B + C) + B(B ⊕ C)");

    expect(result.alternateDerivation).toEqual([
      "F = AB + A(B + C) + B(B ⊕ C)",
      "F = AB + A(B + C) + B(B'C + BC')",
      "F = AB + AB + AC + BB'C + BBC'",
      "F = AB + AC + 0 + BC'",
      "F = AB + AC + BC'",
      "F = AC + BC'",
    ]);
  });

  it("omits a factorization that is immediately expanded back to the prior simplified form", () => {
    const result = simplify("AB + A(B + C) + B(B ⊕ C')");

    expect(result.alternateDerivation).toEqual([
      "F = AB + A(B + C) + B(B ⊕ C')",
      "F = AB + A(B + C) + B(B'C' + BC)",
      "F = AB + AB + AC + BB'C' + BBC",
      "F = AB + AC + 0 + BC",
      "F = AB + AC + BC",
    ]);
  });

  it("shows factoring and subsequent reductions before the minimum result", () => {
    const result = simplify("AB + A(B ⊕ C) + B((B ⊕ C)') + A'B'");

    expect(result.alternateDerivation).toEqual([
      "F = AB + A(B ⊕ C) + B((B ⊕ C)') + A'B'",
      "F = AB + A(B'C + BC') + B(B'C' + BC) + A'B'",
      "F = AB + AB'C + ABC' + BB'C' + BBC + A'B'",
      "F = AB + AB'C + ABC' + 0 + BC + A'B'",
      "F = AB(1 + C') + AB'C + BC + A'B'",
      "F = AB + AB'C + BC + A'B'",
      "F = A(B + B'C) + BC + A'B'",
      "F = A(B + C) + BC + A'B'",
      "F = C + A'B' + AB",
    ]);
    for (const expression of result.alternateDerivationExpressions) {
      expect(equivalent(expression, result.initial)).toBe(true);
    }
  });

  it("reproduces the worked example and validates each law", () => {
    const result = simplify("AB + A(B + C) + B(B + C)");

    expect(result.finalText).toBe("B + AC");
    expect(result.alternateDerivation).toEqual([
      "F = AB + A(B + C) + B(B + C)",
      "F = AB + AB + AC + BB + BC",
      "F = AB + AC + B + BC",
      "F = AC + B(1 + A) + BC",
      "F = AC + B + BC",
      "F = AC + B(1 + C)",
      "F = B + AC",
    ]);
    expect(result.literalCount).toBe(3);
    expect(result.steps.some((step) => step.law === "Distributive Law")).toBe(true);
    expect(result.steps.some((step) => step.law === "Absorption Law")).toBe(true);

    expect(equivalent(result.initial, result.final)).toBe(true);
    for (const step of result.steps) {
      expect(
        equivalent(step.before, step.after),
        `${step.law}: ${step.title}\n${JSON.stringify(step.before)} -> ${JSON.stringify(step.after)}`,
      ).toBe(true);
    }
  });

  it("uses the requested final factorization for the majority example", () => {
    const result = simplify("A'BC + AB'C + ABC' + ABC");

    expect(result.alternateDerivation).toEqual([
      "F = A'BC + AB'C + ABC' + ABC",
      "F = BC(A' + A) + AB'C + ABC'",
      "F = BC + AB'C + ABC'",
      "F = C(B + AB') + ABC'",
      "F = C(B + A) + ABC'",
      "F = BC + AC + ABC'",
      "F = B(C + AC') + AC",
      "F = B(C + A) + AC",
      "F = BC + BA + AC",
    ]);
    for (const expression of result.alternateDerivationExpressions) {
      expect(equivalent(expression, result.initial)).toBe(true);
    }
  });

  it("shows factoring and absorption for complemented products", () => {
    const result = simplify("(AB)' + (A(B + C))' + B(B + C)");

    expect(result.alternateDerivation).toEqual([
      "F = (AB)' + (A(B + C))' + B(B + C)",
      "F = (A' + B') + (A' + B'C') + B(B + C)",
      "F = A' + B' + A' + B'C' + BB + BC",
      "F = A' + B' + B'C' + B + BC",
      "F = A' + B'(1 + C') + B + BC",
      "F = A' + B' + B + BC",
      "F = A' + B' + B(1 + C)",
      "F = A' + B' + B",
      "F = 1",
    ]);
    for (const expression of result.alternateDerivationExpressions) {
      expect(equivalent(expression, result.initial)).toBe(true);
    }
  });

  it("shows each factorization step for the XOR example", () => {
    const result = simplify("AB + A(B ⊕ C) + B(B ⊕ C)");

    expect(result.alternateDerivation).toEqual([
      "F = AB + A(B ⊕ C) + B(B ⊕ C)",
      "F = AB + A(B'C + BC') + B(B'C + BC')",
      "F = AB + AB'C + ABC' + BB'C + BBC'",
      "F = AB + AB'C + ABC' + 0 + BC'",
      "F = AB(1 + C') + AB'C + BC'",
      "F = AB + AB'C + BC'",
      "F = A(B + B'C) + BC'",
      "F = A(B + C) + BC'",
      "F = AB + AC + BC'",
      "F = AC + BC'",
    ]);
  });

  it.each([
    ["A + A'B", "A + B"],
    ["A + A'", "1"],
    ["AA'", "0"],
    ["(A + B)(A + C)", "A + BC"],
    ["A'B'C + A'BC + AB'C + ABC", "C"],
    ["AB + A'BC + ABC'", "AB + BC"],
    ["AB + A'C + BC", "AB + A'C"],
    ["A ⊕ B", "A'B + AB'"],
    ["1", "1"],
    ["0", "0"],
  ])("simplifies %s to %s", (input, expected) => {
    const result = simplify(input);
    expect(result.finalText).toBe(expected);
    expect(equivalent(result.initial, result.final)).toBe(true);
    for (const step of result.steps) {
      expect(equivalent(step.before, step.after), step.title).toBe(true);
    }
  });

  it.each([
    {
      input: "AB + A'C + BC",
      expected: [
        "F = AB + A'C + BC",
        "F = AB + A'C + BC(A + A')",
        "F = AB + A'C + ABC + A'BC",
        "F = A'C + A'BC + AB + ABC",
        "F = A'C(1 + B) + AB(1 + C)",
        "F = A'C + AB",
      ],
    },
    {
      input: "A'B + AC + BC",
      expected: [
        "F = A'B + AC + BC",
        "F = A'B + AC + BC(A + A')",
        "F = A'B + AC + ABC + A'BC",
        "F = A'B + A'BC + AC + ABC",
        "F = A'B(1 + C) + AC(1 + B)",
        "F = A'B + AC",
      ],
    },
  ])("shows expanded consensus derivation for $input", ({ input, expected }) => {
    const result = simplify(input);
    expect(result.alternateDerivation).toEqual(expected);
    for (const expression of result.alternateDerivationExpressions) {
      expect(equivalent(expression, result.initial)).toBe(true);
    }
  });

  it("finds the exact minimum literal count for every 2- and 3-variable function", () => {
    for (const variables of [
      ["A", "B"],
      ["A", "B", "C"],
    ]) {
      const total = 1 << (1 << variables.length);
      for (let mask = 0; mask < total; mask += 1) {
        const minterms: number[] = [];
        for (let minterm = 0; minterm < 1 << variables.length; minterm += 1) {
          if ((mask & (1 << minterm)) !== 0) minterms.push(minterm);
        }
        const input = expressionForMinterms(minterms, variables);
        const result = simplify(input);
        const exact = minimumCover(minterms, variables);

        expect(result.literalCount, `input ${input}`).toBe(exact.literals);
        expect(result.exactMinimum, `input ${input}`).toBe(true);
        expect(equivalent(result.initial, result.final), `input ${input}`).toBe(true);
        for (const step of result.steps) {
          expect(
            equivalent(step.before, step.after),
            `${input} — ${step.law}: ${step.title}`,
          ).toBe(true);
        }
      }
    }
  });

  it("handles random 6-variable functions and reports a proven minimum", () => {
    let seed = 987654321;
    const random = () => {
      seed = (1103515245 * seed + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const variables = ["A", "B", "C", "D", "E", "F"];

    for (let trial = 0; trial < 12; trial += 1) {
      const minterms: number[] = [];
      for (let minterm = 0; minterm < 64; minterm += 1) {
        if (random() > 0.5) minterms.push(minterm);
      }
      const input = expressionForMinterms(minterms, variables);
      const result = simplify(input);
      const exact = minimumCover(minterms, variables);

      expect(result.exactMinimum, `input ${input.slice(0, 50)}`).toBe(true);
      expect(result.literalCount, `input ${input.slice(0, 50)}`).toBe(exact.literals);
      expect(equivalent(result.initial, result.final), `input ${input.slice(0, 50)}`).toBe(true);
    }
  });

  it("keeps exact minimum cost on random 4-variable expressions", () => {
    let seed = 123456789;
    const random = () => {
      seed = (1103515245 * seed + 12345) % 2147483648;
      return seed / 2147483648;
    };

    for (let trial = 0; trial < 150; trial += 1) {
      const mintermCount = Math.floor(random() * 12) + 1;
      const minterms = new Set<number>();
      while (minterms.size < mintermCount) minterms.add(Math.floor(random() * 16));
      const variables = ["A", "B", "C", "D"];
      const input = expressionForMinterms([...minterms].sort((a, b) => a - b), variables);

      const result = simplify(input);
      const exact = minimumCover([...minterms].sort((a, b) => a - b), variables);

      expect(result.literalCount, `input ${input}`).toBe(exact.literals);
      expect(equivalent(result.initial, result.final), `input ${input}`).toBe(true);
    }
  });
});
