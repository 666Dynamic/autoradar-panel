// Zakładka „Cena” w Moich autach: podpowiedź, miejsce na Otomoto i historia ceny. Składana z tych samych części co reszta karty.
import { Lista } from "@/components/liczby"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { pieniadze } from "@/lib/auta"
import { podpowiedzCeny, type DaneCeny } from "@/lib/cena"
import { dataLabel, przelicz } from "@/lib/moje-auta"

const zl = (n: number) => pieniadze(n, "pln")

export function Cena({ c, kurs, zmienCene }: { c: DaneCeny; kurs: number; zmienCene: () => void }) {
  const p = podpowiedzCeny(c)
  const dwie = (n: number) => (
    <span className="inline-flex flex-wrap items-baseline justify-end gap-x-2">
      <span>{zl(n)}</span><span className="text-xs text-muted-foreground">{pieniadze(przelicz(n, "PLN", "EUR", kurs), "eur")}</span>
    </span>
  )
  return (
    <div className="flex flex-col gap-4">
      <Alert><AlertTitle>{p.tytul}</AlertTitle><AlertDescription>{p.opis}</AlertDescription></Alert>
      <Lista tytul="Na Otomoto" wiersze={[
        ["Twoja cena", dwie(c.cena)], ["Miejsce od najtańszego", `${c.miejsce} z ${c.razem}`],
        ["Najtańsze podobne", dwie(c.najtansze)], ["Średnia 5 najtańszych", dwie(c.srednia5)], ["Sprawdzone", dataLabel(c.sprawdzone)],
      ]} />
      <div className="rounded-lg border">
        <Table>
          <TableHeader><TableRow><TableHead>Od kiedy</TableHead><TableHead className="text-right">Cena</TableHead><TableHead className="text-right">Zmiana</TableHead></TableRow></TableHeader>
          <TableBody>
            {c.historia.map((h, i) => ({ ...h, zmiana: i ? h.cena - c.historia[i - 1].cena : null })).reverse().map((h) => (
              <TableRow key={h.od}>
                <TableCell>{dataLabel(h.od)}</TableCell>
                <TableCell className="text-right tabular-nums">{zl(h.cena)}</TableCell>
                <TableCell className="text-right tabular-nums">{h.zmiana === null ? "wystawione" : (h.zmiana > 0 ? "+" : "") + zl(h.zmiana)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Button variant="outline" size="sm" onClick={zmienCene}>Zmień cenę</Button>
    </div>
  )
}
