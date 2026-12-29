// Pola formularza Moich aut, złożone z gotowych komponentów shadcn (Field, InputGroup, Calendar, Command).
// Wszystkie mają tę samą wysokość co zwykły Input i Select.
import * as React from "react"
import { format, parseISO } from "date-fns"
import { CalendarIcon, ChevronsUpDownIcon } from "lucide-react"
import { pl } from "react-day-picker/locale"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput, InputGroupText } from "@/components/ui/input-group"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { kwotaLiczba, kwotaNaTekst, kwotaTekst, naPolska, zPolskiej, type Wal } from "@/lib/moje-auta"

export function Pole({ id, etykieta, children, className }: { id: string; etykieta: string; children: React.ReactNode; className?: string }) {
  return (
    <Field className={className}>
      <FieldLabel htmlFor={id}>{etykieta}</FieldLabel>
      {children}
    </Field>
  )
}

function WyborWaluty({ waluta, ustaw }: { waluta: Wal; ustaw: (w: Wal) => void }) {
  return (
    <InputGroupAddon align="inline-end" aria-label="Waluta" className="gap-1">
      {([["EUR", "€", "Euro"], ["PLN", "zł", "Złote"]] as const).map(([w, znak, nazwa]) => (
        <InputGroupButton key={w} variant={w === waluta ? "default" : "ghost"} aria-label={nazwa} aria-pressed={w === waluta} className="min-w-7" onClick={() => ustaw(w)}>{znak}</InputGroupButton>
      ))}
    </InputGroupAddon>
  )
}

// Kwota z groszami; kropki tysięcy pojawiają się same. Walutę (€ albo zł) wybiera się w polu.
export function PoleKwoty({ id, wartosc, ustaw, waluta, ustawWalute, enter }: {
  id: string; wartosc: number | null; ustaw: (v: number | null) => void; waluta: Wal; ustawWalute: (w: Wal) => void; enter?: () => void
}) {
  const [t, ustawT] = React.useState(() => kwotaNaTekst(wartosc))
  const [poprzednia, ustawPoprzednia] = React.useState(wartosc)
  if (wartosc !== poprzednia) { // kwota zmieniona z zewnątrz (np. z nocnego skanu)
    ustawPoprzednia(wartosc)
    if (kwotaLiczba(t) !== wartosc) ustawT(kwotaNaTekst(wartosc))
  }
  return (
    <InputGroup>
      <InputGroupInput id={id} inputMode="decimal" autoComplete="off" value={t}
        onChange={(e) => { const x = kwotaTekst(e.target.value); ustawT(x); ustaw(kwotaLiczba(x)) }}
        onKeyDown={(e) => { if (enter && e.key === "Enter") { e.preventDefault(); enter() } }} />
      <WyborWaluty waluta={waluta} ustaw={ustawWalute} />
    </InputGroup>
  )
}

// Liczba całkowita (przebieg, moc) z kropkami tysięcy.
export function PoleLiczby({ id, wartosc, ustaw, jednostka, maks = 9 }: { id: string; wartosc: string; ustaw: (v: string) => void; jednostka: string; maks?: number }) {
  return (
    <InputGroup>
      <InputGroupInput id={id} inputMode="numeric" autoComplete="off" value={wartosc ? Number(wartosc).toLocaleString("de-DE") : ""}
        onChange={(e) => ustaw(e.target.value.replace(/\D/g, "").slice(0, maks))} />
      <InputGroupAddon align="inline-end"><InputGroupText>{jednostka}</InputGroupText></InputGroupAddon>
    </InputGroup>
  )
}

const iso = (d: Date) => format(d, "yyyy-MM-dd")

