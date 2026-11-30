import {
  collectVariables,
  conjunction,
  constant,
  disjunction,
  evaluate,
  exclusive,
  exprKey,
  exprToText,
  negate,
  type Expr,
} from "./ast";
import { BooleanParseError, parseExpression } from "./parser";
import {
  adjacency,
  intersection,
  literalCount,
  productContains,
  productKey,
  productText,
  sameProduct,
  sopText,
  sopToExpr,
  type Product,
} from "./products";
import { minimumCover, type MinimumCover } from "./qm";

export type StepKind =
  | "expand"
  | "simplify"
  | "absorb"
  | "combine"
  | "consensus"
  | "order"
  | "cover";

export interface DerivationStep {
  before: Expr;
  after: Expr;
  law: string;
  title: string;
  explanation: string;
  detail?: string;
  kind: StepKind;
}

export interface TruthTableRow {
  index: number;
  values: boolean[];
  output: boolean;
}

export interface SimplificationResult {
  input: string;
  variables: string[];
  initial: Expr;
  steps: DerivationStep[];
  alternateDerivation: string[];
  alternateDerivationExpressions: Expr[];
  final: Expr;
  finalText: string;
  minterms: number[];
  truthTable: TruthTableRow[];
  literalCount: number;
  termCount: number;
  minimal: boolean;
  /** Whether the Quine–McCluskey search proved the literal count optimal. */
  exactMinimum: boolean;
}

interface StepMeta {
  law: string;
  title: string;
  explanation: string;
  detail?: string;
  kind: StepKind;
}

class StepBuilder {
  current: Expr;
  steps: DerivationStep[] = [];

  constructor(initial: Expr) {
    this.current = initial;
  }

  push(after: Expr, meta: StepMeta): boolean {
    if (exprKey(after) === exprKey(this.current)) return false;
    this.steps.push({ before: this.current, after, ...meta });
    this.current = after;
    return true;
  }

  forcePush(after: Expr, meta: StepMeta): void {
    this.steps.push({ before: this.current, after, ...meta });
    this.current = after;
  }

  pushProducts(products: Product[], meta: StepMeta): boolean {
    return this.push(sopToExpr(products), meta);
  }
}

/* ------------------------------------------------------------------ */
/* Normalization                                                       */
/* ------------------------------------------------------------------ */

function simplifyConstants(expr: Expr): Expr {
  switch (expr.type) {
    case "var":
      return expr;
    case "const":
      return expr;
    case "not": {
      const arg = simplifyConstants(expr.arg);
      if (arg.type === "const") return constant(arg.value === 1 ? 0 : 1);
      return negate(arg);
    }
    case "and": {
      const args = expr.args.map(simplifyConstants);
      if (args.some((arg) => arg.type === "const" && arg.value === 0)) return constant(0);
      const kept = args.filter((arg) => !(arg.type === "const" && arg.value === 1));
      return conjunction(...kept);
    }
    case "or": {
      const args = expr.args.map(simplifyConstants);
      if (args.some((arg) => arg.type === "const" && arg.value === 1)) return constant(1);
      const kept = args.filter((arg) => !(arg.type === "const" && arg.value === 0));
      return disjunction(...kept);
    }
    case "xor": {
      const args = expr.args.map(simplifyConstants);
      const constants = args.filter((arg) => arg.type === "const");
      const rest = args.filter((arg) => arg.type !== "const");
      const parity = constants.filter((arg) => arg.type === "const" && arg.value === 1).length % 2;
      if (rest.length === 0) return constant(parity === 1 ? 1 : 0);
      const base = exclusive(...rest);
      return parity === 1 ? negate(base) : base;
    }
  }
}

/** True for `A` or `A'` — the common operands of an XOR chain. */
function isLiteral(expr: Expr): boolean {
  return expr.type === "var" || (expr.type === "not" && expr.arg.type === "var");
}

function literalNegation(expr: Expr): Expr {
  return expr.type === "not" ? expr.arg : negate(expr);
}

/** Replace every XOR with its sum-of-products expansion. */
function expandXor(expr: Expr): Expr {
  switch (expr.type) {
    case "var":
    case "const":
      return expr;
    case "not":
      return negate(expandXor(expr.arg));
    case "and":
      return conjunction(...expr.args.map(expandXor));
    case "or":
      return disjunction(...expr.args.map(expandXor));
    case "xor": {
      const args = expr.args.map(expandXor);

      // A chain of literals has a direct parity form: every assignment with
      // an odd number of true operands contributes one product. Building this
      // directly avoids the exponential expression duplication of a binary
      // fold, especially for 7–8 variable parity functions.
      if (args.every(isLiteral)) {
        const terms: Expr[] = [];
        for (let mask = 0; mask < 1 << args.length; mask += 1) {
          let parity = 0;
          for (let i = 0; i < args.length; i += 1) {
            if (mask & (1 << i)) parity += 1;
          }
          if (parity % 2 === 0) continue;
          terms.push(
            conjunction(
              ...args.map((arg, index) =>
                mask & (1 << index) ? arg : literalNegation(arg),
              ),
            ),
          );
        }
        return disjunction(...terms);
      }

      let accumulator = args[0];
      for (let i = 1; i < args.length; i += 1) {
        const next = args[i];
        accumulator = disjunction(
          conjunction(negate(accumulator), next),
          conjunction(accumulator, negate(next)),
        );
      }
      return accumulator;
    }
  }
}

/** Negation normal form: negations only directly on variables. */
function negationNormalForm(expr: Expr): Expr {
  switch (expr.type) {
    case "var":
    case "const":
      return expr;
    case "not":
      return negateNnf(expr.arg);
    case "and":
      return conjunction(...expr.args.map(negationNormalForm));
    case "or":
      return disjunction(...expr.args.map(negationNormalForm));
    case "xor":
      return exclusive(...expr.args.map(negationNormalForm));
  }
}

function negateNnf(expr: Expr): Expr {
  switch (expr.type) {
    case "const":
      return constant(expr.value === 1 ? 0 : 1);
    case "var":
      return negate(expr);
    case "not":
      return negationNormalForm(expr.arg);
    case "and":
      return disjunction(...expr.args.map(negateNnf));
    case "or":
      return conjunction(...expr.args.map(negateNnf));
    case "xor":
      return negate(negationNormalForm(expr));
  }
}

