// Odczyt jednego ogłoszenia Otomoto ze strony, którą widzi każdy. Bez sieci, żeby dało się to przetestować.
export type Ogloszenie = {
  link: string; marka: string; model: string; rok: number | null; przebieg_km: number | null; moc_km: number | null; paliwo: string | null; skrzynia: string | null
  cena: number | null; waluta: "EUR" | "PLN"; wystawione: string | null; opis: string; wyposazenie: string[]; zdjecia: string[]
}

// Tylko strona ogłoszenia auta osobowego, bez dopisków po znaku zapytania. null = to nie jest taki link.
export function czystyLink(link: unknown): string | null {
  const m = String(link ?? "").trim().match(/^https:\/\/(?:www\.)?otomoto\.pl\/osobowe\/oferta\/([a-z0-9-]+-ID[0-9A-Za-z]+)\.html(?:[?#].*)?$/)
  return m ? `https://www.otomoto.pl/osobowe/oferta/${m[1]}.html` : null
}

// Tylko zdjęcie ogłoszenia z serwera zdjęć Otomoto, żeby funkcja nie pobierała niczego innego.
export const czysteZdjecie = (url: unknown): string | null =>
  typeof url === "string" && /^https:\/\/[a-z0-9-]+\.apollo\.olxcdn\.com\/v1\/files\/[A-Za-z0-9_-][A-Za-z0-9._-]*\/image$/.test(url) ? url : null

const ZNAKI: Record<string, string> = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", "#39": "'" }
const bezHtml = (t: string) => t.replace(/<br\s*\/?>|<\/(p|li|div)>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&(nbsp|amp|lt|gt|quot|apos|#39);/g, (_, z) => ZNAKI[z])
  .split("\n").map((l) => l.trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim()

// deno-lint-ignore no-explicit-any
type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any

export function odczytaj(html: string, link: string): Ogloszenie | null {
  const tresc = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1]
  if (!tresc) return null
  let a: Json
  try { a = JSON.parse(tresc)?.props?.pageProps?.advert } catch { return null }
  if (!a?.parametersDict) return null
  const p = (k: string): Json => a.parametersDict[k]?.values?.[0]
  const liczba = (v: unknown) => (/^\d+(\.\d+)?$/.test(String(v ?? "")) ? Math.round(Number(v)) : null)
  if (!p("make")?.label || !p("model")?.label) return null
  const data = a.originalCreatedAt ?? a.createdAt // createdAt przesuwa się przy odnowieniu ogłoszenia
  return {
    link, marka: p("make").label, model: p("model").label, rok: liczba(p("year")?.value), przebieg_km: liczba(p("mileage")?.value), moc_km: liczba(p("engine_power")?.value),
    paliwo: p("fuel_type")?.value ?? null, skrzynia: p("gearbox")?.value ?? null,
    cena: liczba(a.price?.value), waluta: a.price?.currency === "EUR" ? "EUR" : "PLN",
    wystawione: /^\d{4}-\d{2}-\d{2}T/.test(data ?? "") ? new Date(data).toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" }) : null,
    opis: bezHtml(String(a.description ?? "")),
    wyposazenie: (a.equipment ?? []).flatMap((g: Json) => (g.values ?? []).map((v: Json) => String(v.label))),
    zdjecia: (a.images?.photos ?? []).map((z: Json) => String(z.url)).filter(czysteZdjecie).slice(0, 60),
  }
}
