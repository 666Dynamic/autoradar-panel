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

// bezZmian: dni od ostatniej zmiany ceny; koszt: zakup z kosztami w złotych. Tytuł mówi, co zrobić, opis jednym zdaniem dlaczego.
export function podpowiedzCeny(o: WynikOtomoto, bezZmian: number, koszt: number | null): { tytul: string; opis: string } {
  const cel = cenaNaPiatke(o)
  if (cel === null) return { tytul: "Nie obniżaj", opis: o.razem <= 1 ? "Nie ma teraz drugiego podobnego auta." : o.miejsce === 1 ? "Masz najtańsze z podobnych aut." : "Jesteś w pierwszej piątce najtańszych." }
  const strata = koszt === null ? 0 : Math.round(koszt - cel)
  return {
    tytul: bezZmian < DNI_DO_PODPOWIEDZI ? "Jeszcze poczekaj" : `Obniż do ${zl(cel)}`,
    opis: (bezZmian < DNI_DO_PODPOWIEDZI ? `${bezZmian < 1 ? "Cena jest od dzisiaj." : `Cena jest dopiero od ${dni(bezZmian)}.`} Za ${zl(cel)} byłbyś w pierwszej piątce najtańszych.`
      : `Cena stoi od ${dni(bezZmian)}, a ${zl(o.cena - cel)} mniej da Ci miejsce w pierwszej piątce najtańszych.`) + (strata > 0 ? ` Straciłbyś ${zl(strata)}.` : ""),
  }
}
