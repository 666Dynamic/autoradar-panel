import { expect, it } from "vitest"

import { podpowiedzCeny, type DaneCeny } from "@/lib/cena"

const c = (z: Partial<DaneCeny> = {}): DaneCeny => ({ cena: 41900, koszt: 32630, dni: 16, miejsce: 23, razem: 137, najtansze: 33900, piate: 37900, srednia5: 36200, sprawdzone: "2026-12-29", historia: [], ...z })
const opis = (x: DaneCeny) => podpowiedzCeny(x).opis.replaceAll("\u00a0", " ")
it("podpowiedź ceny", () => {
  expect(podpowiedzCeny(c()).tytul).toBe("Rozważ obniżkę")
  expect(opis(c())).toBe("Cena bez zmian od 16 dni. Za 37.800 zł (-4.100 zł) byłbyś w pierwszej piątce najtańszych. Zostałoby Ci 5.170 zł zysku.")
  expect(opis(c({ koszt: 40000 }))).toContain("Straciłbyś 2.200 zł.")
  expect(podpowiedzCeny(c({ dni: 13 })).tytul).toBe("Jeszcze poczekaj")
  expect([1, 5].map((miejsce) => podpowiedzCeny(c({ miejsce })).tytul)).toEqual(["Nie obniżaj", "Nie obniżaj"])
})
