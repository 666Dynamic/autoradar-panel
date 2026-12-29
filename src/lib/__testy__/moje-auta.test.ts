import { describe, expect, it } from "vitest"

import { MARKI } from "@/lib/marki"
import { ogloszenie, POLA_OGLOSZENIA } from "@/lib/ogloszenia"
import type { Wiersz } from "@/lib/auta"
import { linkMobile } from "@/lib/mobile"
import { zAuta1, kwotaLiczba, kwotaTekst, nastepnyNumer, przelicz, przesun, rachunek, zPolskiej, type MojeAuto, type Zdjecie } from "@/lib/moje-auta"
import { linkiRynku, linkMobileMoje, linkOtomoto, type DoPorownania } from "@/lib/rynek"
import { linkiSprawdzenia } from "@/lib/sprawdz"
import { rozpoznajVin } from "@/lib/vin"

const auto = (z: Partial<MojeAuto> = {}): MojeAuto => ({
  id: "a", utworzono: "", zmieniono: "", status: "kupione", nazwa: "Audi", rok: 2019, vin: null, przebieg_km: null,
  marka: null, model: null, rej_miesiac: null, rej_rok: null, paliwo: null, skrzynia: null, moc_km: null, wlasciciele: null,
  zrodlo: "auto1", zrodlo_id: null, link: null, ogloszenie: null, zakup_kwota: 10000, zakup_waluta: "EUR", zakup_data: null, przyjazd_data: null,
  transport_kwota: null, transport_waluta: null, wystawienie_data: null, wystawienie_kwota: null, min_zysk_kwota: null, sprzedaz_waluta: "EUR", sprzedaz_kwota: null, sprzedaz_data: null,
  notatka: "", lakier: "", szkody: [], lista: {}, ...z,
})

describe("Moje auta: rachunki", () => {
  it("przelicza waluty kursem zł za euro", () => {
    expect(przelicz(100, "EUR", "PLN", 4.3)).toBeCloseTo(430)
    expect(przelicz(430, "PLN", "EUR", 4.3)).toBeCloseTo(100)
    expect(przelicz(null, "EUR", "PLN", 4.3)).toBeNull()
  })

  it("koszt całkowity = zakup + transport + naprawy szkód", () => {
    const r = rachunek(auto({ transport_kwota: 450, szkody: [{ opis: "rysa", kwota: 250.5 }, { opis: "lusterko", kwota: null }] }), 4.3, "EUR")
    expect(r.koszty).toBeCloseTo(700.5)
    expect(r.razem).toBeCloseTo(10700.5)
  })

  it("zysk z ceny, za którą chcę sprzedać, w walucie widoku", () => {
    const r = rachunek(auto({ wystawienie_kwota: 13000 }), 4.3, "PLN")
    expect(r.razem).toBeCloseTo(43000)
    expect(r.zysk).toBeCloseTo(12900)
    expect(r.zakonczone).toBe(false)
    expect(rachunek(auto({ wystawienie_kwota: 13000 }), 4.3, "EUR").zysk).toBeCloseTo(3000)
  })

  it("po sprzedaży zysk liczy się z ceny sprzedaży", () => {
    const r = rachunek(auto({ wystawienie_kwota: 13000, sprzedaz_kwota: 12000 }), 4.3, "EUR")
    expect(r.zysk).toBeCloseTo(2000)
    expect(r.zakonczone).toBe(true)
  })

  it("zakup w euro, sprzedaż w złotych (i odwrotnie)", () => {
    const a = { sprzedaz_waluta: "PLN" as const, wystawienie_kwota: 55900, transport_kwota: 500 }
    expect(rachunek(auto(a), 4.3, "PLN").zysk).toBeCloseTo(55900 - 10500 * 4.3)
    expect(rachunek(auto(a), 4.3, "EUR").zysk).toBeCloseTo(13000 - 10500)
    expect(rachunek(auto({ ...a, sprzedaz_kwota: 51600 }), 4.3, "EUR").zysk).toBeCloseTo(12000 - 10500)
    expect(rachunek(auto({ zakup_waluta: "PLN", zakup_kwota: 43000, wystawienie_kwota: 13000 }), 4.3, "EUR").zysk).toBeCloseTo(3000)
  })

  it("transport i każda szkoda we własnej walucie; bez waluty liczą się w walucie zakupu", () => {
    const a = auto({ transport_kwota: 860, transport_waluta: "PLN", szkody: [{ opis: "zderzak", kwota: 430, waluta: "PLN" }, { opis: "rysa", kwota: 50, waluta: "EUR" }, { opis: "stara", kwota: 10 }] })
    expect(rachunek(a, 4.3, "EUR").razem).toBeCloseTo(10000 + 200 + 100 + 50 + 10)
    expect(rachunek(a, 4.3, "PLN").koszty).toBeCloseTo(860 + 430 + 215 + 43)
  })

  it("bez ceny zakupu nie ma kosztu całkowitego ani zysku", () => {
    const r = rachunek(auto({ zakup_kwota: null, wystawienie_kwota: 5000, transport_kwota: 100 }), 4.3, "EUR")
    expect(r.razem).toBeNull()
    expect(r.zysk).toBeNull()
  })

  it("przesuwanie zdjęć zmienia numery tylko tych, które ruszyły", () => {
    const z = (id: string, kolejnosc: number): Zdjecie => ({ id, auto_id: "a", sciezka: id, rodzaj: "moje", opis: "", kolejnosc })
    const lista = [z("a", 0), z("b", 1), z("c", 2), z("d", 3)]
    expect(przesun(lista, 2, 0)).toEqual([{ id: "c", kolejnosc: 0 }, { id: "a", kolejnosc: 1 }, { id: "b", kolejnosc: 2 }])
    expect(przesun(lista, 0, 0)).toEqual([])
    // dziura po zdjęciu 1, które jeszcze się wgrywa, zostaje dla niego
    expect(przesun([z("a", 0), z("c", 2), z("d", 3)], 2, 0)).toEqual([{ id: "d", kolejnosc: 0 }, { id: "a", kolejnosc: 2 }, { id: "c", kolejnosc: 3 }])
    // powtórzone numery (stary błąd) rozchodzą się przy pierwszym przesunięciu
    expect(przesun([z("a", 0), z("b", 0), z("c", 1)], 0, 1)).toEqual([{ id: "a", kolejnosc: 1 }, { id: "c", kolejnosc: 2 }])
  })

  it("nowe zdjęcia dostają numery za ostatnim w swojej grupie, także po usunięciu ze środka", () => {
    const z = (id: string, kolejnosc: number, rodzaj: Zdjecie["rodzaj"] = "moje", auto_id = "a"): Zdjecie => ({ id, auto_id, sciezka: id, rodzaj, opis: "", kolejnosc })
    expect(nastepnyNumer([], "a", "moje")).toBe(0)
    expect(nastepnyNumer([z("a", 0), z("c", 9), z("x", 30, "inne"), z("y", 40, "moje", "b")], "a", "moje")).toBe(10)
  })
})

