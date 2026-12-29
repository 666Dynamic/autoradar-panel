// Zakładka „Cena”: wynik z Otomoto (wpisuje serwer raz dziennie) i podpowiedź, czy obniżyć.
export type WynikOtomoto = {
  cena: number; miejsce: number; razem: number; najtansze: number | null; piate: number | null; srednia5: number | null
  widoczne: boolean | null; sprawdzone: string // dzień, RRRR-MM-DD
}
export type WpisCeny = { od: string; kwota: number; waluta: "EUR" | "PLN" }
export const DNI_DO_PODPOWIEDZI = 14
const zl = (n: number) => `${n.toLocaleString("de-DE")}\u00a0zł` // twarda spacja: kwota nie łamie się w pół
const dni = (n: number) => (n === 1 ? "1 dnia" : `${n} dni`)

// Okrągła cena, przy której auto wchodzi do pierwszej piątki najtańszych; null, gdy już w niej jest.
export const cenaNaPiatke = (o: WynikOtomoto) => (o.miejsce <= 5 || o.piate === null ? null : Math.floor((o.piate - 1) / 100) * 100)

// bezZmian: dni od ostatniej zmiany ceny; koszt: zakup z kosztami w złotych.
export function podpowiedzCeny(o: WynikOtomoto, bezZmian: number, koszt: number | null): { tytul: string; opis: string } {
  const poczatek = bezZmian < 1 ? "Cena jest od dzisiaj." : `Cena bez zmian od ${dni(bezZmian)}.`
  const cel = cenaNaPiatke(o)
  if (cel === null) return { tytul: "Nie obniżaj", opis: `${poczatek} ${o.razem <= 1 ? "Nie ma teraz drugiego podobnego auta." : o.miejsce === 1 ? `Masz najtańsze z ${o.razem} podobnych aut.` : `Jesteś w pierwszej piątce najtańszych z ${o.razem} podobnych aut.`}` }
  const zysk = koszt === null ? null : Math.round(cel - koszt)
  return {
    tytul: bezZmian < DNI_DO_PODPOWIEDZI ? "Jeszcze poczekaj" : "Rozważ obniżkę",
    opis: `${poczatek} Za ${zl(cel)}, czyli ${zl(o.cena - cel)} mniej, byłbyś w pierwszej piątce najtańszych.${zysk === null ? "" : zysk >= 0 ? ` Zostałoby Ci ${zl(zysk)} zysku.` : ` Straciłbyś ${zl(-zysk)}.`}`,
  }
}