// Data: wpisujesz („8.11”, „08.11.2026”) albo wybierasz z kalendarza.
export function PoleDaty({ id, wartosc, ustaw }: { id: string; wartosc: string | null; ustaw: (v: string | null) => void }) {
  const [t, ustawT] = React.useState(naPolska(wartosc))
  const [blad, ustawBlad] = React.useState(false)
  const [otwarty, ustawOtwarty] = React.useState(false)
  const [poprzednia, ustawPoprzednia] = React.useState(wartosc)
  if (wartosc !== poprzednia) { ustawPoprzednia(wartosc); ustawT(naPolska(wartosc)) }
  const zatwierdz = () => {
    const x = t.trim() ? zPolskiej(t) : null
    ustawBlad(!!t.trim() && !x)
    if (t.trim() && !x) return
    ustawT(naPolska(x))
    if (x !== wartosc) ustaw(x)
  }
  const wybierz = (x: string | null) => { ustaw(x); ustawT(naPolska(x)); ustawBlad(false); ustawOtwarty(false) }
  const wybrana = wartosc ? parseISO(wartosc) : undefined
  return (
    <>
      <InputGroup>
        <InputGroupInput id={id} inputMode="numeric" autoComplete="off" placeholder="dd.mm.rrrr" aria-invalid={blad} value={t} onChange={(e) => ustawT(e.target.value)}
          onBlur={zatwierdz} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); zatwierdz() } }} />
        <InputGroupAddon align="inline-end">
          <Popover open={otwarty} onOpenChange={ustawOtwarty}>
            <PopoverTrigger asChild>
              <InputGroupButton size="icon-xs" aria-label="Kalendarz"><CalendarIcon /></InputGroupButton>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-auto gap-0 p-0">
              <Calendar mode="single" locale={pl} captionLayout="dropdown" startMonth={new Date(1990, 0)} endMonth={new Date(new Date().getFullYear() + 1, 11)}
                defaultMonth={wybrana} selected={wybrana} onSelect={(d) => wybierz(d ? iso(d) : null)} />
              <div className="flex justify-between p-2 pt-0">
                <Button variant="ghost" size="sm" onClick={() => wybierz(iso(new Date()))}>Dziś</Button>
                <Button variant="ghost" size="sm" onClick={() => wybierz(null)}>Wyczyść</Button>
              </div>
            </PopoverContent>
          </Popover>
        </InputGroupAddon>
      </InputGroup>
      {blad && <FieldError>Wpisz datę jako dzień.miesiąc, np. 08.11 albo 08.11.2026</FieldError>}
    </>
  )
}

// Lista z wyszukiwaniem (marka, model). Można też użyć czegoś spoza listy.
export function PoleZListy({ id, wartosc, ustaw, opcje, disabled }: { id: string; wartosc: string; ustaw: (v: string) => void; opcje: string[]; disabled?: boolean }) {
  const [otwarta, ustawOtwarta] = React.useState(false)
  const [szukane, ustawSzukane] = React.useState("")
  const wlasne = szukane.trim()
  const wybierz = (o: string) => { ustaw(o); ustawOtwarta(false) }
  return (
    // modal: bez tego lista w oknie nie przewija się kółkiem ani palcem
    <Popover modal open={otwarta} onOpenChange={(v) => { ustawOtwarta(v); ustawSzukane("") }}>
      <PopoverTrigger asChild>
        <Button id={id} variant="outline" role="combobox" aria-expanded={otwarta} disabled={disabled} className="justify-between font-normal">
          {wartosc || "wybierz"}<ChevronsUpDownIcon className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) p-0">
        <Command>
          <CommandInput placeholder="Szukaj albo wpisz" value={szukane} onValueChange={ustawSzukane} />
          <CommandList>
            <CommandGroup>
              {opcje.map((o) => <CommandItem key={o} value={o} data-checked={o === wartosc} onSelect={() => wybierz(o)}>{o}</CommandItem>)}
              {wlasne && !opcje.some((o) => o.toLowerCase() === wlasne.toLowerCase()) && (
                <CommandItem forceMount value={`użyj ${wlasne}`} onSelect={() => wybierz(wlasne)}>Użyj „{wlasne}”</CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
