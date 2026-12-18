import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { engine, useEngine } from "@/sim/engine";
import { fmtBRL } from "@/lib/format";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

/** Odômetro "R$ protegidos hoje": dígitos rolando, nunca diminui. */
export function Odometer({ className }: { className?: string }) {
  const bonus = useEngine((s) => s.bonus);
  const [value, setValue] = useState(() => engine.protegidos());
  useEffect(() => {
    setValue((v) => Math.max(v, engine.protegidos()));
    const id = setInterval(() => setValue((v) => Math.max(v, engine.protegidos())), 1000);
    return () => clearInterval(id);
  }, [bonus]);

  const chars = [...fmtBRL(value)];
  return (
    <span className={cn("inline-flex items-baseline font-mono font-semibold tabular-nums leading-none", className)} aria-label={fmtBRL(value)}>
      {chars.map((ch, i) => {
        const d = Number(ch);
        const fromRight = chars.length - i;
        if (Number.isNaN(d) || ch.trim() === "") {
          return (
            <span key={`s${fromRight}`} aria-hidden="true" className={ch === "R" || ch === "$" ? "opacity-60" : undefined}>
              {ch === "\u00a0" ? "\u2009" : ch}
            </span>
          );
        }
        return (
          <span key={`d${fromRight}`} aria-hidden="true" className="inline-block h-[1em] overflow-hidden">
            <span
              className="flex flex-col transition-transform duration-700 ease-out"
              style={{ transform: `translateY(-${d}em)` }}
            >
              {DIGITS.map((n) => (
                <span key={n} className="h-[1em]">
                  {n}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}
