// Okno auta z Moich aut. Nowe auto: trzy kroki (Dane, Stan, Zdjęcia). Zapisane auto: zakładki z Podsumowaniem na początku.
// Rozmiar okna jest stały; przewija się tylko treść. Składane z gotowych komponentów shadcn.
import * as React from "react"
import { ImageIcon, SquareIcon, Trash2Icon, UploadIcon, XIcon } from "lucide-react"
import { toast } from "sonner"

import { Cena } from "@/components/cena"
import { Galeria, Post, PrzyciskLinku, SprawdzAuto } from "@/components/karta-auta"
import { Liczba, Lista } from "@/components/liczby"
import { Pole, PoleDaty, PoleKwoty, PoleLiczby, PoleZListy } from "@/components/pola"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { FieldDescription } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { Item, ItemActions, ItemContent, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Wybor } from "@/components/wybor"
import { pieniadze, przygotuj, type Wiersz } from "@/lib/auta"
import type { Dane } from "@/lib/dane"
import { linkOgloszenia, pobierzOgloszenie, zOgloszenia } from "@/lib/otomoto"
import { ogloszenie, POLA_OGLOSZENIA, type Ogloszenie } from "@/lib/ogloszenia"
import { LATA, MARKI, MIESIACE, PALIWA, SKRZYNIE, ZRODLA } from "@/lib/marki"
import { linkiRynku } from "@/lib/rynek"
import { CARVERTICAL, linkiSprawdzenia } from "@/lib/sprawdz"
import {
  czyPdf, dataLabel, dniOd, dodajAuto, NAZWA_STATUSU, nastepnyNumer, pamietanaWaluta, poKolei, przelicz, przesun, rachunek, RODZAJE, STATUSY, sumaSzkod,
  usunAuto, usunZdjecie, zAuta1, zapamietajWalute, zmienAuto, zmienZdjecie,
  type MojeAuto, type NoweAuto, type Rodzaj, type Status, type Szkoda, type Wal, type Zdjecie,
} from "@/lib/moje-auta"
import { cn } from "@/lib/utils"
import { czystyVin, rozpoznajVin } from "@/lib/vin"

export type Wgrywanie = { autoId: string; rodzaj: Rodzaj; gotowe: number; razem: number; bledy: number }

const KLUCZ_WALUTY = "ar_moje_waluta_auta" // ostatnio wybrana waluta zakupu nowego auta
const KLUCZ_SPRZEDAZY = "ar_moje_waluta_sprzedazy"
const KROKI = [["dane", "Dane"], ["stan", "Stan"], ["zdjecia", "Zdjęcia"]] as const
const ile = (n: number) => (n === 1 ? "zdjęcie" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? "zdjęcia" : "zdjęć")
// Kwota z groszami, gdy są: „7.900,50 €”.
const kw = (n: number | null, w: Wal) =>
  n === null ? "—" : `${n.toLocaleString("de-DE", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })} ${w === "EUR" ? "€" : "zł"}`

const druga = (w: Wal): Wal => (w === "EUR" ? "PLN" : "EUR")
// Kwota w swojej walucie, a pod nią mniejsza w drugiej, po kursie z nocnego skanu.
function WDwochWalutach({ kwota, waluta, kurs }: { kwota: number | null; waluta: Wal; kurs: number }) {
  if (kwota === null) return null
  return (
    <span className="flex flex-col items-end tabular-nums">
      <span>{kw(Math.round(kwota * 100) / 100, waluta)}</span>
      <span className="text-xs font-normal text-muted-foreground">{kw(Math.round(przelicz(kwota, waluta, druga(waluta), kurs)!), druga(waluta))}</span>
    </span>
  )
}

// ---------- Formularz ----------

type Formularz = {
  status: Status; zrodlo: MojeAuto["zrodlo"]; zrodlo_id: string; vin: string; marka: string; model: string; rok: string
  rej_miesiac: string; rej_rok: string; paliwo: string; skrzynia: string; moc: string; przebieg: string; wlasciciele: string
  zakup_data: string | null; przyjazd_data: string | null; wystawienie_data: string | null; waluta: Wal; walutaTransportu: Wal; walutaSprzedazy: Wal; zakup: number | null; transport: number | null
  docelowa: number | null; sprzedaz: number | null; sprzedaz_data: string | null; ogloszenie: string
  szkody: Szkoda[]; lakier: string; notatka: string; wyposazenie: string[]
}
const s = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v))
const n = (v: string) => (v.trim() === "" ? null : Number(v.replace(/\D/g, "")) || null)

function zAuta(a: MojeAuto | null): Formularz {
  const waluta = a?.zakup_waluta ?? pamietanaWaluta(KLUCZ_WALUTY, "EUR")
  return {
    status: a?.status ?? "kupione", zrodlo: a?.zrodlo ?? "auto1", zrodlo_id: s(a?.zrodlo_id), vin: s(a?.vin), marka: s(a?.marka), model: s(a?.model),
    rok: s(a?.rok), rej_miesiac: s(a?.rej_miesiac), rej_rok: s(a?.rej_rok), paliwo: s(a?.paliwo), skrzynia: s(a?.skrzynia), moc: s(a?.moc_km),
    przebieg: s(a?.przebieg_km), wlasciciele: s(a?.wlasciciele), zakup_data: a?.zakup_data ?? null, przyjazd_data: a?.przyjazd_data ?? null, wystawienie_data: a?.wystawienie_data ?? null,
    waluta, walutaTransportu: a?.transport_waluta ?? waluta, walutaSprzedazy: a?.sprzedaz_waluta ?? pamietanaWaluta(KLUCZ_SPRZEDAZY, "PLN"),
    zakup: a?.zakup_kwota ?? null, transport: a?.transport_kwota ?? null,
    docelowa: a?.wystawienie_kwota ?? null, sprzedaz: a?.sprzedaz_kwota ?? null, sprzedaz_data: a?.sprzedaz_data ?? null, ogloszenie: s(a?.ogloszenie),
    szkody: (a?.szkody ?? []).map((x) => ({ ...x, waluta: x.waluta ?? waluta })), lakier: a?.lakier ?? "", notatka: a?.notatka ?? "", wyposazenie: a?.lista?.wyposazenie ?? [],
  }
}

