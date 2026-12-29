// Zakładka „Cena” w Moich autach: podpowiedź, miejsce na Otomoto i historia ceny. Składana z tych samych części co reszta karty.
import * as React from "react"

import { Liczba } from "@/components/liczby"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { pieniadze } from "@/lib/auta"
import { podpowiedzCeny, type WpisCeny } from "@/lib/cena"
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
  // Cena zmieniona po ostatnim sprawdzeniu: miejsce i podpowiedź dotyczą jeszcze starej.
  const nowa = !!o && a.sprzedaz_waluta === "PLN" && a.wystawienie_kwota !== null && a.wystawienie_kwota !== o.cena
  const p = o && (nowa ? { tytul: "Masz nową cenę", opis: "Nowe miejsce na Otomoto pojawi się po najbliższym porannym sprawdzeniu." } : podpowiedzCeny(o, bezZmian ?? 0, rachunek(a, kurs, "PLN").razem))
  const cena = a.wystawienie_kwota
  const inna = a.sprzedaz_waluta === "PLN" ? "EUR" : "PLN"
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
      {o && cena !== null && (
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          <Liczba tytul="Twoja cena" glowna={kwota(cena, a.sprzedaz_waluta)} mala={kwota(przelicz(cena, a.sprzedaz_waluta, inna, kurs)!, inna)} />
          <Liczba tytul="Miejsce od najtańszego" glowna={`${o.miejsce} z ${o.razem}`} mala={`${nowa ? "przy starej cenie, " : ""}${dataLabel(o.sprawdzone)}`} />
        </div>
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
