import { useMemo, useState } from "react";
import { Binary, Hash, Hexagon, Octagon } from "lucide-react";
import { convertAll, BASES, type BaseKey } from "../lib/numberSystem";
import { useT } from "../lib/copy";
import NumberSystemExplanations from "./NumberSystemExplanations";

const FIELDS: { key: BaseKey; icon: typeof Hash }[] = [
  { key: "dec", icon: Hash },
  { key: "hex", icon: Hexagon },
  { key: "oct", icon: Octagon },
  { key: "bin", icon: Binary },
];

export default function NumberSystemConverter() {
  const t = useT();
  const nsc = t.numberSystem;
  const [source, setSource] = useState<BaseKey>("dec");
  const [sourceValue, setSourceValue] = useState("");

  const result = useMemo(() => {
    const base = BASES[source];
    return sourceValue.trim() === "" ? null : convertAll(base, sourceValue);
  }, [source, sourceValue]);

  const valueForKey = (key: BaseKey): string => {
    if (source === key) {
      return sourceValue;
    }
    if (!result || !result.valid) return "";
    return result[key];
  };

  const handleChange = (key: BaseKey, value: string) => {
    setSource(key);
    setSourceValue(value);
  };

  const handleFocus = (key: BaseKey) => {
    if (source !== key) {
      setSourceValue(result?.valid ? result[key] : "");
      setSource(key);
    }
  };

  const isValid = result?.valid ?? false;

  return (
    <div className="mx-auto max-w-3xl pb-10 pt-6">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-4">
          <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-gradient-to-br from-sky-500 to-teal-500 text-white shadow-lg shadow-sky-500/25">
            <Hash className="size-8" aria-hidden="true" />
          </div>
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-950">{nsc.title}</h1>
        <p className="mx-auto mt-2 max-w-2xl text-balance text-center text-sm leading-6 text-slate-600 sm:text-base">
          {nsc.subtitle}
        </p>
      </div>

      <div className="card rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {FIELDS.map(({ key, icon: Icon }) => {
            const labels = {
              dec: nsc.decimal,
              hex: nsc.hexadecimal,
              oct: nsc.octal,
              bin: nsc.binary,
            };
            const placeholders = {
              dec: nsc.placeholderDec,
              hex: nsc.placeholderHex,
              oct: nsc.placeholderOct,
              bin: nsc.placeholderBin,
            };
            const isSource = source === key;
            const val = valueForKey(key);
            const showInvalid = isSource && sourceValue.trim() !== "" && !isValid;
            const inputId = `number-system-${key}`;

            return (
              <div key={key}>
                <label htmlFor={inputId} className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <Icon className="size-[18px] text-sky-600" aria-hidden="true" />
                  <span>{labels[key]}</span>
                  {isSource && <span className="text-xs text-sky-600">({nsc.editing})</span>}
                </label>
                <div className="relative">
                  <input
                    id={inputId}
                    type="text"
                    value={val}
                    onChange={(event) => handleChange(key, event.target.value)}
                    onFocus={() => handleFocus(key)}
                    placeholder={placeholders[key]}
                    readOnly={!isSource}
                    aria-invalid={showInvalid || undefined}
                    className={`min-h-11 w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3.5 font-mono text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-100 ${
                      isSource ? "bg-white/70" : "bg-slate-100"
                    }`}
                  />
                  <Icon
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    size={18}
                    aria-hidden="true"
                  />
                </div>
                {showInvalid && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-600">
                    {nsc.invalid}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <p className="mt-5 text-center text-xs text-slate-500">{nsc.hint}</p>
      </div>

      <NumberSystemExplanations source={source} input={sourceValue} conversion={result} />
    </div>
  );
}