function doBazy(f: Formularz, stara: MojeAuto | null): NoweAuto {
  const nazwa = [f.marka, f.model].filter(Boolean).join(" ").trim() || stara?.nazwa || "Auto bez nazwy"
  return {
    nazwa, status: f.status, zrodlo: f.zrodlo, zrodlo_id: f.zrodlo === "auto1" ? f.zrodlo_id.trim().toUpperCase() || null : stara?.zrodlo_id ?? null,
    vin: f.vin || null, marka: f.marka.trim() || null, model: f.model.trim() || null, rok: n(f.rok), rej_miesiac: n(f.rej_miesiac), rej_rok: n(f.rej_rok),
    paliwo: f.paliwo || null, skrzynia: f.skrzynia || null, moc_km: n(f.moc), przebieg_km: n(f.przebieg), wlasciciele: f.wlasciciele || null,
    zakup_data: f.zakup_data, przyjazd_data: f.przyjazd_data, wystawienie_data: f.wystawienie_data, zakup_waluta: f.waluta, transport_waluta: f.walutaTransportu, sprzedaz_waluta: f.walutaSprzedazy, zakup_kwota: f.zakup,
    transport_kwota: f.transport, wystawienie_kwota: f.docelowa, sprzedaz_kwota: f.status === "sprzedane" ? f.sprzedaz : null,
    sprzedaz_data: f.status === "sprzedane" ? f.sprzedaz_data : null, ogloszenie: f.ogloszenie.trim() || null,
    szkody: f.szkody, lakier: f.lakier, notatka: f.notatka, lista: { ...stara?.lista, wyposazenie: f.wyposazenie },
  }
}

// ---------- Okno ----------