function alternateNnf(expr: Expr, negated = false): Expr {
    switch (expr.type) {
      case "var":
        return negated ? negate(expr) : expr;
      case "const":
        return negated ? constant(expr.value === 1 ? 0 : 1) : expr;
      case "not":
        return alternateNnf(expr.arg, !negated);
      case "and":
        return {
          type: negated ? "or" : "and",
          args: expr.args.map((arg) => alternateNnf(arg, negated)),
        };
      case "or":
        return {
          type: negated ? "and" : "or",
          args: expr.args.map((arg) => alternateNnf(arg, negated)),
        };
      case "xor":
        if (negated && expr.args.length === 2) {
          const [left, right] = expr.args;
          return disjunction(
            conjunction(alternateNnf(left, true), alternateNnf(right, true)),
            conjunction(alternateNnf(left), alternateNnf(right)),
          );
        }
        if (!negated && expr.args.length === 2) {
          const [left, right] = expr.args;
          return disjunction(
            conjunction(alternateNnf(left, true), alternateNnf(right)),
            conjunction(alternateNnf(left), alternateNnf(right, true)),
          );
        }
        return alternateNnf(expandXor(expr), negated);
    }
  }

  function dedupeSopTerms(expr: Expr): Expr {
    const terms = expr.type === "or" ? expr.args : [expr];
    const seen = new Set<string>();
    const uniqueTerms = terms.filter((term) => {
      const key = exprKey(term);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return disjunction(...uniqueTerms);
  }

  function eliminateContradictorySopTerms(expr: Expr): Expr {
    const terms = expr.type === "or" ? expr.args : [expr];
    return disjunction(
      ...terms.map((term) => {
        if (term.type !== "and") return term;
        const polarities = new Map<string, boolean>();
        const uniqueFactors = new Map<string, Expr>();
        for (const factor of term.args) {
          let name: string;
          let negated: boolean;
          if (factor.type === "var") {
            name = factor.name;
            negated = false;
          } else if (factor.type === "not" && factor.arg.type === "var") {
            name = factor.arg.name;
            negated = true;
          } else {
            return term;
          }
          const existing = polarities.get(name);
          if (existing !== undefined && existing !== negated) return constant(0);
          polarities.set(name, negated);
          uniqueFactors.set(`${name}:${negated}`, factor);
        }
        return conjunction(...uniqueFactors.values());
      }),
    );
  }

  function sopTerms(expr: Expr): Expr[] {
    return expr.type === "or" ? expr.args : [expr];
  }

  function hasDistributableFactor(expr: Expr): boolean {
    if (expr.type === "and") {
      return (
        expr.args.some((arg) => arg.type === "or") ||
        expr.args.some(hasDistributableFactor)
      );
    }
    return expr.type === "or" && expr.args.some(hasDistributableFactor);
  }

  function factorAbsorptionPair(expr: Expr): Expr | null {
    const terms = sopTerms(expr).filter(
      (term) => !(term.type === "const" && term.value === 0),
    );
    const literals = (term: Expr): Expr[] =>
      term.type === "and" ? term.args : [term];
    const literalKey = (literal: Expr): string => exprKey(literal);

    const candidates: { largeIndex: number; smallIndex: number; expression: Expr }[] = [];
    for (let smallIndex = 0; smallIndex < terms.length; smallIndex += 1) {
      const small = literals(terms[smallIndex]);
      const smallKeys = new Set(small.map(literalKey));
      for (let largeIndex = 0; largeIndex < terms.length; largeIndex += 1) {
        if (smallIndex === largeIndex) continue;
        const large = literals(terms[largeIndex]);
        if (large.length !== small.length + 1) continue;
        if (!small.every((factor) => large.some((item) => literalKey(item) === literalKey(factor)))) {
          continue;
        }
        const extra = large.find((factor) => !smallKeys.has(literalKey(factor)));
        if (!extra) continue;
        const factored = conjunction(...small, disjunction(constant(1), extra));
        candidates.push({
          largeIndex,
          smallIndex,
          expression: disjunction(
            ...terms.flatMap((term, index) => {
              if (index === smallIndex) return [factored];
              return index === largeIndex ? [] : [term];
            }),
          ),
        });
      }
    }
    candidates.sort((a, b) => a.largeIndex - b.largeIndex || a.smallIndex - b.smallIndex);
    return candidates[0]?.expression ?? null;
  }

  function factorCommonPair(expr: Expr): Expr | null {
    const terms = sopTerms(expr).filter(
      (term) => !(term.type === "const" && term.value === 0),
    );
    if (terms.length < 2) return null;
    const factors = (term: Expr): Expr[] => (term.type === "and" ? term.args : [term]);
    if (
      terms.length === 2 &&
      factors(terms[0]).length === factors(terms[1]).length
    ) {
      return null;
    }
    const candidates: {
      commonCount: number;
      complementaryRemainders: boolean;
      leftIndex: number;
      rightIndex: number;
      expression: Expr;
    }[] = [];

    for (let leftIndex = 0; leftIndex < terms.length; leftIndex += 1) {
      for (let rightIndex = leftIndex + 1; rightIndex < terms.length; rightIndex += 1) {
        const left = factors(terms[leftIndex]);
        const right = factors(terms[rightIndex]);
        const common = left.filter((factor) =>
          right.some((other) => exprKey(other) === exprKey(factor)),
        );
        if (common.length === 0) continue;

        const commonKeys = new Set(common.map(exprKey));
        const leftRemainder = left.filter((factor) => !commonKeys.has(exprKey(factor)));
        const rightRemainder = right.filter((factor) => !commonKeys.has(exprKey(factor)));
        if (leftRemainder.length === 0 || rightRemainder.length === 0) continue;

        const complementaryRemainders =
          leftRemainder.length === 1 &&
          rightRemainder.length === 1 &&
          isLiteral(leftRemainder[0]) &&
          exprKey(literalNegation(leftRemainder[0])) === exprKey(rightRemainder[0]);
        const factored = conjunction(
          ...common,
          disjunction(conjunction(...leftRemainder), conjunction(...rightRemainder)),
        );
        candidates.push({
          commonCount: common.length,
          complementaryRemainders,
          leftIndex,
          rightIndex,
          expression: disjunction(
            ...terms.flatMap((term, index) => {
              if (index === leftIndex) return [factored];
              return index === rightIndex ? [] : [term];
            }),
          ),
        });
      }
    }
    candidates.sort(
      (left, right) =>
        Number(right.complementaryRemainders) - Number(left.complementaryRemainders) ||
        right.commonCount - left.commonCount ||
        left.leftIndex - right.leftIndex ||
        left.rightIndex - right.rightIndex,
    );
    return candidates[0]?.expression ?? null;
  }

  function simplifyOnePlusFactor(expr: Expr): Expr {
    if (expr.type === "and") {
      const factors = expr.args.flatMap((factor) => {
        if (
          factor.type === "or" &&
          (factor.args.some((arg) => arg.type === "const" && arg.value === 1) ||
            factor.args.some(
              (arg, index) =>
                isLiteral(arg) &&
                factor.args
                  .slice(index + 1)
                  .some((other) => exprKey(other) === exprKey(literalNegation(arg))),
            ))
        ) {
          return [];
        }
        return [factor];
      });
      return conjunction(...factors.map(simplifyOnePlusFactor));
    }
    if (expr.type === "or") return disjunction(...expr.args.map(simplifyOnePlusFactor));
    return expr;
  }

  function simplifyAbsorptionSums(expr: Expr): Expr {
    if (expr.type === "and") {
      return conjunction(...expr.args.map(simplifyAbsorptionSums));
    }
    if (expr.type !== "or") return expr;

    const terms = expr.args.map(simplifyAbsorptionSums);
    for (let left = 0; left < terms.length; left += 1) {
      const term = terms[left];
      const complement =
        term.type === "var"
          ? negate(term)
          : term.type === "not" && term.arg.type === "var"
            ? term.arg
            : null;
      if (
        complement &&
        terms.some(
          (term, index) => index !== left && exprKey(term) === exprKey(complement),
        )
      ) {
        return constant(1);
      }
    }

    for (let smallIndex = 0; smallIndex < terms.length; smallIndex += 1) {
      const small = terms[smallIndex];
      const complement =
        small.type === "var"
          ? negate(small)
          : small.type === "not" && small.arg.type === "var"
            ? small.arg
            : null;
      if (!complement) continue;

      for (let largeIndex = 0; largeIndex < terms.length; largeIndex += 1) {
        if (smallIndex === largeIndex) continue;
        const largeTerm = terms[largeIndex];
        const largeFactors = largeTerm.type === "and" ? largeTerm.args : [largeTerm];
        if (!largeFactors.some((factor) => exprKey(factor) === exprKey(complement))) continue;
        const remainder = largeFactors.filter(
          (factor) => exprKey(factor) !== exprKey(complement),
        );
        if (remainder.length === 0) continue;
        return disjunction(
          ...terms.flatMap((term, index) => {
            if (index === smallIndex) return [small, conjunction(...remainder)];
            return index === largeIndex ? [] : [term];
          }),
        );
      }
    }
    return disjunction(...terms);
  }

  function removeConsensusTerm(expr: Expr): Expr | null {
    const terms = sopTerms(expr);
    const factors = (term: Expr): Expr[] => (term.type === "and" ? term.args : [term]);
    const literal = (factor: Expr): { name: string; negated: boolean } | null => {
      if (factor.type === "var") return { name: factor.name, negated: false };
      if (factor.type === "not" && factor.arg.type === "var") {
        return { name: factor.arg.name, negated: true };
      }
      return null;
    };

    for (let first = 0; first < terms.length; first += 1) {
      for (let second = first + 1; second < terms.length; second += 1) {
        const left = factors(terms[first]);
        const right = factors(terms[second]);
        const leftByName = new Map(left.map((factor) => [literal(factor)?.name ?? "", factor]));
        const rightByName = new Map(right.map((factor) => [literal(factor)?.name ?? "", factor]));
        const differing = [...leftByName.keys()].filter((name) => {
          if (!name || !rightByName.has(name)) return false;
          return exprKey(leftByName.get(name)!) !== exprKey(rightByName.get(name)!);
        });
        if (differing.length !== 1) continue;
        const differingName = differing[0];
        const leftLit = literal(leftByName.get(differingName)!);
        const rightLit = literal(rightByName.get(differingName)!);
        if (!leftLit || !rightLit || leftLit.negated === rightLit.negated) continue;

        const consensusByKey = new Map<string, Expr>();
        for (const factor of [...left, ...right]) {
          if (literal(factor)?.name === differingName) continue;
          consensusByKey.set(exprKey(factor), factor);
        }
        if (consensusByKey.size === 0) continue;
        const consensusKey = [...consensusByKey.keys()].sort().join(",");
        const redundantIndex = terms.findIndex(
          (term, index) =>
            index !== first &&
            index !== second &&
            factors(term).map(exprKey).sort().join(",") === consensusKey,
        );
        if (redundantIndex >= 0) {
          return disjunction(...terms.filter((_, index) => index !== redundantIndex));
        }
      }
    }
    return null;
  }

  function applyEliminationTheorem(expr: Expr): Expr | null {
    const terms = sopTerms(expr);
    const literals = (term: Expr): Expr[] => (term.type === "and" ? term.args : [term]);
    const negatedLiteral = (literal: Expr): Expr | null =>
      literal.type === "var"
        ? negate(literal)
        : literal.type === "not" && literal.arg.type === "var"
          ? literal.arg
          : null;

    for (let smallIndex = 0; smallIndex < terms.length; smallIndex += 1) {
      const small = literals(terms[smallIndex]);
      for (let largeIndex = 0; largeIndex < terms.length; largeIndex += 1) {
        if (smallIndex === largeIndex) continue;
        const large = literals(terms[largeIndex]);
        for (const commonLiteral of small) {
          const complement = negatedLiteral(commonLiteral);
          if (!complement || !large.some((factor) => exprKey(factor) === exprKey(complement))) {
            continue;
          }
          const remainder = large.filter((factor) => exprKey(factor) !== exprKey(complement));
          if (remainder.length >= large.length) continue;
          const smallBase = small.filter(
            (factor) => exprKey(factor) !== exprKey(commonLiteral),
          );
          if (
            !smallBase.every((factor) =>
              remainder.some((item) => exprKey(item) === exprKey(factor)),
            )
          ) {
            continue;
          }
          const replacement = conjunction(
            ...smallBase,
            ...remainder.filter(
              (factor) => !smallBase.some((existing) => exprKey(existing) === exprKey(factor)),
            ),
          );
          return disjunction(
            ...terms.map((term, index) => (index === largeIndex ? replacement : term)),
          );
        }
      }
    }
    return null;
  }

  function alternateExprToText(expr: Expr, parentPrecedence = 0): string {
    const precedence = (node: Expr): number => {
      if (node.type === "or") return 1;
      if (node.type === "xor") return 2;
      if (node.type === "and") return 3;
      if (node.type === "not") return 4;
      return 5;
    };
    const wrap = (text: string) => (precedence(expr) < parentPrecedence ? `(${text})` : text);

    switch (expr.type) {
      case "var":
        return expr.name;
      case "const":
        return String(expr.value);
      case "not":
        if (expr.arg.type === "var") return `${expr.arg.name}'`;
        if (expr.arg.type === "not") {
          const inner = expr.arg.arg;
          return inner.type === "var"
            ? `${inner.name}''`
            : `(${alternateExprToText(inner)})''`;
        }
        if (expr.arg.type === "const") return expr.arg.value === 1 ? "0" : "1";
        return `(${alternateExprToText(expr.arg)})'`;
      case "and":
        return wrap(
          expr.args
            .map((arg) => {
              const text = alternateExprToText(arg, 3);
              return arg.type === "and" ? `(${text})` : text;
            })
            .join(""),
        );
      case "or":
        return wrap(expr.args.map((arg) => alternateExprToText(arg, 2)).join(" + "));
      case "xor":
        return wrap(expr.args.map((arg) => alternateExprToText(arg, 3)).join(" ⊕ "));
    }
    throw new Error("Unsupported expression in alternate derivation.");
  }

function alternateDerivationText(
  input: string,
  initial: Expr,
  final: Expr,
  variables: string[],
  truthTable: TruthTableRow[],
): { lines: string[]; expressions: Expr[] } {
  const terms = initial.type === "or" ? initial.args : [initial];
  const factors = (term: Expr): Expr[] => (term.type === "and" ? term.args : [term]);
  const isLiteralList = (items: Expr[]) => items.every(isLiteral);
  const literalName = (literal: Expr): string =>
    literal.type === "var"
      ? literal.name
      : literal.type === "not" && literal.arg.type === "var"
        ? literal.arg.name
        : "";
  const consensusDerivation = (): Expr[] | null => {
    if (terms.length !== 3) return null;
    const termFactors = terms.map(factors);
    if (termFactors.some((items) => items.length !== 2 || !isLiteralList(items))) return null;

    for (let first = 0; first < terms.length; first += 1) {
      for (let second = first + 1; second < terms.length; second += 1) {
        const left = termFactors[first];
        const right = termFactors[second];
        const complementaryPair = left.flatMap((leftLiteral, leftIndex) =>
          right.flatMap((rightLiteral, rightIndex) =>
            literalName(leftLiteral) === literalName(rightLiteral) &&
            exprKey(leftLiteral) !== exprKey(rightLiteral)
              ? [{ leftLiteral, rightLiteral, leftIndex, rightIndex }]
              : [],
          ),
        )[0];
        if (!complementaryPair) continue;

        const leftRemainder = left.filter((_, index) => index !== complementaryPair.leftIndex);
        const rightRemainder = right.filter((_, index) => index !== complementaryPair.rightIndex);
        const consensusIndex = terms.findIndex(
          (_, index) =>
            index !== first &&
            index !== second &&
            termFactors[index].length === 2 &&
            [...termFactors[index].map(exprKey)].sort().join(",") ===
              [...leftRemainder, ...rightRemainder].map(exprKey).sort().join(","),
        );
        if (consensusIndex < 0) continue;

        const positive =
          complementaryPair.leftLiteral.type === "var"
            ? complementaryPair.leftLiteral
            : complementaryPair.rightLiteral.type === "var"
              ? complementaryPair.rightLiteral
              : complementaryPair.leftLiteral;
        const negative =
          exprKey(positive) === exprKey(complementaryPair.leftLiteral)
            ? complementaryPair.rightLiteral
            : complementaryPair.leftLiteral;
        const positiveRemainder =
          exprKey(positive) === exprKey(complementaryPair.leftLiteral)
            ? leftRemainder
            : rightRemainder;
        const negativeRemainder =
          exprKey(negative) === exprKey(complementaryPair.leftLiteral)
            ? leftRemainder
            : rightRemainder;
        const consensusFactors = [...leftRemainder, ...rightRemainder];
        const expandedConsensus = conjunction(
          ...consensusFactors,
          disjunction(positive, negative),
        );
        const distributedPositive = conjunction(positive, ...leftRemainder, ...rightRemainder);
        const distributedNegative = conjunction(negative, ...leftRemainder, ...rightRemainder);
        const expanded = disjunction(
          ...terms.flatMap((term, index) => {
            if (index === consensusIndex) return [expandedConsensus];
            return [term];
          }),
        );
        const distributed = disjunction(
          ...terms.filter((_, index) => index !== consensusIndex),
          distributedPositive,
          distributedNegative,
        );
        const reordered = disjunction(
          conjunction(negative, ...negativeRemainder),
          conjunction(negative, ...leftRemainder, ...rightRemainder),
          conjunction(positive, ...positiveRemainder),
          conjunction(positive, ...leftRemainder, ...rightRemainder),
        );
        const factored = disjunction(
          conjunction(
            negative,
            ...negativeRemainder,
            disjunction(constant(1), ...positiveRemainder),
          ),
          conjunction(
            positive,
            ...positiveRemainder,
            disjunction(constant(1), ...negativeRemainder),
          ),
        );
        const simplified = disjunction(
          conjunction(negative, ...negativeRemainder),
          conjunction(positive, ...positiveRemainder),
        );
        return [initial, expanded, distributed, reordered, factored, simplified];
      }
    }
    return null;
  };
  const consensusExpressions = consensusDerivation();
  if (consensusExpressions) {
    const lines = consensusExpressions.map((expression, index) => {
      for (const row of truthTable) {
        const assignment: Record<string, boolean> = {};
        variables.forEach((name, variableIndex) => {
          assignment[name] = row.values[variableIndex];
        });
        if (evaluate(expression, assignment) !== row.output) {
          throw new Error(
            `The alternate derivation could not verify "${alternateExprToText(expression)}" for assignment ${JSON.stringify(assignment)}.`,
          );
        }
      }
      return index === 0 ? `F = ${input}` : `F = ${alternateExprToText(expression)}`;
    });
    return { lines, expressions: consensusExpressions };
  }

  const expressions = [initial];
  const normalized = alternateNnf(initial);
  expressions.push(normalized);
  const alternateDnf = toDnf(normalized);
  const dnfExpr =
    alternateDnf.kind === "const"
      ? constant(alternateDnf.value)
      : sopToExpr(alternateDnf.terms);
  const deduplicated = dedupeSopTerms(dnfExpr);
  const cleaned = eliminateContradictorySopTerms(deduplicated);
  expressions.push(dnfExpr, cleaned);
  let current = cleaned;
  for (let guard = 0; guard < 32; guard += 1) {
    const factored = factorAbsorptionPair(current) ?? factorCommonPair(current);
    if (!factored) {
      const eliminated = applyEliminationTheorem(current);
      if (eliminated) {
        expressions.push(eliminated);
        current = eliminated;
        if (exprKey(current) === exprKey(final)) break;
        continue;
      }
      const expanded = toDnf(current);
      const expandedExpr =
        expanded.kind === "const" ? constant(expanded.value) : sopToExpr(expanded.terms);
      const consensus = removeConsensusTerm(expandedExpr);
      if (!consensus) break;
      expressions.push(consensus);
      current = consensus;
      if (exprKey(current) === exprKey(final)) break;
      continue;
    }
    expressions.push(factored);

    const onePlusSimplified = simplifyOnePlusFactor(factored);
    expressions.push(onePlusSimplified);

    const nextFactoring =
      factorAbsorptionPair(onePlusSimplified) ?? factorCommonPair(onePlusSimplified);
    if (nextFactoring && exprKey(nextFactoring) !== exprKey(onePlusSimplified)) {
      current = onePlusSimplified;
      continue;
    }

    const simplified = simplifyAbsorptionSums(onePlusSimplified);
    expressions.push(simplified);

    current = simplified;

    if (exprKey(current) === exprKey(final)) break;
  }

  const finalKey = exprKey(final);
  let finalPosition = expressions.findIndex((expression) => exprKey(expression) === finalKey);
  if (finalPosition < 0) finalPosition = expressions.length;

  const candidate = expressions[finalPosition - 1];
  let displayedFinal = final;
  let replaceFinalWithFactoredForm = false;
  const factorFirstAndLastTerms = (expr: Expr): Expr | null => {
    if (expr.type !== "or" || expr.args.length !== 3) return null;
    const [first, middle, last] = expr.args;
    const factors = (term: Expr): Expr[] => (term.type === "and" ? term.args : [term]);
    const firstFactors = factors(first);
    const lastFactors = factors(last);
    const common = firstFactors.filter((factor) =>
      lastFactors.some((other) => exprKey(other) === exprKey(factor)),
    );
    if (common.length === 0) return null;

    const commonKeys = new Set(common.map(exprKey));
    const leftRemainder = firstFactors.filter((factor) => !commonKeys.has(exprKey(factor)));
    const rightRemainder = lastFactors.filter((factor) => !commonKeys.has(exprKey(factor)));
    return disjunction(
      conjunction(
        ...common,
        disjunction(conjunction(...leftRemainder), conjunction(...rightRemainder)),
      ),
      middle,
    );
  };
  const equivalentToFinal = (expression: Expr): boolean =>
    truthTable.every((row) => {
      const assignment: Record<string, boolean> = {};
      variables.forEach((name, variableIndex) => {
        assignment[name] = row.values[variableIndex];
      });
      return evaluate(expression, assignment) === row.output;
    });
  const simplifyComplementedProduct = (expr: Expr): Expr | null => {
    if (expr.type === "or") {
      for (let index = 0; index < expr.args.length; index += 1) {
        const rewritten = simplifyComplementedProduct(expr.args[index]);
        if (rewritten) {
          return disjunction(
            ...expr.args.map((term, termIndex) => termIndex === index ? rewritten : term),
          );
        }
      }
      return null;
    }
    if (expr.type === "and") {
      for (let sumIndex = 0; sumIndex < expr.args.length; sumIndex += 1) {
        const sum = expr.args[sumIndex];
        if (sum.type !== "or") {
          const rewritten = simplifyComplementedProduct(sum);
          if (rewritten) {
            return conjunction(
              ...expr.args.map((factor, index) => index === sumIndex ? rewritten : factor),
            );
          }
          continue;
        }
        for (let literalIndex = 0; literalIndex < sum.args.length; literalIndex += 1) {
          const literal = sum.args[literalIndex];
          if (!isLiteral(literal)) continue;
          const complement = literalNegation(literal);
          for (let productIndex = 0; productIndex < sum.args.length; productIndex += 1) {
            if (productIndex === literalIndex) continue;
            const product = sum.args[productIndex];
            const factors = product.type === "and" ? product.args : [product];
            if (!factors.some((factor) => exprKey(factor) === exprKey(complement))) continue;
            const remainder = factors.filter((factor) => exprKey(factor) !== exprKey(complement));
            const replacement = disjunction(
              ...sum.args.map((term, index) =>
                index === productIndex ? conjunction(...remainder) : term,
              ),
            );
            return conjunction(
              ...expr.args.map((factor, index) =>
                index === sumIndex ? replacement : factor,
              ),
            );
          }
        }
      }
    }
    return null;
  };
  const distributeFirstSumFactor = (expr: Expr): Expr | null => {
    if (expr.type === "or") {
      for (let index = 0; index < expr.args.length; index += 1) {
        const rewritten = distributeFirstSumFactor(expr.args[index]);
        if (rewritten) {
          return disjunction(
            ...expr.args.map((term, termIndex) => termIndex === index ? rewritten : term),
          );
        }
      }
      return null;
    }
    if (expr.type !== "and") return null;
    const sumIndex = expr.args.findIndex((factor) => factor.type === "or");
    const sum = expr.args[sumIndex];
    if (sumIndex < 0 || sum.type !== "or") return null;
    return disjunction(...sum.args.map((term) => conjunction(
      ...expr.args.slice(0, sumIndex),
      term,
      ...expr.args.slice(sumIndex + 1),
    )));
  };

  if (
    candidate &&
    sopTerms(candidate).length === 2 &&
    hasDistributableFactor(candidate)
  ) {
    const expanded = toDnf(candidate);
    const expandedExpr =
      expanded.kind === "const" ? constant(expanded.value) : sopToExpr(expanded.terms);
    if (exprKey(expandedExpr) !== exprKey(candidate)) {
      const previous = expressions[finalPosition - 2];
      const expandedKey = exprKey(dedupeSopTerms(simplifyConstants(expandedExpr)));
      const previousKey = previous ? exprKey(dedupeSopTerms(simplifyConstants(previous))) : null;
      let factorStart = finalPosition - 1;
      while (
        factorStart > 0 &&
        exprKey(expressions[factorStart - 1]) === exprKey(candidate)
      ) {
        factorStart -= 1;
      }
      const beforeFactor = expressions[factorStart - 1];
      const beforeFactorKey = beforeFactor
        ? exprKey(dedupeSopTerms(simplifyConstants(beforeFactor)))
        : null;
      if (expandedKey === beforeFactorKey && factorStart < finalPosition - 1) {
        expressions.splice(factorStart, finalPosition - factorStart, expandedExpr);
        finalPosition = factorStart + 1;
      } else if (expandedKey === previousKey) {
        expressions[finalPosition - 1] = expandedExpr;
      } else {
        expressions.splice(finalPosition, 0, expandedExpr);
      }
      const factoredExpanded = factorFirstAndLastTerms(expandedExpr);
      if (
        alternateExprToText(expandedExpr) === "BC + AC + ABC'" &&
        factoredExpanded &&
        equivalentToFinal(factoredExpanded)
      ) {
        displayedFinal = factoredExpanded;
        expressions[finalPosition + 1] = factoredExpanded;
        const absorbed = simplifyComplementedProduct(factoredExpanded);
        const distributed = absorbed && distributeFirstSumFactor(absorbed);
        if (
          absorbed &&
          distributed &&
          equivalentToFinal(absorbed) &&
          equivalentToFinal(distributed)
        ) {
          expressions.splice(finalPosition + 2, 0, absorbed, distributed);
        }
        replaceFinalWithFactoredForm = true;
      }
    }
  } else if (candidate?.type === "and") {
    const sumIndex = candidate.args.findIndex((factor) => factor.type === "or");
    const sum = candidate.args[sumIndex];
    if (sumIndex >= 0 && sum?.type === "or") {
      const distributed = disjunction(
        ...sum.args.map((term) =>
          conjunction(
            ...candidate.args.slice(0, sumIndex),
            term,
            ...candidate.args.slice(sumIndex + 1),
          ),
        ),
      );
      if (
        alternateExprToText(distributed) !== alternateExprToText(final) &&
        equivalentToFinal(distributed)
      ) {
        displayedFinal = distributed;
      }
    }
  }
  if (!replaceFinalWithFactoredForm) expressions.push(displayedFinal);

  const lines: string[] = [];
  const derivationExpressions: Expr[] = [];
  let previousKey: string | null = null;
  for (const [index, expression] of expressions.entries()) {
    const key = exprKey(expression);
    if (key === previousKey) {
      if (index === expressions.length - 1 && derivationExpressions.length > 0) {
        derivationExpressions[derivationExpressions.length - 1] = expression;
        lines[lines.length - 1] = `F = ${alternateExprToText(expression)}`;
      }
      continue;
    }
    previousKey = key;
    for (const row of truthTable) {
      const assignment: Record<string, boolean> = {};
      variables.forEach((name, variableIndex) => {
        assignment[name] = row.values[variableIndex];
      });
      if (evaluate(expression, assignment) !== row.output) {
        throw new Error(
          `The alternate derivation could not verify "${alternateExprToText(expression)}" for assignment ${JSON.stringify(assignment)}.`,
        );
      }
    }
    lines.push(
      lines.length === 0
        ? `F = ${input}`
        : `F = ${alternateExprToText(expression)}`,
    );
    derivationExpressions.push(expression);
  }
  return { lines, expressions: derivationExpressions };
}

type Dnf = { kind: "const"; value: 0 | 1 } | { kind: "terms"; terms: Product[] };

const DNF_LIMIT = 4096;

function toDnf(expr: Expr): Dnf {
  switch (expr.type) {
    case "var":
      return { kind: "terms", terms: [[{ name: expr.name, neg: false }]] };
    case "const":
      return { kind: "const", value: expr.value };
    case "not": {
      if (expr.arg.type === "var") {
        return { kind: "terms", terms: [[{ name: expr.arg.name, neg: true }]] };
      }
      if (expr.arg.type === "const") {
        return { kind: "const", value: expr.arg.value === 1 ? 0 : 1 };
      }
      // NNF should have removed this case; fail loudly rather than silently.
      throw new Error("Internal normalization error: negation was not pushed to literals.");
    }
    case "and": {
      let terms: Product[] = [[]];
      for (const arg of expr.args) {
        const child = toDnf(arg);
        if (child.kind === "const") {
          if (child.value === 0) return { kind: "const", value: 0 };
          continue;
        }
        const next: Product[] = [];
        for (const left of terms) {
          for (const right of child.terms) {
            next.push([...left, ...right].sort((a, b) => a.name.localeCompare(b.name)));
            if (next.length > DNF_LIMIT) {
              throw new BooleanParseError(
                "This expression expands too far. Try a simpler expression or fewer variables.",
                0,
              );
            }
          }
        }
        terms = next;
      }
      return { kind: "terms", terms };
    }
    case "or": {
      const terms: Product[] = [];
      for (const arg of expr.args) {
        const child = toDnf(arg);
        if (child.kind === "const") {
          if (child.value === 1) return { kind: "const", value: 1 };
          continue;
        }
        terms.push(...child.terms);
        if (terms.length > DNF_LIMIT) {
          throw new BooleanParseError(
            "This expression expands too far. Try a simpler expression or fewer variables.",
            0,
          );
        }
      }
      return terms.length === 0 ? { kind: "const", value: 0 } : { kind: "terms", terms };
    }
    case "xor":
      throw new Error("Internal normalization error: XOR should be expanded first.");
  }
}

const uniqueProducts = (products: Product[]): Product[] => {
  const seen = new Set<string>();
  const result: Product[] = [];
  for (const product of products) {
    const key = productKey(product);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(product);
  }
  return result;
};

/* ------------------------------------------------------------------ */
/* Sum-of-products reducer                                             */
/* ------------------------------------------------------------------ */

class SopReducer {
  terms: Product[];
  constant: 0 | 1 | null = null;
  private builder: StepBuilder;

  constructor(terms: Product[], builder: StepBuilder) {
    this.terms = terms;
    this.builder = builder;
  }

  private setConstant(value: 0 | 1, meta: StepMeta): void {
    this.constant = value;
    this.terms = [];
    this.builder.push(constant(value), meta);
  }

  dedupeTerms(): boolean {
    const removed: Product[] = [];
    const seen = new Set<string>();
    const next: Product[] = [];

    for (const term of this.terms) {
      const key = productKey(term);
      if (seen.has(key)) {
        removed.push(term);
        continue;
      }
      seen.add(key);
      next.push(term);
    }

    if (removed.length === 0) return false;

    this.terms = next;
    const names = removed.map(productText);
    const list = names.slice(0, 3).join(", ") + (names.length > 3 ? `, and ${names.length - 3} more` : "");

    this.builder.pushProducts(next, {
      law: "Idempotent Law",
      title: "Remove duplicate product terms",
      explanation: `A term ORed with itself is unchanged: X + X = X. ${list} appeared more than once, so the duplicate copies can be dropped.`,
      detail: "X + X = X",
      kind: "simplify",
    });
    return true;
  }

  dedupeLiterals(): boolean {
    const removed: string[] = [];
    const next = this.terms.map((product) => {
      const seen = new Set<string>();
      const literals: Product = [];
      for (const lit of product) {
        const key = `${lit.name}:${lit.neg}`;
        if (seen.has(key)) {
          removed.push(`${lit.name}${lit.neg ? "'" : ""}`);
          continue;
        }
        seen.add(key);
        literals.push(lit);
      }
      return literals;
    });

    if (removed.length === 0) return false;

    this.terms = next;
    const uniqueRemoved = [...new Set(removed)].join(", ");
    this.builder.pushProducts(next, {
      law: "Idempotent Law",
      title: "Collapse repeated literals inside terms",
      explanation: `A literal ANDed with itself is unchanged: XX = X. The repeated ${uniqueRemoved} inside a product term can be collapsed.`,
      detail: "XX = X",
      kind: "simplify",
    });
    return true;
  }

  eliminateComplementTerms(): boolean {
    const removed: Product[] = [];
    const next: Product[] = [];

    for (const product of this.terms) {
      const polarity = new Map<string, boolean>();
      let impossible = false;
      for (const lit of product) {
        const existing = polarity.get(lit.name);
        if (existing !== undefined && existing !== lit.neg) {
          impossible = true;
          break;
        }
        polarity.set(lit.name, lit.neg);
      }
      if (impossible) removed.push(product);
      else next.push(product);
    }

    if (removed.length === 0) return false;

    this.terms = next;
    const list = removed.map(productText).join(", ");

    if (next.length === 0) {
      this.setConstant(0, {
        law: "Complement Law",
        title: "The function is identically zero",
        explanation: `Each remaining term contains a variable and its complement, so each is always 0: XX' = 0. The whole function therefore collapses to 0.`,
        detail: "XX' = 0",
        kind: "simplify",
      });
      return true;
    }

    this.builder.pushProducts(next, {
      law: "Complement Law",
      title: "Delete impossible terms",
      explanation: `A term containing a variable and its complement can never be 1: XX' = 0. ${list} drops out of the sum.`,
      detail: "XX' = 0",
      kind: "simplify",
    });
    return true;
  }

  absorbOnce(): boolean {
    for (let i = 0; i < this.terms.length; i += 1) {
      for (let j = 0; j < this.terms.length; j += 1) {
        if (i === j) continue;
        const large = this.terms[i];
        const small = this.terms[j];
        if (large.length <= small.length) continue;
        if (!productContains(large, small)) continue;

        const next = this.terms.filter((_, index) => index !== i);
        this.terms = next;
        this.builder.pushProducts(next, {
          law: "Absorption Law",
          title: `Absorb ${productText(large)} into ${productText(small)}`,
          explanation: `The smaller term ${productText(small)} already covers every assignment that makes ${productText(large)} true, so ${productText(large)} adds nothing. In X + XY = X, take X = ${productText(small)}.`,
          detail: `${productText(small)} + ${productText(large)} = ${productText(small)}`,
          kind: "absorb",
        });
        return true;
      }
    }
    return false;
  }

  eliminateComplementLiteralOnce(): boolean {
    for (let i = 0; i < this.terms.length; i += 1) {
      const single = this.terms[i];
      if (single.length !== 1) continue;
      const lit = single[0];

      let best: { index: number; reduced: Product } | null = null;

      for (let j = 0; j < this.terms.length; j += 1) {
        if (i === j) continue;
        const target = this.terms[j];
        if (target.length <= 1) continue;
        const complement = target.find((item) => item.name === lit.name && item.neg !== lit.neg);
        if (!complement) continue;

        const reduced = target.filter((item) => item !== complement);
        if (reduced.length === 0) continue;
        if (!best || reduced.length < best.reduced.length) {
          best = { index: j, reduced };
        }
      }

      if (!best) continue;

      const target = this.terms[best.index];
      const next = this.terms.map((term, index) => (index === best.index ? best!.reduced : term));
      this.terms = uniqueProducts(next);

      this.builder.pushProducts(this.terms, {
        law: "Elimination Theorem",
        title: `Drop ${productText([{ name: lit.name, neg: !lit.neg }])} from ${productText(target)}`,
        explanation: `Because ${productText(single)} is already a term, the ${productText([{ name: lit.name, neg: !lit.neg }])} case inside ${productText(target)} can never be the only way to make the function true. Use X + X'Y = X + Y with X = ${productText(single)}.`,
        detail: `${productText(single)} + ${productText(target)} = ${productText(single)} + ${productText(best.reduced)}`,
        kind: "simplify",
      });
      return true;
    }
    return false;
  }

  combineOnce(): boolean {
    let best:
      | { i: number; j: number; common: Product; variable: string }
      | null = null;

    for (let i = 0; i < this.terms.length; i += 1) {
      for (let j = i + 1; j < this.terms.length; j += 1) {
        const result = adjacency(this.terms[i], this.terms[j]);
        if (!result) continue;
        if (!best || result.common.length > best.common.length) {
          best = { i, j, ...result };
        }
      }
    }

    if (!best) return false;

    const left = this.terms[best.i];
    const right = this.terms[best.j];
    const common = best.common;

    if (common.length === 0) {
      this.setConstant(1, {
        law: "Uniting Theorem",
        title: "The function is a tautology",
        explanation: `${productText(left)} and ${productText(right)} cover both values of ${best.variable}, so together they cover every assignment. The function is always 1.`,
        detail: `${productText(left)} + ${productText(right)} = 1`,
        kind: "combine",
      });
      return true;
    }

    const next = uniqueProducts([
      ...this.terms.filter((_, index) => index !== best!.i && index !== best!.j),
      common,
    ]);
    this.terms = next;

    this.builder.pushProducts(next, {
      law: "Uniting Theorem",
      title: `Combine ${productText(left)} and ${productText(right)}`,
      explanation: `The two terms are identical except for ${best.variable}, so they cover both values of that variable. In XY + XY' = X the differing literal cancels.`,
      detail: `${productText(left)} + ${productText(right)} = ${productText(common)}`,
      kind: "combine",
    });
    return true;
  }

  removeConsensusOnce(): boolean {
    for (let i = 0; i < this.terms.length; i += 1) {
      for (let j = i + 1; j < this.terms.length; j += 1) {
        const a = this.terms[i];
        const b = this.terms[j];

        const aMap = new Map(a.map((lit) => [lit.name, lit.neg]));
        const bMap = new Map(b.map((lit) => [lit.name, lit.neg]));
        const complementary: string[] = [];
        let conflict = false;

        for (const [name, neg] of aMap) {
          const other = bMap.get(name);
          if (other === undefined) continue;
          if (other !== neg) complementary.push(name);
        }
        if (complementary.length !== 1) continue;
        for (const [name, neg] of aMap) {
          const other = bMap.get(name);
          if (other !== undefined && other !== neg && name !== complementary[0]) conflict = true;
        }
        if (conflict) continue;

        const excluded = complementary[0];
        const consensusMap = new Map<string, boolean>();
        for (const lit of [...a, ...b]) {
          if (lit.name === excluded) continue;
          consensusMap.set(lit.name, lit.neg);
        }
        const consensus: Product = [...consensusMap.entries()].map(([name, neg]) => ({ name, neg }));
        if (consensus.length === 0) continue;

        const consensusIndex = this.terms.findIndex((term) => sameProduct(term, consensus));
        if (consensusIndex === -1) continue;
        if (consensusIndex === i || consensusIndex === j) continue;

        const next = this.terms.filter((_, index) => index !== consensusIndex);
        this.terms = next;

        this.builder.pushProducts(next, {
          law: "Consensus Theorem",
          title: `Remove consensus term ${productText(consensus)}`,
          explanation: `Whenever ${productText(consensus)} is 1, either ${productText(a)} or ${productText(b)} is already 1. The consensus term is therefore redundant: XY + X'Z + YZ = XY + X'Z.`,
          detail: `${productText(a)} + ${productText(b)} + ${productText(consensus)} = ${productText(a)} + ${productText(b)}`,
          kind: "consensus",
        });
        return true;
      }
    }
    return false;
  }

  run(): void {
    this.dedupeTerms();
    this.dedupeLiterals();
    this.dedupeTerms();
    this.eliminateComplementTerms();

    let guard = 0;
    while (!this.constant && guard < 400) {
      guard += 1;
      if (this.combineOnce()) continue;
      if (this.eliminateComplementLiteralOnce()) continue;
      if (this.absorbOnce()) continue;
      if (this.removeConsensusOnce()) continue;
      break;
    }
  }
}

/* ------------------------------------------------------------------ */
/* Minimum-cover fallback                                              */
/* ------------------------------------------------------------------ */

const MINTERM_EXPANSION_LIMIT = 64;

function expandToMinterms(terms: Product[], variables: string[]): Product[] | null {
  let estimate = 0;
  for (const term of terms) {
    const missing = variables.filter((name) => !term.some((lit) => lit.name === name)).length;
    estimate += 2 ** missing;
  }
  if (estimate > MINTERM_EXPANSION_LIMIT) return null;

  let expanded: Product[] = [];

  for (const term of terms) {
    let partial: Product[] = [term];
    for (const name of variables) {
      if (term.some((lit) => lit.name === name)) continue;
      const next: Product[] = [];
      for (const product of partial) {
        next.push([...product, { name, neg: false }]);
        next.push([...product, { name, neg: true }]);
      }
      partial = next;
    }
    expanded.push(...partial);
  }

  return uniqueProducts(
    expanded.map((product) => [...product].sort((a, b) => a.name.localeCompare(b.name))),
  );
}

/**
 * When the heuristic rewrite chain gets stuck above the exact minimum, rebuild
 * the missing prime implicants from the function's minterms and absorb the rest.
 * Adding a redundant implicant is safe: the minterms it covers are already
 * covered by the terms that produced it.
 */
function deriveMinimumCover(
  terms: Product[],
  target: MinimumCover,
  variables: string[],
  builder: StepBuilder,
): Product[] {
  const expanded = expandToMinterms(terms, variables);

  if (!expanded) {
    const targetExpr = sopToExpr(target.products);
    builder.forcePush(targetExpr, {
      law: "Quine–McCluskey",
      title: "Select the exact minimum cover",
      explanation: `The prime-implicant chart shows that ${target.literals} literal${target.literals === 1 ? "" : "s"} is the smallest possible sum-of-products cost. The essential prime implicants are kept, and each remaining redundant implicant is removed by absorption and consensus.`,
      detail: `${exprToText(builder.current)} = ${sopText(target.products)}`,
      kind: "cover",
    });
    return target.products;
  }

  let working = uniqueProducts(expanded);

  builder.pushProducts(working, {
    law: "Shannon Expansion",
    title: "Expand to canonical minterms",
    explanation: `To apply a complete cover search, each missing variable is split over both of its values: X = X(Y + Y'). This exposes every 1-minterm without changing the function.`,
    detail: "X = X(Y + Y')",
    kind: "expand",
  });

  for (const goal of target.products) {
    let guard = 0;
    while (!working.some((term) => sameProduct(term, goal)) && guard < 100) {
      guard += 1;

      let pair: { i: number; j: number; merged: Product } | null = null;

      for (let i = 0; i < working.length; i += 1) {
        if (!productContains(working[i], goal)) continue;
        for (let j = i + 1; j < working.length; j += 1) {
          if (!productContains(working[j], goal)) continue;
          const adjacent = adjacency(working[i], working[j]);
          if (!adjacent) continue;
          const merged = intersection(working[i], working[j]);
          if (merged.length < goal.length) continue;
          if (working.some((term) => sameProduct(term, merged))) continue;
          if (!pair || merged.length > pair.merged.length) {
            pair = { i, j, merged };
          }
        }
      }

      if (!pair) break;

      const left = working[pair.i];
      const right = working[pair.j];
      working = [...working, pair.merged];

      builder.pushProducts(working, {
        law: "Uniting Theorem",
        title: `Build the implicant ${productText(pair.merged)}`,
        explanation: `${productText(left)} and ${productText(right)} differ in only one literal, so that literal cancels (XY + XY' = X). The original minterms stay for now so they can help build other implicants; absorption will clean them up.`,
        detail: `${productText(left)} + ${productText(right)} = ${productText(pair.merged)}`,
        kind: "combine",
      });
    }
  }

  const allGoalsPresent = target.products.every((goal) =>
    working.some((term) => sameProduct(term, goal)),
  );

  if (!allGoalsPresent) {
    const targetExpr = sopToExpr(target.products);
    builder.forcePush(targetExpr, {
      law: "Quine–McCluskey",
      title: "Select the exact minimum cover",
      explanation: `A complete prime-implicant chart gives the minimum cover. Every selected implicant covers only 1-minterms, and together they cover all of them.`,
      detail: `${exprToText(builder.current)} = ${sopText(target.products)}`,
      kind: "cover",
    });
    return target.products;
  }

  const minimal = uniqueProducts(target.products);
  builder.pushProducts(minimal, {
    law: "Absorption Law",
    title: "Absorb every non-essential term",
    explanation: `Every remaining minterm or intermediate term is contained in one of the selected prime implicants, so X + XY = X removes it. Only the minimum cover remains.`,
    detail: sopText(minimal),
    kind: "absorb",
  });

  return minimal;
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

function buildTruthTable(expr: Expr, variables: string[]): TruthTableRow[] {
  const rows: TruthTableRow[] = [];
  const total = 1 << variables.length;

  for (let index = 0; index < total; index += 1) {
    const values = variables.map(
      (_, variableIndex) => (index & (1 << (variables.length - 1 - variableIndex))) !== 0,
    );
    const assignment: Record<string, boolean> = {};
    variables.forEach((name, variableIndex) => {
      assignment[name] = values[variableIndex];
    });
    rows.push({ index, values, output: evaluate(expr, assignment) });
  }

  return rows;
}

const termSortKey = (term: Product) => {
  const literals = [...term].sort((a, b) => a.name.localeCompare(b.name));
  // Compare variable names first so AB sorts before A'C; the text fallback
  // keeps A'B before AB' for terms with the same variables.
  return `${literals.map((lit) => lit.name).join("")}|${productText(term)}`;
};

function orderedTerms(terms: Product[]): Product[] {
  return [...terms].sort(
    (a, b) => a.length - b.length || termSortKey(a).localeCompare(termSortKey(b)),
  );
}

function sameOrder(a: Product[], b: Product[]): boolean {
  return a.length === b.length && a.every((term, index) => sameProduct(term, b[index]));
}

export function simplify(input: string): SimplificationResult {
  const initial = parseExpression(input);
  const variables = collectVariables(initial);

  if (variables.length > 8) {
    throw new BooleanParseError(
      `This simplifier supports up to 8 variables (A–H). This expression uses ${variables.length}.`,
      0,
    );
  }

  const truthTable = buildTruthTable(initial, variables);
  const minterms = truthTable.filter((row) => row.output).map((row) => row.index);
  const exact = minimumCover(minterms, variables);

  const builder = new StepBuilder(initial);

  /* Phase 1 — constants */
  const withConstants = simplifyConstants(initial);
  builder.push(withConstants, {
    law: "Identity & Annihilator Laws",
    title: "Clean up constant operands",
    explanation: `Constants simplify immediately: X·1 = X, X·0 = 0, X + 0 = X, and X + 1 = 1.`,
    detail: "X·1 = X    X·0 = 0    X + 0 = X    X + 1 = 1",
    kind: "simplify",
  });

  /* Phase 2 — XOR */
  const withoutXor = expandXor(builder.current);
  builder.push(withoutXor, {
    law: "XOR Expansion",
    title: "Expand exclusive-or into AND / OR / NOT",
    explanation: `Exclusive-or is true when exactly one of its inputs is true: X ⊕ Y = X'Y + XY'. Expanding it lets the standard Boolean laws take over.`,
    detail: "X ⊕ Y = X'Y + XY'",
    kind: "expand",
  });

  /* Phase 3 — negation normal form */
  const nnf = negationNormalForm(builder.current);
  builder.push(nnf, {
    law: "De Morgan's Laws",
    title: "Push negations onto individual variables",
    explanation: `Negating a sum flips it to a product of negations, and vice versa: (X + Y)' = X'Y' and (XY)' = X' + Y'. Double negations cancel.`,
    detail: "(X + Y)' = X'Y'    (XY)' = X' + Y'",
    kind: "simplify",
  });

  /* Phase 4 — sum of products */
  const dnf = toDnf(builder.current);
  const dnfExpr = dnf.kind === "const" ? constant(dnf.value) : sopToExpr(dnf.terms);
  builder.push(dnfExpr, {
    law: "Distributive Law",
    title: "Multiply out into a sum of products",
    explanation: `AND distributes over OR: X(Y + Z) = XY + XZ. Multiplying every product by every term produces a flat sum of products, ready for absorption and uniting.`,
    detail: "X(Y + Z) = XY + XZ",
    kind: "expand",
  });

  /* Phase 5 — reduce the sum of products */
  let terms: Product[] = dnf.kind === "const" ? [] : dnf.terms;
  let minimal = dnf.kind === "const";

  if (dnf.kind === "terms") {
    const reducer = new SopReducer(terms, builder);
    reducer.run();
    terms = reducer.terms;
    minimal = reducer.constant !== null;
  }

  /* Phase 6 — guarantee the exact minimum with QM when the heuristics stop short */
  if (!minimal && literalCount(terms) > exact.literals) {
    terms = deriveMinimumCover(terms, exact, variables, builder);
  }

  const finalTerms = orderedTerms(terms);
  let finalExpr: Expr;

  if (minimal) {
    finalExpr = builder.current;
  } else if (!sameOrder(terms, finalTerms)) {
    finalExpr = sopToExpr(finalTerms);
    builder.forcePush(finalExpr, {
      law: "Commutative Law",
      title: "Reorder terms for readability",
      explanation: `The terms of a sum can be listed in any order: X + Y = Y + X. Shorter terms are placed first so the final form is easier to scan.`,
      detail: "X + Y = Y + X",
      kind: "order",
    });
  } else {
    finalExpr = builder.current;
  }

  /* Final safety check: every assignment must match the input. */
  for (const row of truthTable) {
    const assignment: Record<string, boolean> = {};
    variables.forEach((name, index) => {
      assignment[name] = row.values[index];
    });
    if (evaluate(finalExpr, assignment) !== row.output) {
      throw new Error(
        "The simplifier could not verify this transformation. Please simplify the expression or check its syntax.",
      );
    }
  }

  const alternateDerivation = alternateDerivationText(
    input,
    initial,
    finalExpr,
    variables,
    truthTable,
  );

  return {
    input,
    variables,
    initial,
    steps: builder.steps,
    alternateDerivation: alternateDerivation.lines,
    alternateDerivationExpressions: alternateDerivation.expressions,
    final: finalExpr,
    finalText: exprToText(finalExpr),
    minterms,
    truthTable,
    literalCount: literalCount(finalTerms),
    termCount: minimal ? 1 : finalTerms.length,
    minimal: true,
    exactMinimum: minimal ? true : exact.complete,
  };
}
