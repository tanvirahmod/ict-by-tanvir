import type { Product } from "./products";

/**
 * Quine–McCluskey implementation.
 *
 * A pattern stores fixed bits in `care`; a fixed bit of 1 means the variable
 * is asserted, 0 means it is complemented, and a 0 in `care` is a "don't care"
 * (the variable was eliminated).
 */
export interface QmTerm {
  care: number;
  value: number;
  minterms: number[];
}

export interface MinimumCover {
  products: Product[];
  literals: number;
  terms: number;
  /** True only when the branch-and-bound search proved the cover optimal. */
  complete: boolean;
}

const popcount = (value: number): number => {
  let count = 0;
  while (value) {
    value &= value - 1;
    count += 1;
  }
  return count;
};

const isPowerOfTwo = (value: number): boolean => value > 0 && (value & (value - 1)) === 0;

export function primeImplicants(minterms: number[], variableCount: number): QmTerm[] {
  const allCare = variableCount === 0 ? 0 : (1 << variableCount) - 1;
  let current: QmTerm[] = minterms.map((minterm) => ({
    care: allCare,
    value: minterm,
    minterms: [minterm],
  }));

  const primes: QmTerm[] = [];

  while (current.length > 0) {
    const used = new Set<number>();
    const next = new Map<string, QmTerm>();

    for (let i = 0; i < current.length; i += 1) {
      for (let j = i + 1; j < current.length; j += 1) {
        const a = current[i];
        const b = current[j];
        if (a.care !== b.care) continue;

        const diff = a.value ^ b.value;
        // The patterns must differ in exactly one fixed position.
        if ((diff & a.care) !== diff || !isPowerOfTwo(diff)) continue;

        used.add(i);
        used.add(j);

        const care = a.care & ~diff;
        const value = a.value & care;
        const key = `${care}:${value}`;
        const existing = next.get(key);

        if (existing) {
          for (const minterm of [...a.minterms, ...b.minterms]) {
            if (!existing.minterms.includes(minterm)) existing.minterms.push(minterm);
          }
        } else {
          const merged = new Set([...a.minterms, ...b.minterms]);
          next.set(key, { care, value, minterms: [...merged].sort((x, y) => x - y) });
        }
      }
    }

    for (let i = 0; i < current.length; i += 1) {
      if (!used.has(i)) primes.push(current[i]);
    }

    current = [...next.values()];
  }

  // Deduplicate by pattern, in case different combination paths converge.
  const byPattern = new Map<string, QmTerm>();
  for (const prime of primes) {
    const key = `${prime.care}:${prime.value}`;
    const existing = byPattern.get(key);
    if (existing) {
      const merged = new Set([...existing.minterms, ...prime.minterms]);
      existing.minterms = [...merged].sort((a, b) => a - b);
    } else {
      byPattern.set(key, { ...prime, minterms: [...prime.minterms] });
    }
  }

  return [...byPattern.values()].sort(
    (a, b) => popcount(a.care) - popcount(b.care) || a.value - b.value,
  );
}

const covers = (term: QmTerm, minterm: number): boolean => (minterm & term.care) === term.value;

const termLiterals = (term: QmTerm, variableCount: number): number =>
  variableCount - popcount(term.care);

/** Convert a QM pattern to a product term using the app's variable order. */
export function termToProduct(
  term: QmTerm,
  variables: string[],
): Product {
  const product: Product = [];
  const n = variables.length;
  for (let i = 0; i < n; i += 1) {
    const bit = 1 << (n - 1 - i);
    if (term.care & bit) {
      product.push({ name: variables[i], neg: (term.value & bit) === 0 });
    }
  }
  return product;
}

/**
 * Find an exact minimum sum-of-products cover. Essential prime implicants are
 * selected first, then a branch-and-bound search resolves the remaining chart.
 */
