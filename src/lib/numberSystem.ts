export type BaseKey = 'dec' | 'hex' | 'oct' | 'bin';

export const BASES: Record<BaseKey, number> = {
  dec: 10,
  hex: 16,
  oct: 8,
  bin: 2,
};

export const MAX_FRAC = 16;

const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export interface Fraction {
  num: bigint;
  den: bigint;
  negative: boolean;
}

function digitValue(c: string): number {
  if (c >= '0' && c <= '9') return c.charCodeAt(0) - 48;
  if (c >= 'a' && c <= 'z') return c.charCodeAt(0) - 87;
  if (c >= 'A' && c <= 'Z') return c.charCodeAt(0) - 55;
  return -1;
}

export function parseBaseNumber(input: string, base: number): Fraction | null {
  if (base < 2 || base > 36) return null;
  const s = input.trim().replace(/\s+/g, '');
  if (!s || s === '.') return null;

  let negative = false;
  let body = s;
  if (body[0] === '-') {
    negative = true;
    body = body.slice(1);
  } else if (body[0] === '+') {
    body = body.slice(1);
  }
  if (!body || body === '.') return null;

  const dot = body.indexOf('.');
  let intStr: string;
  let fracStr: string;
  if (dot === -1) {
    intStr = body;
    fracStr = '';
  } else if (dot === body.lastIndexOf('.')) {
    intStr = body.slice(0, dot);
    fracStr = body.slice(dot + 1);
  } else {
    return null;
  }

  if (intStr === '' && fracStr === '') return null;

  const baseBI = BigInt(base);

  let intVal = 0n;
  for (const c of intStr) {
    const v = digitValue(c);
    if (v < 0 || v >= base) return null;
    intVal = intVal * baseBI + BigInt(v);
  }

  let fracVal = 0n;
  for (const c of fracStr) {
    const v = digitValue(c);
    if (v < 0 || v >= base) return null;
    fracVal = fracVal * baseBI + BigInt(v);
  }

  const den = baseBI ** BigInt(fracStr.length);
  const num = intVal * den + fracVal;

  if (num === 0n) negative = false;

  return { num, den, negative };
}

function valueToDigits(value: bigint, base: number): string {
  if (value === 0n) return '0';
  const baseBI = BigInt(base);
  let v = value;
  let out = '';
  while (v > 0n) {
    const rem = Number(v % baseBI);
    out = DIGITS[rem] + out;
    v = v / baseBI;
  }
  return out;
}

export function formatBaseNumber(frac: Fraction, base: number, maxFrac = MAX_FRAC): string {
  const { num, den, negative } = frac;
  const baseBI = BigInt(base);

  const intPart = num / den;
  const rem = num % den;

  let result = valueToDigits(intPart, base);

  if (rem !== 0n) {
    result += '.';
    let r = rem;
    for (let i = 0; i < maxFrac; i++) {
      r *= baseBI;
      const digit = r / den;
      r = r % den;
      result += DIGITS[Number(digit)];
      if (r === 0n) break;
    }
  }

  if (negative) {
    result = '-' + result;
  }
  return result;
}

export interface ConversionResult {
  dec: string;
  hex: string;
  oct: string;
  bin: string;
  valid: boolean;
}

export function convertAll(sourceBase: number, sourceText: string): ConversionResult {
  const empty: ConversionResult = { dec: '', hex: '', oct: '', bin: '', valid: false };
  const frac = parseBaseNumber(sourceText, sourceBase);
  if (!frac) return empty;

  return {
    dec: formatBaseNumber(frac, BASES.dec),
    hex: formatBaseNumber(frac, BASES.hex),
    oct: formatBaseNumber(frac, BASES.oct),
    bin: formatBaseNumber(frac, BASES.bin),
    valid: true,
  };
}
