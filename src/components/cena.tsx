// Zakładka „Cena” w Moich autach: podpowiedź, miejsce na Otomoto i historia ceny. Składana z tych samych części co reszta karty.
import * as React from "react"

import { Lista } from "@/components/liczby"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { pieniadze } from "@/lib/auta"
import { cenaNaPiatke, podpowiedzCeny, type WpisCeny } from "@/lib/cena"
import { dataLabel, dniOd, historiaCeny, przelicz, rachunek, type MojeAuto } from "@/lib/moje-auta"

const kwota = (n: number, w: WpisCeny["waluta"]) => pieniadze(n, w === "EUR" ? "eur" : "pln")

export function Cena({ a, kurs, zmienCene }: { a: MojeAuto; kurs: number; zmienCene: () => void }) {
  const [historia, ustaw] = React.useState<WpisCeny[] | null>(null)
  const [blad, ustawBlad] = React.useState(false)
  React.useEffect(() => {
    let aktywne = true
    historiaCeny(a.id).then((h) => aktywne && ustaw(h), () => aktywne && ustawBlad(true))
    return () => { aktywne = false }
  }, [a.id])
  if (blad) return <p className="text-sm text-muted-foreground">Nie udało się wczytać historii ceny. Otwórz auto jeszcze raz.</p>
  if (!historia) return <p className="text-sm text-muted-foreground">Wczytuję…</p>

  const o = a.status === "na_sprzedaz" ? a.otomoto : null
  const bezZmian = dniOd(historia.at(-1)?.od ?? a.wystawienie_data, null)
  const p = o && podpowiedzCeny(o, bezZmian ?? 0, rachunek(a, kurs, "PLN").razem)
  const cel = o && cenaNaPiatke(o)
  const dwie = (n: number | null) => (n === null ? "—" : (
    <span className="inline-flex flex-wrap items-baseline justify-end gap-x-2">
      <span>{kwota(n, "PLN")}</span><span className="text-xs text-muted-foreground">{kwota(przelicz(n, "PLN", "EUR", kurs)!, "EUR")}</span>
    </span>
  ))
  const wiersze = historia.map((h, i) => {
    const przed = historia[i - 1]
    return { ...h, zmiana: !przed ? "wystawione" : przed.waluta !== h.waluta ? "—" : (h.kwota > przed.kwota ? "+" : "") + kwota(h.kwota - przed.kwota, h.waluta) }
  }).reverse()
  return (
    <div className="flex flex-col gap-4">
      <Alert>
        <AlertTitle>{p ? p.tytul : "Brak porównania z Otomoto"}</AlertTitle>
        <AlertDescription>{p ? p.opis : a.status === "na_sprzedaz"
          ? "Miejsce na Otomoto pojawi się po najbliższym porannym sprawdzeniu. Auto musi mieć rocznik, przebieg, moc, paliwo, skrzynię i cenę."
          : "Miejsce na Otomoto sprawdzamy dla aut ze statusem „Na sprzedaż”."}</AlertDescription>
      </Alert>
      {o && (
        <Lista tytul="Na Otomoto" wiersze={[
          ["Twoja cena", dwie(o.cena)], ["Miejsce od najtańszego", `${o.miejsce} z ${o.razem}`],
          ...(cel ? [["Cena na pierwszą piątkę", dwie(cel)] as [string, React.ReactNode]] : []),
          ["Najtańsze podobne", dwie(o.najtansze)], ["Średnia 5 najtańszych", dwie(o.srednia5)], ["Sprawdzone", dataLabel(o.sprawdzone)],
        ]} />
      )}
      {wiersze.length > 0 && (
        <div className="rounded-lg border">
          <Table>
            <TableHeader><TableRow><TableHead>Od kiedy</TableHead><TableHead className="text-right">Cena</TableHead><TableHead className="text-right">Zmiana</TableHead></TableRow></TableHeader>
            <TableBody>
              {wiersze.map((h) => (
                <TableRow key={h.od}>
                  <TableCell>{dataLabel(h.od)}</TableCell>
                  <TableCell className="text-right tabular-nums">{kwota(h.kwota, h.waluta)}</TableCell>
                  <TableCell className="text-right tabular-nums">{h.zmiana}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <Button variant="outline" size="sm" onClick={zmienCene}>Zmień cenę</Button>
    </div>
  )
}
