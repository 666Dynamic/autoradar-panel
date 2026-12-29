// „Pobierz dane” z linku Otomoto: funkcja Supabase `ogloszenie` czyta stronę ogłoszenia, tutaj nazwy zamieniają się na nasze listy.
import type { Ogloszenie } from "../../supabase/functions/ogloszenie/odczyt"
import { MARKI, markaZAuto1 } from "@/lib/marki"
import type { NoweAuto } from "@/lib/moje-auta"
import { supabase } from "@/lib/supabase"

export type { Ogloszenie }
export const linkOgloszenia = (t: string) => /^https:\/\/(www\.)?otomoto\.pl\/osobowe\/oferta\/[a-z0-9-]+-ID[0-9A-Za-z]+\.html/.test(t.trim())

const PALIWA: Record<string, string> = { diesel: "Diesel", petrol: "Benzyna", hybrid: "Hybryda", "plugin-hybrid": "Hybryda plug-in", electric: "Elektryczny", "petrol-lpg": "Benzyna + LPG" }
const SKRZYNIE: Record<string, string> = { automatic: "Automatyczna", manual: "Manualna" }
const klucz = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "")

// Otomoto pisze „A4 Avant”, „XC 60”, „Cupra Formentor”; nasza lista ma „A4”, „XC60”, „Formentor”. Spoza listy: nazwa z ogłoszenia.
export function markaModel(marka: string, model: string): { marka: string; model: string } {
  const ma = marka === "DS Automobiles" ? "DS" : markaZAuto1(marka) ?? marka
  const lista = MARKI[ma] ?? []
  const nazwy = [model, model.replace(new RegExp(`^${ma} `, "i"), ""), ma === "Audi" ? model.replace(/ (Avant|Limousine|Sportback|Cabrio|Coup[eé])$/i, "") : model, model.replace(/ Crossback$/, "")]
  for (const x of nazwy) { const m = lista.find((l) => klucz(l) === klucz(x)); if (m) return { marka: ma, model: m } }
  return { marka: ma, model }
}

export function zOgloszenia(o: Ogloszenie): Partial<NoweAuto> {
  return {
    ...markaModel(o.marka, o.model), rok: o.rok, przebieg_km: o.przebieg_km, moc_km: o.moc_km, paliwo: PALIWA[o.paliwo ?? ""] ?? null, skrzynia: SKRZYNIE[o.skrzynia ?? ""] ?? null,
    wystawienie_kwota: o.cena, sprzedaz_waluta: o.waluta, wystawienie_data: o.wystawione, notatka: o.opis, ogloszenie: o.link,
  }
}

const BLEDY: Record<string, string> = {
  link: "To nie jest link do ogłoszenia auta na Otomoto.", brak: "Otomoto nie pokazuje tego ogłoszenia. Sprawdź, czy jest aktywne.",
  odmowa: "Otomoto odmówiło podania danych. Wpisz je ręcznie.", odczyt: "Nie udało się odczytać tego ogłoszenia. Wpisz dane ręcznie.",
}
// Serwer zdjęć Otomoto odmawia kodowi innych stron, więc zdjęcie też przychodzi przez funkcję.
export async function pobierzZdjecieOtomoto(url: string): Promise<Blob> {
  const { data, error } = await supabase.functions.invoke("ogloszenie", { body: { zdjecie: url } })
  if (error || !(data instanceof Blob)) throw new Error("zdjęcie")
  return new Blob([data], { type: "image/jpeg" })
}

export async function pobierzOgloszenie(link: string): Promise<Ogloszenie> {
  const { data, error } = await supabase.functions.invoke("ogloszenie", { body: { link } })
  if (error || !data) throw new Error("Nie udało się połączyć. Spróbuj jeszcze raz.")
  if (data.blad) throw new Error(BLEDY[data.blad] ?? "Nie udało się pobrać ogłoszenia. Spróbuj jeszcze raz.")
  return data as Ogloszenie
}