export function OknoMojegoAuta({ auto, otwarte, zamknij, dane, kurs, waluta, zdjecia, adresy, wgrywanie, wgrajDo, zatrzymaj, zmienZdjecia, zapisane, usuniete }: {
  auto: MojeAuto | null // null = nowe auto
  otwarte: boolean
  zamknij: () => void
  dane: Dane
  kurs: number
  waluta: Wal // waluta listy: w niej są duże kwoty w Podsumowaniu
  zdjecia: Zdjecie[] // zdjęcia tego auta
  adresy: Record<string, string>
  wgrywanie: Wgrywanie | null
  wgrajDo: (autoId: string, rodzaj: Rodzaj, pliki: (File | string)[]) => Promise<Zdjecie[]>
  zatrzymaj: () => void
  zmienZdjecia: (zmienione: Zdjecie[], usuniete: string[]) => void
  zapisane: (a: MojeAuto, czyNowe: boolean) => void
  usuniete: (id: string) => void
}) {
  const [f, ustawF] = React.useState<Formularz>(() => zAuta(auto))
  const [zakladka, ustawZakladke] = React.useState(auto ? "podsumowanie" : "dane")
  const [zmienione, ustawZmienione] = React.useState(false)
  const [czekam, ustawCzekam] = React.useState(false)
  const [pytanie, ustawPytanie] = React.useState<"zamknij" | "usun" | null>(null)
  const [zVin, ustawZVin] = React.useState<{ marka: string; model: string; rok: string }>({ marka: "", model: "", rok: "" })
  const [pobieram, ustawPobieram] = React.useState(false)
  const [pobrane, ustawPobrane] = React.useState<string | null>(null)
  const [zLinku, ustawZLinku] = React.useState<string[]>([]) // zdjęcia z ogłoszenia, czekają na zapis auta
  const id = React.useRef<string | null>(auto?.id ?? null) // do zapisów (asynchronicznie)
  const [wBazie, ustawWBazie] = React.useState(!!auto) // do wyświetlania
  const zmien = (z: Partial<Formularz>) => { ustawF((x) => ({ ...x, ...z })); ustawZmienione(true) }

  const auta1 = React.useMemo(() => przygotuj(dane.rows), [dane])
  const zSkanu = f.zrodlo === "auto1" && f.zrodlo_id.trim() ? auta1.find((r) => r.id.toUpperCase() === f.zrodlo_id.trim().toUpperCase()) : undefined
  const vin = rozpoznajVin(f.vin)

  const zapiszWBazie = async (): Promise<MojeAuto> => {
    const rekord = doBazy(f, auto)
    const nowe = !id.current
    const a = nowe ? await dodajAuto(rekord) : await zmienAuto(id.current!, rekord)
    id.current = a.id
    ustawWBazie(true)
    if (nowe) { zapamietajWalute(KLUCZ_WALUTY, f.waluta); zapamietajWalute(KLUCZ_SPRZEDAZY, f.walutaSprzedazy) }
    zapisane(a, nowe)
    ustawZmienione(false)
    return a
  }
  const zapisz = async () => {
    ustawCzekam(true)
    try {
      const a = await zapiszWBazie()
      if (zLinku.length) wgrajDo(a.id, "moje", zLinku) // w tle, okno może się zamknąć
      toast.success("Zapisano.")
      zamknij()
    } catch {
      toast.error("Nie udało się zapisać. Spróbuj jeszcze raz.")
    } finally {
      ustawCzekam(false)
    }
  }
  // Zdjęcia potrzebują auta w bazie: nowe auto zapisuje się samo przy pierwszym zdjęciu.
  const autoDoZdjec = async () => id.current ?? (await zapiszWBazie()).id

  const wpiszVin = (t: string) => {
    const v = czystyVin(t)
    const r = rozpoznajVin(v)
    const z: Partial<Formularz> = { vin: v }
    // nowy VIN podmienia to, co wpisał poprzedni VIN; tego, co wybrałeś sam, nie rusza
    const podmien = (k: "marka" | "model" | "rok", w: string) => { if (w && (!f[k] || f[k] === zVin[k])) z[k] = w; else if (!w && f[k] && f[k] === zVin[k]) z[k] = "" }
    if (r) {
      podmien("marka", r.marka ?? "")
      podmien("model", r.model ?? "")
      podmien("rok", r.rok ? String(r.rok) : "")
      ustawZVin({ marka: r.marka ?? "", model: r.model ?? "", rok: r.rok ? String(r.rok) : "" })
    }
    zmien(z)
  }
  const wpiszNumer = (t: string) => {
    const nr = t.toUpperCase().replace(/\s/g, "")
    const r = auta1.find((x) => x.id.toUpperCase() === nr)
    const z: Partial<Formularz> = { zrodlo_id: nr }
    if (r) {
      const d = zAuta1(r)
      Object.assign(z, {
        marka: d.marka ?? f.marka, model: d.model ?? f.model, rok: s(d.rok) || f.rok, rej_miesiac: s(d.rej_miesiac) || f.rej_miesiac,
        rej_rok: s(d.rej_rok) || f.rej_rok, paliwo: d.paliwo ?? f.paliwo, skrzynia: d.skrzynia ?? f.skrzynia, moc: s(d.moc_km) || f.moc,
        przebieg: s(d.przebieg_km) || f.przebieg,
      })
      if (f.zakup === null && r.a_eur !== null && f.waluta === "EUR") z.zakup = r.a_eur
    }
    zmien(z)
  }

  // Dane z ogłoszenia: nowe auto wypełnia się całe, w zapisanym tylko puste pola, cena i data wystawienia. Zdjęcia, gdy auto nie ma żadnych.
  const pobierz = async () => {
    ustawPobieram(true)
    ustawPobrane(null)
    try {
      const o = await pobierzOgloszenie(f.ogloszenie)
      const d = zOgloszenia(o)
      const nowe: Partial<Formularz> = {
        marka: s(d.marka), model: s(d.model), rok: s(d.rok), przebieg: s(d.przebieg_km), moc: s(d.moc_km), paliwo: s(d.paliwo), skrzynia: s(d.skrzynia),
        wystawienie_data: d.wystawienie_data ?? null, notatka: s(d.notatka), wyposazenie: o.wyposazenie, ogloszenie: o.link,
      }
      const pusty = (v: unknown) => v === null || v === "" || (Array.isArray(v) && !v.length)
      const pola = Object.fromEntries(Object.entries(nowe).filter(([k, v]) => !pusty(v) && (k === "ogloszenie" || k === "wystawienie_data" || !auto || pusty(f[k as keyof Formularz])))) as Partial<Formularz>
      zmien({ ...pola, ...(o.cena !== null ? { docelowa: o.cena, walutaSprzedazy: o.waluta } : {}), ...(!auto ? { status: "na_sprzedaz" as Status, ...(f.zrodlo_id ? {} : { zrodlo: "inne" as const }) } : {}) })
      const zdj = zdjecia.length ? [] : o.zdjecia
      ustawZLinku(zdj)
      ustawPobrane(`Dane z ogłoszenia są wpisane.${zdj.length ? ` Zdjęcia (${zdj.length}) dodadzą się po zapisaniu.` : ""}${f.rej_rok ? "" : " Pierwszą rejestrację wpisz sam, Otomoto ukrywa jej datę."}${auto ? "" : " Cenę zakupu i VIN też."}`)
    } catch (e) {
      ustawPobrane((e as Error).message)
    } finally {
      ustawPobieram(false)
    }
  }

  const tytul = [f.marka, f.model].filter(Boolean).join(" ") || auto?.nazwa || "Dodaj auto"
  const razem = f.zakup === null && f.transport === null ? null : (f.zakup ?? 0) + (przelicz(f.transport, f.walutaTransportu, f.waluta, kurs) ?? 0)
  const krok = KROKI.findIndex(([k]) => k === zakladka)

  // ---- Dane ----
  const daneAuta = (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Pole id="ma-ogloszenie" etykieta="Link do ogłoszenia" className="sm:col-span-2">
          <InputGroup>
            <InputGroupInput id="ma-ogloszenie" type="url" autoComplete="off" placeholder="wklej link z Otomoto" value={f.ogloszenie} onChange={(e) => { zmien({ ogloszenie: e.target.value }); ustawPobrane(null); ustawZLinku([]) }} />
            {linkOgloszenia(f.ogloszenie) && <InputGroupAddon align="inline-end"><InputGroupButton variant="default" disabled={pobieram} onClick={pobierz}>{pobieram ? "Pobieram…" : "Pobierz dane"}</InputGroupButton></InputGroupAddon>}
          </InputGroup>
          {pobrane && <Alert><AlertDescription>{pobrane}</AlertDescription></Alert>}
        </Pole>
        <Pole id="ma-skad" etykieta="Skąd auto" className="sm:col-span-2">
          <Wybor id="ma-skad" value={f.zrodlo === "dania" ? "inne" : f.zrodlo} onChange={(v) => zmien({ zrodlo: (v || "inne") as Formularz["zrodlo"] })} puste="wybierz" opcje={ZRODLA.map(([a, b]) => [a, b])} />
        </Pole>
        {f.zrodlo === "auto1" && (
          <Pole id="ma-numer" etykieta="Numer Auto1" className="sm:col-span-2">
            <Input id="ma-numer" autoComplete="off" spellCheck={false} className="uppercase" value={f.zrodlo_id} onChange={(e) => wpiszNumer(e.target.value)} />
            {zSkanu ? (
              <Alert><AlertDescription>Auto z nocnego skanu: {zSkanu.title}. Dane niżej są wypełnione, możesz je poprawić.</AlertDescription></Alert>
            ) : f.zrodlo_id.trim().length >= 7 ? (
              <Alert><AlertDescription>Tego numeru nie ma w ostatnim nocnym skanie. Dane wpisz albo wybierz niżej.</AlertDescription></Alert>
            ) : null}
          </Pole>
        )}
        <Pole id="ma-vin" etykieta="VIN" className="sm:col-span-2">
          <Input id="ma-vin" autoComplete="off" spellCheck={false} className="tracking-wide uppercase" value={f.vin} onChange={(e) => wpiszVin(e.target.value)} />
          {vin && (
            <Alert><AlertDescription>
              {!vin.marka ? "Nie rozpoznano tego VIN. Wybierz markę i model z listy." : (
                <>
                  Z numeru VIN: {[vin.marka, vin.model, vin.rok && `rocznik ${vin.rok}`].filter(Boolean).join(", ")}.{" "}
                  {vin.kandydaci.length ? (
                    <span className="inline-flex flex-wrap items-center gap-1.5">Ten VIN pasuje do dwóch modeli, wybierz:
                      {vin.kandydaci.map((k) => <Button key={k} type="button" size="xs" variant={f.model === k ? "default" : "outline"} onClick={() => zmien({ model: k })}>{k}</Button>)}
                    </span>
                  ) : [!vin.model && "model", !vin.rok && "rocznik"].filter(Boolean).length ? `${[!vin.model && "Model", !vin.rok && (vin.model ? "Rocznik" : "rocznik")].filter(Boolean).join(" i ")} wybierz z listy.` : ""}
                </>
              )}
            </AlertDescription></Alert>
          )}
          {linkiSprawdzenia(czystyVin(f.vin), f.zrodlo === "dania").length > 0 && (
            <SprawdzAuto linki={linkiSprawdzenia(czystyVin(f.vin), f.zrodlo === "dania")} />
          )}
        </Pole>
        <Pole id="ma-marka" etykieta="Marka">
          <PoleZListy id="ma-marka" wartosc={f.marka} opcje={Object.keys(MARKI)} ustaw={(v) => zmien(v === f.marka ? {} : { marka: v, model: MARKI[v] ? "" : f.model })} />
        </Pole>
        <Pole id="ma-model" etykieta="Model">
          <PoleZListy id="ma-model" wartosc={f.model} opcje={MARKI[f.marka] ?? []} disabled={!f.marka} ustaw={(v) => zmien({ model: v })} />
        </Pole>
        <Pole id="ma-rok" etykieta="Rocznik">
          <Wybor id="ma-rok" value={f.rok} onChange={(v) => zmien({ rok: v })} puste="wybierz" opcje={LATA.map((r) => [r, r])} />
        </Pole>
        <Pole id="ma-rej" etykieta="Pierwsza rejestracja">
          <div className="grid grid-cols-2 gap-2">
            <Wybor id="ma-rej" value={f.rej_miesiac} onChange={(v) => zmien({ rej_miesiac: v })} puste="miesiąc" opcje={MIESIACE.map((m, i) => [String(i + 1), `${i + 1}. ${m}`])} />
            <Wybor value={f.rej_rok} onChange={(v) => zmien({ rej_rok: v })} puste="rok" opcje={LATA.map((r) => [r, r])} />
          </div>
        </Pole>
        <Pole id="ma-paliwo" etykieta="Paliwo"><Wybor id="ma-paliwo" value={f.paliwo} onChange={(v) => zmien({ paliwo: v })} puste="wybierz" opcje={PALIWA.map((x) => [x, x])} /></Pole>
        <Pole id="ma-skrzynia" etykieta="Skrzynia"><Wybor id="ma-skrzynia" value={f.skrzynia} onChange={(v) => zmien({ skrzynia: v })} puste="wybierz" opcje={SKRZYNIE.map((x) => [x, x])} /></Pole>
        <Pole id="ma-moc" etykieta="Moc"><PoleLiczby id="ma-moc" wartosc={f.moc} ustaw={(v) => zmien({ moc: v })} jednostka="KM" maks={4} /></Pole>
        <Pole id="ma-km" etykieta="Przebieg"><PoleLiczby id="ma-km" wartosc={f.przebieg} ustaw={(v) => zmien({ przebieg: v })} jednostka="km" maks={7} /></Pole>
        <Pole id="ma-wlasciciele" etykieta="Liczba właścicieli"><Wybor id="ma-wlasciciele" value={f.wlasciciele} onChange={(v) => zmien({ wlasciciele: v })} puste="wybierz" opcje={["1", "2", "3", "4", "5+"].map((x) => [x, x])} /></Pole>
        <Pole id="ma-status" etykieta="Status"><Wybor id="ma-status" value={f.status} onChange={(v) => zmien({ status: (v || "kupione") as Status })} puste="wybierz" opcje={STATUSY.map(([a, b]) => [a, b])} /></Pole>
        <Pole id="ma-zakup-data" etykieta="Data zakupu"><PoleDaty id="ma-zakup-data" wartosc={f.zakup_data} ustaw={(v) => zmien({ zakup_data: v })} /></Pole>
        <Pole id="ma-przyjazd" etykieta="Przyjazd auta"><PoleDaty id="ma-przyjazd" wartosc={f.przyjazd_data} ustaw={(v) => zmien({ przyjazd_data: v })} /></Pole>
        <Pole id="ma-wystawienie-data" etykieta="Data wystawienia"><PoleDaty id="ma-wystawienie-data" wartosc={f.wystawienie_data} ustaw={(v) => zmien({ wystawienie_data: v })} /></Pole>
      </div>

      <section className="flex flex-col gap-4">
        <h3 className="font-medium">Ceny</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Pole id="ma-zakup" etykieta="Cena zakupu"><PoleKwoty id="ma-zakup" wartosc={f.zakup} waluta={f.waluta} ustawWalute={(w) => zmien(f.transport === null ? { waluta: w, walutaTransportu: w } : { waluta: w })} ustaw={(v) => zmien({ zakup: v })} /></Pole>
          <Pole id="ma-transport" etykieta="Transport"><PoleKwoty id="ma-transport" wartosc={f.transport} waluta={f.walutaTransportu} ustawWalute={(w) => zmien({ walutaTransportu: w })} ustaw={(v) => zmien({ transport: v })} /></Pole>
          <div className="sm:col-span-2">
            <Liczba tytul="Razem z transportem" glowna={pelne(przelicz(razem, f.waluta, waluta, kurs), waluta)} mala={pelne(przelicz(razem, f.waluta, druga(waluta), kurs), druga(waluta))} />
          </div>
          <Pole id="ma-docelowa" etykieta="Cena, za którą chcę sprzedać" className="sm:col-span-2"><PoleKwoty id="ma-docelowa" wartosc={f.docelowa} waluta={f.walutaSprzedazy} ustawWalute={(w) => zmien({ walutaSprzedazy: w })} ustaw={(v) => zmien({ docelowa: v })} /></Pole>
          {f.status === "sprzedane" && (
            <>
              <Pole id="ma-sprzedaz" etykieta="Cena sprzedaży"><PoleKwoty id="ma-sprzedaz" wartosc={f.sprzedaz} waluta={f.walutaSprzedazy} ustawWalute={(w) => zmien({ walutaSprzedazy: w })} ustaw={(v) => zmien({ sprzedaz: v })} /></Pole>
              <Pole id="ma-sprzedaz-data" etykieta="Data sprzedaży"><PoleDaty id="ma-sprzedaz-data" wartosc={f.sprzedaz_data} ustaw={(v) => zmien({ sprzedaz_data: v })} /></Pole>
            </>
          )}
        </div>
      </section>
    </div>
  )

  return (
    <>
      <Dialog open={otwarte} onOpenChange={(v) => { if (!v) { if (zmienione) ustawPytanie("zamknij"); else zamknij() } }}>
        <DialogContent id="okno-mojego-auta" className="flex h-[min(46rem,92svh)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
          onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus() }}>
          <Tabs value={zakladka} onValueChange={ustawZakladke} className="min-h-0 flex-1 gap-0">
            <DialogHeader className="gap-3 border-b p-4">
              <DialogTitle className="flex items-center gap-2 pr-8">{tytul}{auto && <Badge variant={f.status === "sprzedane" ? "secondary" : "outline"}>{NAZWA_STATUSU[f.status]}</Badge>}</DialogTitle>
              <DialogDescription className="sr-only">{auto ? "Podsumowanie auta i zakładki do poprawiania danych, stanu i zdjęć." : "Dodawanie auta w trzech krokach: dane i ceny, stan, zdjęcia."}</DialogDescription>
              <TabsList className="w-full">
                {auto && <TabsTrigger value="podsumowanie">Podsumowanie</TabsTrigger>}
                {auto && <TabsTrigger value="cena">Cena</TabsTrigger>}
                {KROKI.map(([k, t], i) => <TabsTrigger key={k} value={k}>{auto ? t : `${i + 1}. ${t}`}</TabsTrigger>)}
              </TabsList>
            </DialogHeader>

            {auto && (
              <TabsContent value="podsumowanie" className="min-h-0 overflow-y-auto p-4">
                <Podsumowanie a={{ ...auto, ...doBazy(f, auto) }} zSkanu={zSkanu} kurs={kurs} waluta={waluta} zdjecia={zdjecia} adresy={adresy} />
              </TabsContent>
            )}
            {auto && (
              <TabsContent value="cena" className="min-h-0 overflow-y-auto p-4">
                <Cena a={auto} kurs={kurs} zmienCene={() => { ustawZakladke("dane"); setTimeout(() => document.getElementById("ma-docelowa")?.focus(), 50) }} />
              </TabsContent>
            )}
            <TabsContent value="dane" className="min-h-0 overflow-y-auto p-4">{daneAuta}</TabsContent>
            <TabsContent value="stan" className="min-h-0 overflow-y-auto p-4">
              <Stan f={f} kurs={kurs} zmien={zmien} zdjecia={zdjecia} adresy={adresy} dodajZdjecie={async (p) => (await wgrajDo(await autoDoZdjec(), "inne", [p]))[0]} />
            </TabsContent>
            <TabsContent value="zdjecia" data-przewijane className="min-h-0 overflow-y-auto p-4">
              <Zdjecia nazwa={tytul} zdjecia={zdjecia} adresy={adresy} wgrywanie={wgrywanie} zatrzymaj={zatrzymaj} zmienZdjecia={zmienZdjecia}
                wgraj={async (r, pliki) => {
                  try {
                    await wgrajDo(await autoDoZdjec(), r, pliki)
                  } catch {
                    toast.error("Nie udało się zapisać auta przed wgraniem zdjęć.")
                  }
                }} />
            </TabsContent>
          </Tabs>

          <DialogFooter className="mx-0 mb-0 flex-row items-center">
            {wBazie && <Button variant="ghost" onClick={() => ustawPytanie("usun")}><Trash2Icon />Usuń</Button>}
            <span className="flex-1" />
            {auto ? (
              zmienione ? <Button disabled={czekam} onClick={zapisz}>{czekam ? "Zapisuję…" : "Zapisz"}</Button> : <Button variant="outline" onClick={zamknij}>Zamknij</Button>
            ) : (
              <>
                {krok > 0 && <Button variant="outline" onClick={() => ustawZakladke(KROKI[krok - 1][0])}>Wstecz</Button>}
                <Button variant={krok < 2 ? "outline" : "default"} disabled={czekam} onClick={zapisz}>{czekam ? "Zapisuję…" : "Zapisz"}</Button>
                {krok < 2 && <Button onClick={() => ustawZakladke(KROKI[krok + 1][0])}>Dalej</Button>}
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={pytanie !== null} onOpenChange={(v) => !v && ustawPytanie(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pytanie === "usun" ? `Usunąć ${tytul}?` : "Zapisać zmiany?"}</AlertDialogTitle>
            <AlertDialogDescription>{pytanie === "usun" ? "Auto i wszystkie jego zdjęcia znikną na zawsze." : "W tym aucie są niezapisane zmiany."}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            {pytanie === "usun" ? (
              <>
                <AlertDialogCancel>Anuluj</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={async () => {
                  try {
                    await usunAuto(id.current!, zdjecia)
                    usuniete(id.current!)
                    toast.success("Usunięto.")
                  } catch {
                    toast.error("Nie udało się usunąć.")
                  }
                }}>Usuń</AlertDialogAction>
              </>
            ) : (
              <>
                <AlertDialogCancel>Wróć</AlertDialogCancel>
                <AlertDialogAction variant="outline" onClick={zamknij}>Nie zapisuj</AlertDialogAction>
                <AlertDialogAction onClick={zapisz}>Zapisz</AlertDialogAction>
              </>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </>
  )
}

// ---- Podsumowanie: ta sama karta co w Auto1, tylko do czytania ----
const pelne = (n: number | null, w: Wal) => pieniadze(n, w === "EUR" ? "eur" : "pln")

// Dane auta do wzorów postów. Kraj PL: auto stoi już u właściciela.
const doPosta = (a: MojeAuto): Ogloszenie => ({
  ...POLA_OGLOSZENIA, kraj: "PL", auto: [a.marka, a.model].filter(Boolean).join(" ") || a.nazwa, vin: a.vin ?? "", paliwo: a.paliwo ?? "", skrzynia: a.skrzynia ?? "",
  rejestracja: a.rej_rok ? [a.rej_miesiac && String(a.rej_miesiac).padStart(2, "0"), a.rej_rok].filter(Boolean).join(".") : s(a.rok),
  przebieg: s(a.przebieg_km), moc: s(a.moc_km), cena: s(a.wystawienie_kwota && Math.round(a.wystawienie_kwota)), waluta: a.sprzedaz_waluta === "EUR" ? "eur" : "pln",
})

function Podsumowanie({ a, zSkanu, kurs, waluta, zdjecia, adresy }: { a: MojeAuto; zSkanu?: Wiersz; kurs: number; waluta: Wal; zdjecia: Zdjecie[]; adresy: Record<string, string> }) {
  const r = rachunek(a, kurs, waluta)
  const dni = dniOd(a.przyjazd_data, a.sprzedaz_data)
  const obrazy = RODZAJE.flatMap(([rodzaj]) => zdjecia.filter((z) => z.rodzaj === rodzaj && !czyPdf(z) && adresy[z.sciezka]).sort(poKolei)).map((z) => adresy[z.sciezka])
  const zrodlo = a.zrodlo === "dania" ? "Dania" : ZRODLA.find(([z]) => z === a.zrodlo)?.[1] ?? "—"
  const adres = (u: string | null | undefined) => (u && /^https?:\/\//.test(u) ? u : null)
  const { otomoto, mobile } = linkiRynku(a, zSkanu)
  const linki = ([["Ogłoszenie", adres(a.ogloszenie)], ["Auto1", a.zrodlo === "auto1" ? adres(zSkanu?.auto1_url ?? a.link) : null], ["Otomoto", otomoto], ["mobile.de", mobile]] as const)
  const sprawdz = linkiSprawdzenia(a.vin, a.zrodlo === "dania")
  const post = doPosta(a)
  // Kwota w walucie listy, obok mała w drugiej.
  const dwie = (n: number | null, w: Wal = waluta, klasa = "", plus = "") => (n === null ? "—" : (
    <span className="inline-flex flex-wrap items-baseline justify-end gap-x-2">
      <span className={klasa}>{plus}{pelne(przelicz(n, w, waluta, kurs), waluta)}</span>
      <span className="text-xs text-muted-foreground">{plus}{pelne(przelicz(n, w, druga(waluta), kurs), druga(waluta))}</span>
    </span>
  ))
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">{linki.map(([nazwa, url]) => url && <PrzyciskLinku key={nazwa} nazwa={nazwa} url={url} />)}</div>
      <SprawdzAuto className="-mt-2" linki={sprawdz.length ? sprawdz : [CARVERTICAL]} />
      {obrazy.length > 0 ? <div className="flex min-w-0 flex-col gap-2"><Galeria nazwa={a.nazwa} zdjecia={obrazy} /></div> : <p className="text-sm text-muted-foreground">Brak zdjęć.</p>}
      <div className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
        <Lista tytul="Auto" wiersze={[
          ["Rocznik", a.rok ?? "—"], ["Pierwsza rejestracja", a.rej_rok ? [a.rej_miesiac && String(a.rej_miesiac).padStart(2, "0"), a.rej_rok].filter(Boolean).join(".") : "—"],
          ["Przebieg", a.przebieg_km === null ? "—" : `${a.przebieg_km.toLocaleString("de-DE")} km`], ["Paliwo", a.paliwo ?? "—"], ["Skrzynia", a.skrzynia ?? "—"],
          ["Moc", a.moc_km === null ? "—" : `${a.moc_km} KM`], ["Właściciele", a.wlasciciele ?? "—"], ["VIN", a.vin ?? "—"],
          ["Skąd", [zrodlo, a.zrodlo_id].filter(Boolean).join(" ")],
        ]} />
        <Lista tytul="Zakup i sprzedaż" wiersze={[
          ["Data zakupu", dataLabel(a.zakup_data)], ["Przyjazd", dataLabel(a.przyjazd_data)], ["Wystawione", dataLabel(a.wystawienie_data)],
          ...(a.status === "sprzedane" ? [["Data sprzedaży", dataLabel(a.sprzedaz_data)] as [string, string]] : []),
          ["Na placu", dni === null ? "—" : `${dni} ${dni === 1 ? "dzień" : "dni"}`],
          ["Cena zakupu", dwie(a.zakup_kwota, a.zakup_waluta)], ["Transport", dwie(a.transport_kwota, a.transport_waluta ?? a.zakup_waluta)],
          ["Naprawy", dwie(sumaSzkod(a.szkody, a.zakup_waluta, waluta, kurs) || null)], ["Razem koszt", dwie(r.razem)],
          [r.zakonczone ? "Sprzedane za" : "Cena wystawienia", dwie(r.cena)],
          ["Zysk", dwie(r.zysk, waluta, !r.zysk ? "" : r.zysk > 0 ? "text-success" : "text-destructive", r.zysk && r.zysk > 0 ? "+" : "")],
        ]} />
      </div>
      {(a.lakier || a.notatka) && (
        <div className="grid grid-cols-1 gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
          {([["Lakier", a.lakier], ["Notatki", a.notatka]] as const).map(([t, v]) => v && (
            <div key={t} className="flex flex-col gap-1"><h3 className="font-medium">{t}</h3><p className="break-words whitespace-pre-wrap text-muted-foreground">{v}</p></div>
          ))}
        </div>
      )}
      {a.lista?.wyposazenie?.length ? <div className="flex flex-wrap gap-1.5">{a.lista.wyposazenie.map((w) => <Badge key={w} variant="outline">{w}</Badge>)}</div> : null}
      {a.status !== "sprzedane" && <Post id={a.id} nazwaFacebook="Na sprzedaż" facebook={ogloszenie(post, "sprzedaz")} whatsapp={ogloszenie(post, "whatsapp")} />}
    </div>
  )
}

// ---- Stan ----
function Stan({ f, kurs, zmien, zdjecia, adresy, dodajZdjecie }: {
  f: Formularz; kurs: number; zmien: (z: Partial<Formularz>) => void; zdjecia: Zdjecie[]; adresy: Record<string, string>; dodajZdjecie: (p: File) => Promise<Zdjecie | undefined>
}) {
  const [opis, ustawOpis] = React.useState("")
  const [kwota, ustawKwote] = React.useState<number | null>(null)
  const [waluta, ustawWalute] = React.useState<Wal>(f.szkody.at(-1)?.waluta ?? f.waluta) // jak przy ostatniej szkodzie
  const [zdjecie, ustawZdjecie] = React.useState<string | null>(null)
  const [wybor, ustawWybor] = React.useState(false)
  const [wgrywam, ustawWgrywam] = React.useState(false)
  const plik = React.useRef<HTMLInputElement>(null)
  const opisRef = React.useRef<HTMLInputElement>(null)
  const dodaj = () => {
    if (!opis.trim()) return opisRef.current?.focus()
    zmien({ szkody: [...f.szkody, { opis: opis.trim(), kwota, waluta, zdjecie }] })
    ustawOpis(""); ustawKwote(null); ustawZdjecie(null)
    opisRef.current?.focus()
  }
  const waluty = new Set(f.szkody.filter((x) => x.kwota).map((x) => x.waluta ?? f.waluta))
  const walutaSumy = waluty.size === 1 ? [...waluty][0] : f.waluta // różne waluty: suma w walucie zakupu
  const suma = sumaSzkod(f.szkody, f.waluta, walutaSumy, kurs)
  const enter = (e: React.KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); dodaj() } }
  const zdj = (id?: string | null) => zdjecia.find((z) => z.id === id)
  const obrazy = zdjecia.filter((z) => !czyPdf(z)).sort(poKolei)
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h3 className="font-medium">Szkody</h3>
        {f.szkody.length > 0 && (
          <ItemGroup className="gap-2">
            {f.szkody.map((x, i) => (
              <Item key={i} role="listitem" variant="outline" size="xs" className="flex-nowrap">
                {zdj(x.zdjecie) && adresy[zdj(x.zdjecie)!.sciezka] && <ItemMedia variant="image"><img src={adresy[zdj(x.zdjecie)!.sciezka]} alt="" /></ItemMedia>}
                <ItemContent className="min-w-0"><span className="break-words">{x.opis}</span></ItemContent>
                <ItemActions>
                  <WDwochWalutach kwota={x.kwota} waluta={x.waluta ?? f.waluta} kurs={kurs} />
                  <Button variant="ghost" size="icon-sm" aria-label="Usuń szkodę" onClick={() => zmien({ szkody: f.szkody.filter((_, j) => j !== i) })}><XIcon /></Button>
                </ItemActions>
              </Item>
            ))}
            {suma > 0 && (
              <Item role="listitem" variant="muted" size="xs">
                <ItemContent><ItemTitle>Razem</ItemTitle></ItemContent>
                <ItemActions className="pr-9 font-medium max-md:pr-11"><WDwochWalutach kwota={suma} waluta={walutaSumy} kurs={kurs} /></ItemActions>
              </Item>
            )}
          </ItemGroup>
        )}
        <div className="grid items-end gap-3 sm:grid-cols-2">
          <Pole id="ma-szk-opis" etykieta="Opis szkody"><Input ref={opisRef} id="ma-szk-opis" autoComplete="off" value={opis} onChange={(e) => ustawOpis(e.target.value)} onKeyDown={enter} /></Pole>
          <Pole id="ma-szk-kwota" etykieta="Naprawa"><PoleKwoty id="ma-szk-kwota" wartosc={kwota} ustaw={ustawKwote} waluta={waluta} ustawWalute={ustawWalute} enter={dodaj} /></Pole>
          <Button variant={zdjecie ? "secondary" : "outline"} disabled={wgrywam} onClick={() => ustawWybor(true)}><ImageIcon />{wgrywam ? "Wgrywam…" : zdjecie ? "Zdjęcie wybrane" : "Zdjęcie szkody"}</Button>
          <Button onClick={dodaj}>Dodaj szkodę</Button>
        </div>
      </section>
      <Pole id="ma-lakier" etykieta="Lakier">
        <Textarea id="ma-lakier" value={f.lakier} onChange={(e) => zmien({ lakier: e.target.value })} />
        <FieldDescription>Np. drzwi lewe 250 µm, błotnik 180 µm.</FieldDescription>
      </Pole>
      <Pole id="ma-notatki" etykieta="Notatki"><Textarea id="ma-notatki" value={f.notatka} onChange={(e) => zmien({ notatka: e.target.value })} /></Pole>

      <input ref={plik} type="file" accept="image/*" className="hidden" onChange={async (e) => {
        const p = e.target.files?.[0]
        e.target.value = ""
        if (!p) return
        ustawWybor(false)
        ustawWgrywam(true)
        const z = await dodajZdjecie(p).catch(() => undefined)
        ustawWgrywam(false)
        if (z) ustawZdjecie(z.id)
        else toast.error("Nie udało się wgrać zdjęcia.")
      }} />
      <Dialog open={wybor} onOpenChange={ustawWybor}>
        <DialogContent className="max-h-[85svh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Zdjęcie do szkody</DialogTitle>
            <DialogDescription>Wybierz jedno z wrzuconych albo dodaj nowe (trafi do grupy Inne).</DialogDescription>
          </DialogHeader>
          {obrazy.length > 0 && (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {obrazy.map((z) => (
                <button key={z.id} type="button" onClick={() => { ustawZdjecie(z.id); ustawWybor(false) }}
                  className={cn("aspect-[4/3] overflow-hidden rounded-md", zdjecie === z.id && "ring-2 ring-primary")}>
                  <img src={adresy[z.sciezka]} alt="" loading="lazy" className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}
          <DialogFooter>
            {zdjecie && <Button variant="ghost" onClick={() => { ustawZdjecie(null); ustawWybor(false) }}>Bez zdjęcia</Button>}
            <Button onClick={() => plik.current?.click()}>Nowe zdjęcie</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ---- Zdjęcia ----
function Zdjecia({ nazwa, zdjecia, adresy, wgrywanie, zatrzymaj, zmienZdjecia, wgraj }: {
  nazwa: string; zdjecia: Zdjecie[]; adresy: Record<string, string>; wgrywanie: Wgrywanie | null; zatrzymaj: () => void
  zmienZdjecia: (zmienione: Zdjecie[], usuniete: string[]) => void; wgraj: (r: Rodzaj, pliki: File[]) => Promise<void>
}) {
  const [grupa, ustawGrupe] = React.useState<Rodzaj>(() => RODZAJE.find(([r]) => zdjecia.some((z) => z.rodzaj === r))?.[0] ?? "sprzedawca")
  const [nad, ustawNad] = React.useState(false)
  const [duze, ustawDuze] = React.useState<Zdjecie | null>(null)
  const [doUsuniecia, ustawDoUsuniecia] = React.useState<string | null>(null)
  const [kolejka, ustawKolejke] = React.useState<string[] | null>(null) // kolejność w trakcie przeciągania
  const [nadGrupa, ustawNadGrupa] = React.useState<Rodzaj | null>(null) // zakładka, nad którą jest przeciągane zdjęcie
  const [ciagniete, ustawCiagniete] = React.useState<string | null>(null)
  const siatka = React.useRef<HTMLDivElement>(null)
  const ciagnie = React.useRef(false)
  const poCiagnieciu = React.useRef(false) // puszczenie zdjęcia nie ma go powiększać
  const zapisy = React.useRef<Promise<unknown>>(Promise.resolve())
  const plik = React.useRef<HTMLInputElement>(null)
  const lista = zdjecia.filter((z) => z.rodzaj === grupa).sort(poKolei)
  const widok = kolejka ? [...kolejka.flatMap((id) => lista.find((z) => z.id === id) ?? []), ...lista.filter((z) => !kolejka.includes(z.id))] : lista

  // Zmiana widać od razu; do bazy zapisy idą po kolei, żeby szybkie przestawianie się nie pomieszało.
  const zapisz = (zmiany: { id: string; z: Partial<Zdjecie> }[]) => {
    const stare = zmiany.flatMap((x) => zdjecia.find((y) => y.id === x.id) ?? [])
    zmienZdjecia(stare.map((x) => ({ ...x, ...zmiany.find((y) => y.id === x.id)!.z })), [])
    zapisy.current = zapisy.current.then(() => Promise.all(zmiany.map((x) => zmienZdjecie(x.id, x.z)))).catch(() => {
      zmienZdjecia(stare, [])
      toast.error("Nie udało się zapisać kolejności. Spróbuj jeszcze raz.")
    })
  }
  const wrzuc = (pliki: FileList | File[] | null | undefined) => {
    const obrazy = [...(pliki ?? [])].filter((p) => p.type.startsWith("image/"))
    if (obrazy.length) wgraj(grupa, obrazy)
  }

  // W trakcie przeciągania palcem okno się nie przewija (React nie pozwala tego zatrzymać zwykłym onTouchMove).
  const saZdjecia = lista.length > 0
  React.useEffect(() => {
    const el = siatka.current
    if (!el) return
    const blokuj = (e: TouchEvent) => { if (ciagnie.current) e.preventDefault() }
    el.addEventListener("touchmove", blokuj, { passive: false })
    return () => el.removeEventListener("touchmove", blokuj)
  }, [saZdjecia])

  // Przeciąganie: przytrzymaj zdjęcie (palec) albo złap i rusz (myszka). Puszczone na zakładce trafia do tej grupy.
  const zlap = (e: React.PointerEvent, z: Zdjecie) => {
    if (e.button !== 0 || !e.isPrimary || (e.target as HTMLElement).closest("button")) return
    poCiagnieciu.current = false
    const kafel = e.currentTarget as HTMLElement
    const okno = kafel.closest<HTMLElement>("[data-przewijane]")
    const mysz = e.pointerType === "mouse"
    const x0 = e.clientX, y0 = e.clientY
    let x = x0, y = y0
    let ids = lista.map((v) => v.id)
    const start = ids.indexOf(z.id)
    let cel: Rodzaj | null = null
    let duch: HTMLElement | null = null
    let dx = 0, dy = 0, klatka = 0

    const rysuj = () => {
      if (!duch) return
      duch.style.left = x - dx + "px"
      duch.style.top = y - dy + "px"
      const pod = document.elementFromPoint(x, y) as HTMLElement | null
      const zakladka = (pod?.closest<HTMLElement>("[data-grupa]")?.dataset.grupa ?? null) as Rodzaj | null
      cel = zakladka === z.rodzaj ? null : zakladka
      ustawNadGrupa(cel)
      const nadZdjeciem = pod?.closest<HTMLElement>("[data-zdjecie]")?.dataset.zdjecie
      if (nadZdjeciem && nadZdjeciem !== z.id && ids.includes(nadZdjeciem)) {
        const na = ids.indexOf(nadZdjeciem)
        ids = ids.filter((v) => v !== z.id)
        ids.splice(na, 0, z.id)
        ustawKolejke(ids)
      }
    }
    // Przy górnej i dolnej krawędzi okno samo się przewija, żeby dało się przenieść zdjęcie dalej.
    const przewijaj = () => {
      if (okno) {
        const o = okno.getBoundingClientRect()
        const skok = Math.abs(y - y0) < 10 ? 0 : y < o.top + 40 ? -10 : y > o.bottom - 40 ? 10 : 0
        const przed = okno.scrollTop
        if (skok) okno.scrollTop += skok
        if (okno.scrollTop !== przed) rysuj()
      }
      klatka = requestAnimationFrame(przewijaj)
    }
    const zacznij = () => {
      clearTimeout(czas)
      const r = kafel.getBoundingClientRect()
      dx = x0 - r.left; dy = y0 - r.top
      duch = kafel.cloneNode(true) as HTMLElement
      duch.removeAttribute("data-zdjecie")
      Object.assign(duch.style, { position: "fixed", width: r.width + "px", height: r.height + "px", pointerEvents: "none", zIndex: "100", opacity: "0.95", boxShadow: "0 10px 30px rgb(0 0 0 / .35)", transform: "scale(1.05)" })
      document.body.appendChild(duch)
      ciagnie.current = true
      poCiagnieciu.current = true
      ustawDoUsuniecia(null)
      ustawKolejke(ids)
      ustawCiagniete(z.id)
      rysuj()
      klatka = requestAnimationFrame(przewijaj)
    }
    const czas = setTimeout(zacznij, mysz ? 200 : 300)
    const ruch = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return
      x = ev.clientX; y = ev.clientY
      if (duch) return rysuj()
      if (Math.hypot(x - x0, y - y0) < 6) return
      if (mysz) zacznij()
      else sprzataj() // palec ruszył przed przytrzymaniem: to zwykłe przewijanie
    }
    const sprzataj = () => {
      clearTimeout(czas)
      cancelAnimationFrame(klatka)
      duch?.remove()
      ciagnie.current = false
      removeEventListener("pointermove", ruch); removeEventListener("pointerup", pusc); removeEventListener("pointercancel", przerwij)
      ustawKolejke(null); ustawCiagniete(null); ustawNadGrupa(null)
    }
    const przerwij = (ev: PointerEvent) => { if (ev.pointerId === e.pointerId) sprzataj() }
    const pusc = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return
      const przeciagane = !!duch
      sprzataj()
      if (!przeciagane) return
      if (cel) return zapisz([{ id: z.id, z: { rodzaj: cel, kolejnosc: nastepnyNumer(zdjecia, z.auto_id, cel) } }])
      // Zdjęcia dograne w trakcie przeciągania zostają za tymi, które były.
      const na = ids.indexOf(z.id)
      if (na !== start) zapisz(przesun(lista, start, na).map((v) => ({ id: v.id, z: { kolejnosc: v.kolejnosc } })))
    }
    addEventListener("pointermove", ruch); addEventListener("pointerup", pusc); addEventListener("pointercancel", przerwij)
  }

  return (
    <Tabs value={grupa} onValueChange={(r) => { ustawGrupe(r as Rodzaj); ustawDoUsuniecia(null) }} className="gap-3">
      <TabsList className="w-full">
        {RODZAJE.map(([r, t]) => (
          <TabsTrigger key={r} value={r} data-grupa={r} className={cn(r === nadGrupa && "ring-2 ring-primary")}>
            {t}<Badge variant="secondary">{zdjecia.filter((z) => z.rodzaj === r).length}</Badge>
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={grupa} className="flex flex-col gap-4">
      <p className="text-muted-foreground">{{ sprzedawca: "Zdjęcia z aukcji lub od sprzedawcy.", moje: "Twoje zdjęcia, np. do ogłoszenia.", inne: "Wszystko inne." }[grupa]}</p>

      <Empty className={cn("flex-none gap-3 border p-4", nad && "border-primary bg-muted/50")}
        onDragOver={(e) => { e.preventDefault(); ustawNad(true) }} onDragLeave={() => ustawNad(false)}
        onDrop={(e) => { e.preventDefault(); ustawNad(false); wrzuc(e.dataTransfer.files) }}>
        <EmptyHeader className="gap-1">
          <EmptyTitle>Wrzuć zdjęcia: {RODZAJE.find(([r]) => r === grupa)![1].toLowerCase()}</EmptyTitle>
          <EmptyDescription>Przeciągnij je tutaj albo wybierz, ile chcesz.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent><Button variant="outline" size="sm" onClick={() => plik.current?.click()}><UploadIcon />Wybierz zdjęcia</Button></EmptyContent>
      </Empty>
      <input ref={plik} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { wrzuc(e.target.files); e.target.value = "" }} />

      {wgrywanie && (
        <Item variant="outline" size="sm">
          <ItemContent>
            <ItemTitle>Wgrywam {wgrywanie.gotowe}/{wgrywanie.razem}{wgrywanie.bledy ? `, nieudane: ${wgrywanie.bledy}` : ""}</ItemTitle>
            <Progress value={(wgrywanie.gotowe / Math.max(wgrywanie.razem, 1)) * 100} />
          </ItemContent>
          <ItemActions><Button size="sm" variant="outline" onClick={zatrzymaj}><SquareIcon />Zatrzymaj</Button></ItemActions>
        </Item>
      )}

      {lista.length > 0 && (
        <>
          <span className="text-sm text-muted-foreground">{lista.length} {ile(lista.length)} · przytrzymaj i przesuń, żeby ułożyć; przenieś na zakładkę, żeby zmienić grupę</span>
          <div ref={siatka} className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 sm:gap-2">
            {widok.map((z, i) => (
              <div key={z.id} data-zdjecie={z.id} onPointerDown={(e) => zlap(e, z)} onContextMenu={(e) => e.preventDefault()}
                onClick={() => { if (!poCiagnieciu.current) ustawDuze(z) }}
                className={cn("relative aspect-[4/3] cursor-grab touch-manipulation overflow-hidden rounded-md bg-muted select-none [-webkit-touch-callout:none]", ciagniete === z.id && "opacity-30")}>
                {czyPdf(z) ? <span className="flex size-full items-center justify-center text-xs">PDF</span>
                  : <img src={adresy[z.sciezka]} alt={`${nazwa}, zdjęcie ${i + 1}`} loading="lazy" draggable={false} className="pointer-events-none size-full object-cover" />}
                <Badge variant="secondary" className="absolute top-1 left-1 tabular-nums">{i + 1}</Badge>
                {doUsuniecia === z.id ? (
                  <Button size="xs" variant="destructive" className="absolute top-1 right-1 bg-background hover:bg-background" onClick={async (e) => {
                    e.stopPropagation()
                    try { await usunZdjecie(z); zmienZdjecia([], [z.id]) } catch { toast.error("Nie udało się usunąć zdjęcia.") }
                    ustawDoUsuniecia(null)
                  }}>Usuń</Button>
                ) : (
                  <Button variant="secondary" size="icon-xs" aria-label="Usuń zdjęcie" className="absolute top-1 right-1" onClick={(e) => { e.stopPropagation(); ustawDoUsuniecia(z.id) }}><XIcon /></Button>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      <Dialog open={!!duze} onOpenChange={(v) => !v && ustawDuze(null)}>
        <DialogContent className="max-w-[calc(100vw-1rem)] border-0 bg-black/95 p-2 sm:max-w-[90vw]" onClick={() => ustawDuze(null)}>
          <DialogTitle className="sr-only">Zdjęcie</DialogTitle>
          <DialogDescription className="sr-only">Kliknij, żeby zamknąć.</DialogDescription>
          {duze && <img src={adresy[duze.sciezka]} alt="" className="mx-auto max-h-[88svh] max-w-full rounded object-contain" />}
        </DialogContent>
      </Dialog>
      </TabsContent>
    </Tabs>
  )
}

