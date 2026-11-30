import {
  BASES,
  formatBaseNumber,
  parseBaseNumber,
  type BaseKey,
  type Fraction,
} from "./numberSystem";

export interface AdditionOperand {
  value: string;
  base: BaseKey;
}

export interface NumberSystemAdditionResult {
  valid: boolean;
  errorIndex?: number;
  exactResult?: Fraction;
  formattedResult?: string;
  isExactDisplay?: boolean;
}

function gcd(left: bigint, right: bigint): bigint {
  let a = left < 0n ? -left : left;
  let b = right < 0n ? -right : right;
  while (b !== 0n) {
    const remainder = a % b;
    a = b;
    b = remainder;
  }
  return a;
}

function addFractions(left: Fraction, right: Fraction): Fraction {
  const commonDivisor = gcd(left.den, right.den);
  const leftMultiplier = right.den / commonDivisor;
  const rightMultiplier = left.den / commonDivisor;
  const leftNumerator = left.negative ? -left.num : left.num;
  const rightNumerator = right.negative ? -right.num : right.num;
  const numerator = leftNumerator * leftMultiplier + rightNumerator * rightMultiplier;
  const denominator = left.den * leftMultiplier;
  const reduction = gcd(numerator, denominator);
  const reducedNumerator = numerator / reduction;

  return {
    num: reducedNumerator < 0n ? -reducedNumerator : reducedNumerator,
    den: denominator / reduction,
    negative: reducedNumerator < 0n,
  };
}

function fractionsMatch(left: Fraction, right: Fraction): boolean {
  return left.negative === right.negative
    && left.num * right.den === right.num * left.den;
}

export function addNumberSystemOperands(
  operands: AdditionOperand[],
  resultBase: BaseKey,
): NumberSystemAdditionResult {
  if (operands.length < 2) return { valid: false };

  const parsed: Fraction[] = [];
  for (const [index, operand] of operands.entries()) {
    const value = parseBaseNumber(operand.value, BASES[operand.base]);
    if (!value) return { valid: false, errorIndex: index };
    parsed.push(value);
  }

  const exactResult = parsed.reduce<Fraction>(
    (total, operand) => addFractions(total, operand),
    { num: 0n, den: 1n, negative: false },
  );
  const formattedResult = formatBaseNumber(exactResult, BASES[resultBase]);
  const displayedResult = parseBaseNumber(formattedResult, BASES[resultBase]);

  return {
    valid: true,
    exactResult,
    formattedResult,
    isExactDisplay: displayedResult ? fractionsMatch(exactResult, displayedResult) : false,
  };
}

export function subtractNumberSystemOperands(
  operands: AdditionOperand[],
  resultBase: BaseKey,
): NumberSystemAdditionResult {
  const signedOperands = operands.map((operand, index) => {
    if (index === 0) return operand;
    const value = operand.value.trim();
    const negatedValue = value.startsWith("-")
      ? value.slice(1)
      : value.startsWith("+")
        ? `-${value.slice(1)}`
        : `-${value}`;
    return { ...operand, value: negatedValue };
  });
  return addNumberSystemOperands(signedOperands, resultBase);
}
