import { conjunction, constant, disjunction, negate, variable, type Expr } from "./ast";

export interface Lit {
  name: string;
  neg: boolean;
}

/** A product term: a conjunction of literals. An empty term means the constant 1. */
export type Product = Lit[];

export function litKey(lit: Lit): string {
  return `${lit.name}${lit.neg ? "'" : ""}`;
}

export function productKey(product: Product): string {
  return [...product]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((lit) => `${lit.name}${lit.neg ? "0" : "1"}`)
    .join("·");
}

export function sameProduct(a: Product, b: Product): boolean {
  return productKey(a) === productKey(b);
}

export function sortLiterals(product: Product, order?: string[]): Product {
  const rank = order ? (name: string) => order.indexOf(name) : (name: string) => name.charCodeAt(0);
  return [...product].sort((a, b) => rank(a.name) - rank(b.name) || Number(a.neg) - Number(b.neg));
}

export function sortProductKeys(product: Product): Product {
  return [...product].sort((a, b) => a.name.localeCompare(b.name) || Number(a.neg) - Number(b.neg));
}

/** Pretty text for one product term, e.g. `A'BC`. */
export function productText(product: Product): string {
  if (product.length === 0) return "1";
  return sortProductKeys(product)
    .map((lit) => `${lit.name}${lit.neg ? "'" : ""}`)
    .join("");
}

/** Pretty text for a sum of products, e.g. `A'B + AC`. */
export function sopText(products: Product[]): string {
  if (products.length === 0) return "0";
  if (products.some((product) => product.length === 0)) return "1";
  return products.map(productText).join(" + ");
}

export function productToExpr(product: Product): Expr {
  if (product.length === 0) return constant(1);
  const literals = [...product]
    .sort((a, b) => a.name.localeCompare(b.name) || Number(a.neg) - Number(b.neg))
    .map((lit) => (lit.neg ? negate(variable(lit.name)) : variable(lit.name)));
  return conjunction(...literals);
}

export function sopToExpr(products: Product[]): Expr {
  if (products.length === 0) return constant(0);
  if (products.some((product) => product.length === 0)) return constant(1);
  return disjunction(...products.map(productToExpr));
}

export function literalCount(products: Product[]): number {
  return products.reduce((total, product) => total + product.length, 0);
}

/** True when every literal in `small` also appears in `large` (with the same polarity). */
export function productContains(large: Product, small: Product): boolean {
  const keys = new Set(large.map((lit) => `${lit.name}:${lit.neg}`));
  return small.every((lit) => keys.has(`${lit.name}:${lit.neg}`));
}

/**
 * If two terms are identical except for one literal, return their common
 * literals and the variable that differs. This is the pattern for
 * XY + XY' = X.
 */
export function adjacency(a: Product, b: Product): { common: Product; variable: string } | null {
  if (a.length !== b.length) return null;

  const aMap = new Map(a.map((lit) => [lit.name, lit.neg]));
  const bMap = new Map(b.map((lit) => [lit.name, lit.neg]));
  if (aMap.size !== a.length || bMap.size !== b.length) return null;

  const common: Product = [];
  let differing: string | null = null;

  for (const [name, neg] of aMap) {
    const other = bMap.get(name);
    if (other === undefined) return null;
    if (other === neg) {
      common.push({ name, neg });
    } else if (differing === null) {
      differing = name;
    } else {
      return null;
    }
  }

  if (differing === null) return null;
  return { common, variable: differing };
}

export function intersection(a: Product, b: Product): Product {
  const bKeys = new Set(b.map(litKey));
  return a.filter((lit) => bKeys.has(litKey(lit)));
}

export function union(a: Product, b: Product): Product {
  const map = new Map<string, Lit>();
  for (const lit of [...a, ...b]) map.set(`${lit.name}:${lit.neg}`, lit);
  return [...map.values()];
}
