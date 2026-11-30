export type NumberBase = 2 | 8 | 10 | 16;
export type ArithmeticOperation = "+" | "-";

export interface TwoComplementInput {
  number1: string;
  base1: NumberBase;
  operation: ArithmeticOperation;
  number2: string;
  base2: NumberBase;
}

export interface TwoComplementResult {
  number1: bigint;
  number2: bigint;
  width: 8 | 16;
  number1Bits: string;
  number2Bits: string;
  addend2Bits: string;
  resultBits: string;
  carry: boolean;
  registerValue: bigint;
  exactResult: bigint;
  overflow: boolean;
}

const BASE_DIGITS = "0123456789ABCDEF";

export function parseInteger(value: string, base: NumberBase): bigint {
  const trimmed = value.trim();
  const match = /^([+-]?)([0-9a-f]+)$/i.exec(trimmed);

  if (!match) {
    throw new Error("Enter a whole number using digits valid for the selected base.");
  }

  const sign = match[1] === "-" ? -1n : 1n;
  const digits = match[2].toUpperCase();
  let result = 0n;

  for (const digit of digits) {
    const digitValue = BASE_DIGITS.indexOf(digit);
    if (digitValue < 0 || digitValue >= base) {
      throw new Error(`Digit "${digit}" is not valid in base ${base}.`);
    }
    result = result * BigInt(base) + BigInt(digitValue);
  }

  return sign * result;
}

export function toBitString(value: bigint, width: 8 | 16): string {
  const modulus = 1n << BigInt(width);
  const unsigned = ((value % modulus) + modulus) % modulus;
  return unsigned.toString(2).padStart(width, "0");
}

export function invertBits(bits: string): string {
  return [...bits].map((bit) => (bit === "0" ? "1" : "0")).join("");
}

export function addOneToBits(bits: string): string {
  if ((bits.length !== 8 && bits.length !== 16) || !/^[01]+$/.test(bits)) {
    throw new Error("Two's-complement steps require an 8-bit or 16-bit binary word.");
  }
  const width: 8 | 16 = bits.length === 8 ? 8 : 16;
  return toBitString(BigInt(`0b${bits}`) + 1n, width);
}

export function signedBounds(width: 8 | 16) {
  return {
    min: -(1n << BigInt(width - 1)),
    max: (1n << BigInt(width - 1)) - 1n,
  };
}

function isWithin(value: bigint, min: bigint, max: bigint) {
  return value >= min && value <= max;
}

export function calculateTwoComplement(input: TwoComplementInput): TwoComplementResult {
  const number1 = parseInteger(input.number1, input.base1);
  const number2 = parseInteger(input.number2, input.base2);
  const bounds16 = signedBounds(16);

  if (!isWithin(number1, bounds16.min, bounds16.max)) {
    throw new Error("Number 1 is outside the supported signed 16-bit range.");
  }
  if (!isWithin(number2, bounds16.min, bounds16.max)) {
    throw new Error("Number 2 is outside the supported signed 16-bit range.");
  }

  const exactResult = input.operation === "+"
    ? number1 + number2
    : number1 - number2;
  const bounds8 = signedBounds(8);
  const width: 8 | 16 =
    isWithin(number1, bounds8.min, bounds8.max) &&
    isWithin(number2, bounds8.min, bounds8.max) &&
    isWithin(exactResult, bounds8.min, bounds8.max)
      ? 8
      : 16;
  const { min, max } = signedBounds(width);
  const number1Bits = toBitString(number1, width);
  const number2Bits = toBitString(number2, width);
  const addend2Bits = input.operation === "-"
    ? toBitString(-number2, width)
    : number2Bits;
  const rawSum = BigInt(`0b${number1Bits}`) + BigInt(`0b${addend2Bits}`);
  const resultBits = toBitString(rawSum, width);
  const registerUnsigned = BigInt(`0b${resultBits}`);
  const signBit = resultBits[0] === "1";

  return {
    number1,
    number2,
    width,
    number1Bits,
    number2Bits,
    addend2Bits,
    resultBits,
    carry: rawSum >= 1n << BigInt(width),
    registerValue: signBit ? registerUnsigned - (1n << BigInt(width)) : registerUnsigned,
    exactResult,
    overflow: !isWithin(exactResult, min, max),
  };
}

export function formatInBase(value: bigint, base: NumberBase): string {
  const sign = value < 0n ? "-" : "";
  const magnitude = value < 0n ? -value : value;
  return `${sign}${magnitude.toString(base).toUpperCase()}`;
}

export function formatBinaryMagnitude(value: bigint, width: 8 | 16): string {
  const magnitude = value < 0n ? -value : value;
  return magnitude.toString(2).padStart(width, "0");
}
