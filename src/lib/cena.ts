// Podpowiedź do ceny: po 14 dniach bez zmiany i tylko wtedy, gdy auto nie jest w pierwszej piątce najtańszych.
export type DaneCeny = {
  cena: number; koszt: number | null; dni: number // dni od wystawienia albo ostatniej zmiany ceny
  miejsce: number; razem: number; najtansze: number; piate: number; srednia5: number; sprawdzone: string
  historia: { od: string; cena: number }[]
}
export const DNI_DO_PODPOWIEDZI = 14
const zl = (n: number) => `${n.toLocaleString("de-DE")}\u00a0zł` // twarda spacja: kwota nie łamie się w pół

export function podpowiedzCeny(c: DaneCeny): { tytul: string; opis: string } {
  const bezZmian = `Cena bez zmian od ${c.dni} dni.`
  if (c.miejsce === 1) return { tytul: "Nie obniżaj", opis: `${bezZmian} Masz najtańsze z ${c.razem} podobnych aut.` }
  if (c.miejsce <= 5) return { tytul: "Nie obniżaj", opis: `${bezZmian} Jesteś ${c.miejsce}. od najtańszego z ${c.razem} podobnych aut.` }
  if (c.dni < DNI_DO_PODPOWIEDZI) return { tytul: "Jeszcze poczekaj", opis: `${bezZmian} Podpowiedź pojawi się po ${DNI_DO_PODPOWIEDZI} dniach.` }
  const cel = Math.floor((c.piate - 1) / 100) * 100
  const zysk = c.koszt === null ? null : Math.round(cel - c.koszt)
  return {
    tytul: "Rozważ obniżkę",
    opis: `${bezZmian} Za ${zl(cel)} (${zl(cel - c.cena)}) byłbyś w pierwszej piątce najtańszych.${zysk === null ? "" : zysk >= 0 ? ` Zostałoby Ci ${zl(zysk)} zysku.` : ` Straciłbyś ${zl(-zysk)}.`}`,
  }
}
