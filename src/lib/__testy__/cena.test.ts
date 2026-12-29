import { describe, expect, it } from "vitest"

import { cenaNaPiatke, podpowiedzCeny, type WynikOtomoto } from "@/lib/cena"
import { markaModel, zOgloszenia } from "@/lib/otomoto"
import { czysteZdjecie, czystyLink, odczytaj } from "../../../supabase/functions/ogloszenie/odczyt"

const o = (z: Partial<WynikOtomoto> = {}): WynikOtomoto => ({ cena: 49900, miejsce: 6, razem: 137, najtansze: 45900, piate: 49777, srednia5: 47655, widoczne: true, sprawdzone: "2026-12-29", ...z })
const opis = (...x: Parameters<typeof podpowiedzCeny>) => podpowiedzCeny(...x).opis.replaceAll("\u00a0", " ")

it("podpowiedź ceny", () => {
  expect(cenaNaPiatke(o())).toBe(49700)
  expect(podpowiedzCeny(o(), 38, 40000).tytul.replaceAll("\u00a0", " ")).toBe("Obniż do 49.700 zł")
  expect(opis(o(), 38, 40000)).toBe("Cena stoi od 38 dni, a 200 zł mniej da Ci miejsce w pierwszej piątce najtańszych.")
  expect(opis(o(), 38, 50000)).toContain("Straciłbyś 300 zł.")
  expect(opis(o({ miejsce: 1, razem: 1, piate: null }), 0, null)).toBe("Nie ma teraz drugiego podobnego auta.")
  expect(podpowiedzCeny(o(), 13, null).tytul).toBe("Jeszcze poczekaj")
  expect(opis(o(), 0, null)).toBe("Cena jest od dzisiaj. Za 49.700 zł byłbyś w pierwszej piątce najtańszych.")
  expect([1, 5].map((miejsce) => podpowiedzCeny(o({ miejsce }), 38, null).tytul)).toEqual(["Nie obniżaj", "Nie obniżaj"])
})

describe("ogłoszenie z linku", () => {
  const link = "https://www.otomoto.pl/osobowe/oferta/audi-a4-avant-ID6abc.html"
  const p = (value: string, label = value) => ({ values: [{ value, label }] })
  const advert = {
    price: { value: "49900", currency: "PLN" }, createdAt: "2026-12-16T08:12:22Z", originalCreatedAt: "2026-11-15T23:30:00Z", description: "<p>Audi &amp; reszta</p><p><br></p><p>Druga</p>",
    parametersDict: { make: p("audi", "Audi"), model: p("a4-avant", "A4 Avant"), year: p("2018"), mileage: p("239600", "239 600 km"), engine_power: p("190"), fuel_type: p("diesel"), gearbox: p("automatic") },
    equipment: [{ values: [{ label: "Radio" }] }], images: { photos: [{ url: "https://ireland.apollo.olxcdn.com/v1/files/x/image" }, { url: "https://zly.example/x" }] },
  }
  const strona = (a: unknown) => `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { advert: a } } })}</script></html>`

  it("przyjmuje tylko link ogłoszenia auta", () => {
    expect(czystyLink(link + "?isPreview=1")).toBe(link)
    for (const zly of ["https://www.otomoto.pl/osobowe/audi", "http://www.otomoto.pl/osobowe/oferta/a-ID1.html", "https://otomoto.pl.zly.pl/osobowe/oferta/a-ID1.html", "https://zly.pl/https://www.otomoto.pl/osobowe/oferta/a-ID1.html", null]) expect(czystyLink(zly)).toBeNull()
  })
  it("przyjmuje tylko zdjęcie z serwera zdjęć", () => {
    const z = "https://ireland.apollo.olxcdn.com/v1/files/a.b-c_d/image"
    expect(czysteZdjecie(z)).toBe(z)
    for (const zly of [z + "?x", z.replace("https", "http"), "https://zly.pl/v1/files/a/image", "https://ireland.apollo.olxcdn.com.zly.pl/v1/files/a/image", "https://ireland.apollo.olxcdn.com/v1/files/../image", null, 5]) expect(czysteZdjecie(zly)).toBeNull()
  })
  it("czyta dane i zamienia na nasze nazwy", () => {
    const x = odczytaj(strona(advert), link)!
    expect(x).toMatchObject({ rok: 2018, przebieg_km: 239600, moc_km: 190, cena: 49900, waluta: "PLN", wystawione: "2026-11-16", opis: "Audi & reszta\n\nDruga", wyposazenie: ["Radio"], zdjecia: ["https://ireland.apollo.olxcdn.com/v1/files/x/image"] })
    expect(zOgloszenia(x)).toMatchObject({ marka: "Audi", model: "A4", paliwo: "Diesel", skrzynia: "Automatyczna", wystawienie_kwota: 49900, ogloszenie: link })
    expect(odczytaj("<html></html>", link)).toBeNull()
    expect(odczytaj(strona(null), link)).toBeNull()
  })
  it("nazwy modeli z Otomoto trafiają na listę", () => {
    const m = (a: string, b: string) => Object.values(markaModel(a, b)).join(" ")
    expect([m("Audi", "A4 Allroad"), m("Volvo", "XC 60"), m("Cupra", "Cupra Formentor"), m("Skoda", "Octavia"), m("DS Automobiles", "DS 7 Crossback"), m("Mercedes-Benz", "Klasa C"), m("Skoda", "Rapid")])
      .toEqual(["Audi A4 Allroad", "Volvo XC60", "Cupra Formentor", "Škoda Octavia", "DS DS 7", "Mercedes-Benz Klasa C", "Škoda Rapid"])
  })
})