export function minimumCover(minterms: number[], variables: string[]): MinimumCover {
  const n = variables.length;
  const unique = [...new Set(minterms)].sort((a, b) => a - b);

  if (unique.length === 0) {
    return { products: [], literals: 0, terms: 0, complete: true };
  }

  if (n === 0) {
    return { products: [[]], literals: 0, terms: 1, complete: true };
  }

  const primes = primeImplicants(unique, n);
  const coversByMinterm = new Map<number, number[]>();

  primes.forEach((prime, index) => {
    for (const minterm of unique) {
      if (!covers(prime, minterm)) continue;
      const list = coversByMinterm.get(minterm) ?? [];
      list.push(index);
      coversByMinterm.set(minterm, list);
    }
  });

  const literalCost = primes.map((prime) => termLiterals(prime, n));

  const selected = new Set<number>();
  let covered = 0n;
  const bitFor = (minterm: number) => 1n << BigInt(minterm);

  for (const minterm of unique) {
    const candidates = coversByMinterm.get(minterm) ?? [];
    if (candidates.length === 1) {
      const index = candidates[0];
      if (!selected.has(index)) {
        selected.add(index);
        covered |= bitFor(minterm);
      }
    }
  }

  // Add all minterms covered by the essential primes.
  for (const index of selected) {
    for (const minterm of unique) {
      if (covers(primes[index], minterm)) covered |= bitFor(minterm);
    }
  }

  const costOf = (indices: Iterable<number>) => {
    let cost = 0;
    for (const index of indices) cost += literalCost[index];
    return cost;
  };

  let best: { picks: number[]; cost: number } | null = null;
  let nodes = 0;
  let aborted = false;
  const maxNodes = 400_000;
  const deadline = performance.now() + 160;

  const isFullyCovered = (mask: bigint) => unique.every((minterm) => (mask & bitFor(minterm)) !== 0n);

  const search = (mask: bigint, picks: number[], cost: number) => {
    if (aborted) return;
    nodes += 1;
    if (nodes > maxNodes || performance.now() > deadline) {
      aborted = true;
      return;
    }

    if (isFullyCovered(mask)) {
      if (
        !best ||
        cost < best.cost ||
        (cost === best.cost && picks.length < best.picks.length)
      ) {
        best = { picks: [...picks], cost };
      }
      return;
    }

    if (best) {
      if (cost > best.cost) return;
      if (cost === best.cost && picks.length >= best.picks.length) return;
    }

    // Choose the uncovered minterm with the fewest remaining cover candidates.
    let chosen: number | null = null;
    let chosenCandidates: number[] = [];

    for (const minterm of unique) {
      if ((mask & bitFor(minterm)) !== 0n) continue;
      const candidates = (coversByMinterm.get(minterm) ?? []).filter(
        (index) => !picks.includes(index),
      );
      if (candidates.length === 0) return;
      if (chosen === null || candidates.length < chosenCandidates.length) {
        chosen = minterm;
        chosenCandidates = candidates;
      }
    }

    if (chosen === null) return;

    // Prefer primes that cover the most new minterms, then cheaper literals.
    chosenCandidates = [...chosenCandidates].sort((a, b) => {
      let coverA = 0;
      let coverB = 0;
      for (const minterm of unique) {
        if ((mask & bitFor(minterm)) !== 0n) continue;
        if (covers(primes[a], minterm)) coverA += 1;
        if (covers(primes[b], minterm)) coverB += 1;
      }
      return coverB - coverA || literalCost[a] - literalCost[b] || a - b;
    });

    for (const index of chosenCandidates) {
      let nextMask = mask;
      for (const minterm of unique) {
        if (covers(primes[index], minterm)) nextMask |= bitFor(minterm);
      }
      search(nextMask, [...picks, index], cost + literalCost[index]);
    }
  };

  const essentialPicks = [...selected];
  search(covered, essentialPicks, costOf(essentialPicks));

  // Greedy repair: used when the exact search hits its safety budget, and as a
  // quality check when an early best solution was found before the cutoff.
  const greedyPicks: number[] = [...essentialPicks];
  let greedyMask = covered;
  while (!isFullyCovered(greedyMask)) {
    let bestIndex = -1;
    let bestGain = -1;
    for (let index = 0; index < primes.length; index += 1) {
      if (greedyPicks.includes(index)) continue;
      let gain = 0;
      for (const minterm of unique) {
        if ((greedyMask & bitFor(minterm)) !== 0n) continue;
        if (covers(primes[index], minterm)) gain += 1;
      }
      if (gain > bestGain || (gain === bestGain && bestIndex >= 0 && literalCost[index] < literalCost[bestIndex])) {
        bestGain = gain;
        bestIndex = index;
      }
    }
    if (bestIndex < 0) break;
    greedyPicks.push(bestIndex);
    for (const minterm of unique) {
      if (covers(primes[bestIndex], minterm)) greedyMask |= bitFor(minterm);
    }
  }

  const greedyCost = costOf(greedyPicks);
  let usedGreedyFallback = false;
  if (!best || aborted) {
    usedGreedyFallback = !best;
    best = { picks: greedyPicks, cost: greedyCost };
  }

  const chosenTerminals: QmTerm[] = (best as { picks: number[]; cost: number }).picks.map(
    (index) => primes[index],
  );

  // Remove any duplicate products that could arise from equal patterns.
  const seen = new Set<string>();
  const products: Product[] = [];
  for (const term of chosenTerminals) {
    const product = termToProduct(term, variables);
    const key = product.map((lit) => `${lit.name}:${lit.neg}`).sort().join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    products.push(product);
  }

  return {
    products,
    literals: products.reduce((sum, product) => sum + product.length, 0),
    terms: products.length,
    complete: !aborted && !usedGreedyFallback,
  };
}
