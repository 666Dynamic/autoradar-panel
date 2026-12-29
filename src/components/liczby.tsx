// Wspólne dla okna Auto1/Danii i okna Moich aut: kafelek z liczbą i lista „nazwa – wartość”.
import type * as React from "react"

import { cn } from "@/lib/utils"

export function Lista({ tytul, wiersze }: { tytul: string; wiersze: [string, React.ReactNode][] }) {
  return (
    <div className="flex flex-col gap-1 text-sm">
      <h3 className="font-medium">{tytul}</h3>
      <dl className="flex flex-col gap-1">
        {wiersze.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3">
            <dt className="shrink-0 text-muted-foreground">{k}</dt>
            <dd className="text-right tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

// Jedna z głównych liczb na górze okna: duża w wybranej walucie, pod nią mała w drugiej.
export function Liczba({ tytul, opis, glowna, mala, className }: { tytul: string; opis?: string; glowna: string; mala?: string; className?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-lg border p-2.5 sm:p-3">
      <span className="truncate text-xs text-muted-foreground">{tytul}{opis && <span className="max-sm:hidden"> · {opis}</span>}</span>
      <span className={cn("text-base font-semibold tabular-nums whitespace-nowrap sm:text-xl", className)}>{glowna}</span>
      {mala && <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">{mala}</span>}
    </div>
  )
}