describe("Moje auta: wpisywanie", () => {
  it("daty po polsku, też bez roku i bez kropek", () => {
    expect(zPolskiej("08.11.2026")).toBe("2026-11-08")
    expect(zPolskiej("8.11", 2026)).toBe("2026-11-08")
    expect(zPolskiej("15.3.04", 2026)).toBe("2004-03-15")
    expect(zPolskiej("7.1.26", 2026)).toBe("2026-01-07")
    expect(zPolskiej("12112026")).toBe("2026-11-12")
    expect(zPolskiej("31.02.2026")).toBeNull()
    expect(zPolskiej("jutro")).toBeNull()
  })

  it("kwoty z groszami i kropkami tysięcy", () => {
    expect(kwotaTekst("10250,5")).toBe("10.250,5")
    expect(kwotaTekst("169000")).toBe("169.000")
    expect(kwotaTekst("99.99")).toBe("99,99")
    expect(kwotaLiczba("10.250,50")).toBe(10250.5)
    expect(kwotaLiczba("")).toBeNull()
  })

  const a4 = (z: Partial<DoPorownania> = {}): DoPorownania => ({ marka: "Audi", model: "A4", rok: 2018, przebieg_km: 240000, moc_km: 190, paliwo: "Diesel", skrzynia: "Automatyczna", ...z })
  const model = (marka: string, m: string, ogloszenie?: string) => new URL(linkOtomoto(a4({ marka, model: m, ogloszenie }))!).searchParams.get("search[filter_enum_model]")
  it("link do Otomoto z zasadami porównania", () => {
    const q = Object.fromEntries(new URL(linkOtomoto(a4())!).searchParams)
    expect(q).toEqual({
      "search[filter_enum_make]": "audi", "search[filter_enum_model]": "a4-avant", "search[filter_enum_damaged]": "0", "search[filter_enum_fuel_type]": "diesel", "search[filter_enum_gearbox]": "automatic",
      "search[filter_float_year:from]": "2016", "search[filter_float_year:to]": "2020", "search[filter_float_engine_power:from]": "180", "search[filter_float_engine_power:to]": "200",
      "search[filter_float_mileage:to]": "280000", "search[order]": "filter_float_price:asc",
    })
    expect(linkOtomoto(a4({ model: null }))).toBeNull()
  })
  it("nazwy modeli na Otomoto", () => {
    expect(model("Audi", "A4", "https://www.otomoto.pl/osobowe/oferta/audi-a4-limousine-ID6.html")).toBe("a4-limousine")
    expect(["Klasa C", "C-Klasse", "V-Klasa", "GLC-Klasse"].map((m) => model("Mercedes-Benz", m))).toEqual(["klasa-c", "klasa-c", "klasa-v", "glc"])
    expect([model("BMW", "Seria 3"), model("BMW", "3er"), model("Volkswagen", "Golf VII"), model("Volkswagen", "ID.4"), model("Volvo", "XC60"), model("Cupra", "Leon")]).toEqual(["seria-3", "seria-3", "golf", "id4", "xc-60", "cupra-leon"])
    expect([model("Opel", "Insignia Sports Tourer"), model("Mercedes-Benz", "E-Klasse All-Terrain"), model("Kia", "cee'd"), model("MINI", "MINI"), model("Land Rover", "Evoque Cabriolet")]).toEqual(["insignia", "klasa-e", "ceed", "cooper", "range-rover-evoque"])
  })
  it("auto ze skanu ma te same linki co w Auto1, po poprawce danych własne", () => {
    const r = { make: "Audi", model: "A4", title: "Audi A4", reg: "2018-05", _year: 2018, km: 240000, hp: 190, fuel: "diesel", gear: "duplex", search_url: "https://www.otomoto.pl/osobowe?ze=skanu" } as Wiersz
    expect(linkiRynku(zAuta1(r), r)).toEqual({ otomoto: r.search_url, mobile: linkMobile(r) })
    expect(linkiRynku({ ...zAuta1(r), przebieg_km: 250000 }, r).otomoto).toContain("290000")
    expect(linkiRynku(zAuta1(r)).otomoto).toBe(linkOtomoto(zAuta1(r)))
  })
  it("post auta z placu nie mówi o sprowadzaniu", () => {
    const t = ogloszenie({ ...POLA_OGLOSZENIA, kraj: "PL", auto: "Audi A4", rejestracja: "05.2018", przebieg: "240000", cena: "50000", waluta: "pln" }, "sprzedaz")
    expect(t).toContain("Na sprzedaż: Audi A4 (2018)")
    expect(t).toContain("Cena za auto: 50 000 zł")
    expect(t).not.toMatch(/sprowadz|import/i)
  })
  it("link do mobile.de z tymi samymi zasadami", () => {
    const q = new URL(linkMobileMoje(a4())!).searchParams
    expect([q.get("fr"), q.get("ml"), q.get("ft"), q.get("tr"), q.get("dam"), q.get("sb")]).toEqual(["2016:2020", ":280000", "DIESEL", "AUTOMATIC_GEAR", "false", "p"])
    for (const [ma, mo] of [["Mercedes-Benz", "Klasa C"], ["BMW", "Seria 3"], ["Škoda", "Octavia"], ["Volkswagen", "Golf"], ["Land Rover", "Range Rover Evoque"]]) expect(linkMobileMoje(a4({ marka: ma, model: mo }))).not.toBeNull()
    expect(linkMobileMoje(a4({ przebieg_km: null }))).toBeNull()
    const bez = Object.entries(MARKI).flatMap(([ma, l]) => l.filter((mo) => !linkMobileMoje(a4({ marka: ma, model: mo }))).map((mo) => `${ma} ${mo}`))
    expect(bez.length).toBeLessThanOrEqual(44) // modele spoza tabeli mobile.de: bez przycisku
  })
})

