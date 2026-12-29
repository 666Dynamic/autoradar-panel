// Linki „podobne auta” dla Moich aut: Otomoto i mobile.de, z zasadami porównania ze skanu:
// rocznik ±2, moc ±10 KM, przebieg do +40.000 km, paliwo, skrzynia, bez uszkodzonych, od najtańszych.
import type { Auto } from "@/lib/dane"
import type { Wiersz } from "@/lib/auta"
import { linkMobile } from "@/lib/mobile"
import { zAuta1 } from "@/lib/moje-auta"

export type DoPorownania = { marka?: string | null; model?: string | null; rok?: number | null; przebieg_km?: number | null; moc_km?: number | null; paliwo?: string | null; skrzynia?: string | null; ogloszenie?: string | null }

// Nazwa z listy panelu → [Otomoto, Auto1 (z niej korzysta tabela modeli mobile.de)]
const PALIWO: Record<string, [string, string | null]> = {
  Diesel: ["diesel", "diesel"], Benzyna: ["petrol", "petrol"], Hybryda: ["hybrid", "hybrid"], "Hybryda plug-in": ["plugin-hybrid", "hybrid"], Elektryczny: ["electric", "electro"], "Benzyna + LPG": ["petrol-lpg", null],
}
const SKRZYNIA: Record<string, [string, string]> = { Automatyczna: ["automatic", "automatic"], Manualna: ["manual", "manual"] }

const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")

// Audi ma na Otomoto osobne modele dla nadwozi. Nadwozie bierzemy z linku ogłoszenia, a bez niego najczęstsze.
const NADWOZIA_AUDI: Record<string, string> = { a1: "sportback", a3: "sportback", a4: "avant", a5: "sportback", a6: "avant" }
const OTOMOTO: Record<string, string> = {
  "cupra/formentor": "cupra-formentor", "cupra/leon": "cupra-leon", "ds-automobiles/ds-7": "ds-7-crossback", "ds-automobiles/ds7-crossback": "ds-7-crossback",
  "mercedes-benz/m-klasse": "ml", "land-rover/evoque": "range-rover-evoque", "toyota/rav-4": "rav4", "nissan/navara-pick-up": "navara",
}
function modelOtomoto(marka: string, model: string, ogloszenie?: string | null): [string, string] {
  const mk = marka === "DS" ? "ds-automobiles" : slug(marka)
  const m = slug(model)
  const nadwozie = mk === "audi" ? NADWOZIA_AUDI[m] : undefined
  if (nadwozie) return [mk, `${m}-${ogloszenie?.toLowerCase().match(new RegExp(`audi-${m}-(avant|limousine|sportback|cabrio|coupe)`))?.[1] ?? nadwozie}`]
  if (OTOMOTO[`${mk}/${m}`]) return [mk, OTOMOTO[`${mk}/${m}`]]
  if (mk === "mini" && /^(mini|cabrio|coupe|roadster)$/.test(m)) return [mk, "cooper"]
  return [mk, m
    // wersje nadwozia z nazw Auto1, których Otomoto nie rozdziela
    .replace(/^(insignia|zafira|vito|i20|i30|rapid|auris|e-klasse|a-klasse|a7|evoque|wrangler)-(sports-tourer|grand-sport|country-tourer|tourer|mixto|active|fastback|spaceback|touring-sports|all-terrain|limousine|sportback|cabriolet|unlimited)$/, "$1")
    .replace(/^evoque$/, "range-rover-evoque").replace(/^(pro-)?cee-d$/, "$1ceed").replace(/^ds(\d)$/, "ds-$1").replace(/^golf-vii-sportsvan$/, "golf-sportsvan").replace(/^astra-gtc$/, "astra")
    .replace(/^([a-z])-klass?[ae]$/, "klasa-$1").replace(/^([a-z]{3})-klasse$/, "$1") // C-Klasse, V-Klasa, GLC-Klasse
    .replace(/^(\d)er$/, "seria-$1").replace(/^golf-(v|vi|vii|viii)$/, "golf")
    .replace(/^t[4567](?:-1)?-(transporter|multivan|caravelle)$/, "$1").replace(/^t[4567](?:-1)?-kombi$/, "transporter")
    .replace(/^id-(\d)$/, "id$1").replace(/^xc(\d\d)$/, "xc-$1")]
}

