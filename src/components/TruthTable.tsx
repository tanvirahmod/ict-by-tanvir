import type { SimplificationResult } from "../lib/simplify";

function canonicalProduct(minterm: number, variables: string[]): string {
  return variables
    .map((name, index) => {
      const bit = 1 << (variables.length - 1 - index);
      return (minterm & bit) !== 0 ? name : `${name}'`;
    })
    .join("");
}

export function TruthTable({ result }: { result: SimplificationResult }) {
  const { variables, truthTable, minterms } = result;
  const allRows = truthTable.length;
  const isTautology = minterms.length === allRows;
  const isContradiction = minterms.length === 0;

  const canonicalTerms = minterms.map((minterm) => canonicalProduct(minterm, variables));
  const shownMinterms = minterms.slice(0, 24);
  const mintermLabel = `F = ${isContradiction ? "0" : isTautology ? "1" : `Σm(${shownMinterms.join(", ")}${minterms.length > 24 ? ", …" : ""})`}`;

  return (
    <section className="overflow-hidden rounded-[28px] border border-line bg-white/85 card-shadow">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <div>
          <h2 className="font-serif text-[20px] font-medium text-ink">Truth table</h2>
          <p className="mt-0.5 text-[12px] text-ink-faint">
            {allRows} assignments · {minterms.length} output{minterms.length === 1 ? "" : "s"} high
          </p>
        </div>
        <span className="rounded-full border border-line bg-paper-soft px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">
          {isContradiction ? "Constant 0" : isTautology ? "Tautology" : "1-minterms highlighted"}
        </span>
      </div>

      <div className="thin-scrollbar max-h-[430px] overflow-auto">
        <table className="w-full min-w-[280px] border-collapse text-center font-mono text-[12px]">
          <thead className="sticky top-0 z-10 bg-paper-soft/95 backdrop-blur">
            <tr className="border-b border-line">
              <th className="px-3 py-2.5 text-left text-[9px] font-medium uppercase tracking-[0.14em] text-ink-faint">
                #
              </th>
              {variables.map((name) => (
                <th
                  key={name}
                  className="px-3 py-2.5 text-[11px] font-medium uppercase tracking-[0.1em] text-ink-soft"
                >
                  {name}
                </th>
              ))}
              <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink">
                F
              </th>
            </tr>
          </thead>
          <tbody>
            {truthTable.map((row) => (
              <tr
                key={row.index}
                className={`border-b border-line/50 last:border-0 ${
                  row.output ? "bg-verified-soft/60" : "odd:bg-paper-soft/30"
                }`}
              >
                <td className="px-3 py-1.5 text-left text-[10px] text-ink-faint">
                  {String(row.index).padStart(2, "0")}
                </td>
                {row.values.map((value, index) => (
                  <td key={index} className="px-3 py-1.5 text-ink-soft">
                    {value ? "1" : "0"}
                  </td>
                ))}
                <td
                  className={`px-3 py-1.5 font-semibold ${
                    row.output ? "text-verified" : "text-ink-faint"
                  }`}
                >
                  {row.output ? "1" : "0"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3 border-t border-line bg-paper-soft/55 px-5 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] text-ink-soft">{mintermLabel}</span>
          {minterms.length > 24 && (
            <span className="font-mono text-[9px] text-ink-faint">
              +{minterms.length - 24} more
            </span>
          )}
        </div>
        {!isContradiction && !isTautology && minterms.length <= 16 && (
          <code className="max-w-full break-words font-mono text-[9.5px] leading-relaxed text-ink-faint">
            {canonicalTerms.join(" + ")}
          </code>
        )}
      </div>
    </section>
  );
}