describe("VIN bez płatnych serwisów", () => {
  it("marka, model i rocznik grupy VW", () => {
    expect(rozpoznajVin("WVWZZZAUZJW000001", 2026)).toEqual({ marka: "Volkswagen", model: "Golf", kandydaci: [], rok: 2018 })
    expect(rozpoznajVin("wauzzz8v5ka000001", 2026)).toEqual({ marka: "Audi", model: "A3", kandydaci: [], rok: 2019 })
  })
  it("Mercedes: klasa bez rocznika", () => {
    expect(rozpoznajVin("WDD2050041R123456")).toEqual({ marka: "Mercedes-Benz", model: "Klasa C", kandydaci: [], rok: null })
  })
  it("ten sam kod dla dwóch modeli: wybór zamiast zgadywania", () => {
    expect(rozpoznajVin("TMBGJ7NW8L0000001", 2026)).toEqual({ marka: "Škoda", model: null, kandydaci: ["Scala", "Kamiq"], rok: 2020 })
  })
  it("inne marki: sama marka; nieznany albo za krótki VIN", () => {
    expect(rozpoznajVin("TSMLYD21S00000001")?.marka).toBe("Suzuki")
    expect(rozpoznajVin("SAJAA05P7JPA00001")?.model).toBeNull()
    expect(rozpoznajVin("XXX0000000000000A")?.marka).toBeNull()
    expect(rozpoznajVin("WVW123")).toBeNull()
  })
})

describe("Sprawdzenie auta po VIN", () => {
  it("Dania: przeglądy, Tjekbil, Nummerplade i carVertical; inne auta: carVertical", () => {
    expect(linkiSprawdzenia("wvwzzzauzjw000001", true).map((l) => l.nazwa)).toEqual(["Przeglądy DK", "Tjekbil", "Nummerplade", "carVertical"])
    expect(linkiSprawdzenia("WVWZZZAUZJW000001", false)).toEqual([{ nazwa: "carVertical", url: "https://www.carvertical.com/pl/precheck?vin=WVWZZZAUZJW000001" }])
    expect(linkiSprawdzenia("WVW123", true)).toEqual([])
    expect(linkiSprawdzenia(null, true)).toEqual([])
  })
})