export function linkOtomoto(a: DoPorownania): string | null {
  if (!a.marka || !a.model) return null
  const [marka, model] = modelOtomoto(a.marka, a.model, a.ogloszenie)
  const q: [string, string | number | null | undefined][] = [
    ["filter_enum_make", marka], ["filter_enum_model", model], ["filter_enum_damaged", 0],
    ["filter_enum_fuel_type", PALIWO[a.paliwo ?? ""]?.[0]], ["filter_enum_gearbox", SKRZYNIA[a.skrzynia ?? ""]?.[0]],
    ["filter_float_year:from", a.rok && a.rok - 2], ["filter_float_year:to", a.rok && a.rok + 2],
    ["filter_float_engine_power:from", a.moc_km && Math.max(0, a.moc_km - 10)], ["filter_float_engine_power:to", a.moc_km && a.moc_km + 10],
    ["filter_float_mileage:to", a.przebieg_km == null ? null : a.przebieg_km + 40000],
    ["order", "filter_float_price:asc"],
  ]
  return "https://www.otomoto.pl/osobowe?" + new URLSearchParams(q.flatMap(([k, v]) => (v === null || v === undefined ? [] : [[`search[${k}]`, String(v)]])))
}

const MOBILE: Record<string, string> = {
  "DS|DS 3": "DS Automobiles|DS3", "DS|DS 4": "DS Automobiles|DS4", "DS|DS 7": "DS Automobiles|DS7 Crossback", "Land Rover|Range Rover Evoque": "Land Rover|Evoque",
  "Nissan|Navara": "Nissan|Navara Pick-up", "Volkswagen|Transporter": "Volkswagen|T6 Transporter", "Mercedes-Benz|CLS": "Mercedes-Benz|CLS-Klasse", "Mercedes-Benz|GLE": "Mercedes-Benz|GLE-Klasse",
}
// null, gdy brakuje rocznika lub przebiegu albo modelu nie ma w tabeli mobile.de.
export function linkMobileMoje(a: DoPorownania): string | null {
  if (!a.marka || !a.model || !a.rok || a.przebieg_km == null) return null
  const [make, model] = (MOBILE[`${a.marka}|${a.model}`] ?? `${a.marka.normalize("NFD").replace(/[\u0300-\u036f]/g, "")}|${a.model.replace(/^Klasa (\w)$/, "$1-Klasse").replace(/^(\w)-Klasa$/, "$1-Klasse").replace(/^Seria (\d)$/, "$1er")}`).split("|")
  return linkMobile({
    make, model, title: `${make} ${model}`, reg: `${a.rok}-01`, km: a.przebieg_km, hp: a.moc_km ?? null, fuel: PALIWO[a.paliwo ?? ""]?.[1] ?? null, gear: SKRZYNIA[a.skrzynia ?? ""]?.[1] ?? null,
  } as Auto)
}

// Auto ze skanu Auto1: te same linki co w zakładce Auto1. Składamy własne tylko dla aut spoza skanu
// albo gdy dane auta zostały poprawione ręcznie.
export function linkiRynku(a: DoPorownania, zSkanu?: Wiersz): { otomoto: string | null; mobile: string | null } {
  const { marka, model, rok, przebieg_km, moc_km, paliwo, skrzynia } = zSkanu ? zAuta1(zSkanu) : {}
  const teSame = zSkanu && Object.entries({ marka, model, rok, przebieg_km, moc_km, paliwo, skrzynia }).every(([k, v]) => (a[k as keyof DoPorownania] ?? null) === (v ?? null))
  if (teSame) return { otomoto: zSkanu.search_url ?? linkOtomoto(a), mobile: linkMobile(zSkanu) }
  return { otomoto: linkOtomoto(a), mobile: linkMobileMoje(a) }
}
