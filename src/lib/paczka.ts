import type JSZip from "jszip"

import { dodatki, hpLabel, kmLabel, litersLabel, offersLabel, regLabel, specyfikacjaAuta, wyposazenie, type Wiersz } from "@/lib/auta"
import { doOgloszenia, type AutoDania } from "@/lib/dania"
import { wczytajSzczegoly, type Szczegoly } from "@/lib/dane"
import { ogloszenie, ogloszenieZAuto1 } from "@/lib/ogloszenia"
import { pobierzZdjecieOtomoto } from "@/lib/otomoto"
import { odczytajOferty } from "@/lib/pamiec"

// Serwer zdjęć Auto1 nie pozwala stronie czytać plików, więc idą przez pośrednika worker.mjs.
const POSREDNIK = "https://wycena-aut.autoradar.workers.dev/?zdjecie="
const NARAZ = 4

// Dania: zdjęcie ze strony dostawcy opublikowane przy dania.json; Auto1: szczegoly.json.
export const zdjeciaAuta = (r: Wiersz, s?: Szczegoly) => (r.dania?.zdjecia.length ? r.dania.zdjecia : s?.images.length ? s.images : r.image ? [r.image] : [])
const nazwa = (tekst: string) => tekst.normalize("NFD").replace(/ł/g, "l").replace(/Ł/g, "L").replace(/[^A-Za-z0-9 .-]/g, "").trim().slice(0, 60) || "auto"

function trescOferty(r: Wiersz, s?: Szczegoly) {
  const sprzet = wyposazenie(s)
  return [r.title, r.id, "", ...specyfikacjaAuta(r).filter(([, v]) => v !== "—").map(([k, v]) => `${k}: ${v}`),
    ...dodatki(s).map(([k, v]) => `${k}: ${v}`),
    ...(sprzet.length ? ["", "Wyposażenie:", ...sprzet.map((x) => `- ${x}`)] : [])].join("\n")
}

async function lista(auta: Wiersz[], szczegoly: Record<string, Szczegoly>) {
  const { default: zapisz } = await import("write-excel-file/browser")
  const dania = auta.every((r) => r.dania)
  const naglowki = ["Numer", "Auto", "Rocznik", "Pojemność", "Przebieg", "Moc", "Paliwo", "Skrzynia", dania ? "Auto Midt (EUR)" : "Auto1 (EUR)", "Otomoto (EUR)", "Różnica (EUR)", "Ofert",
    dania ? "Typ ceny" : "Typ aukcji", dania ? "VIN" : "Link Otomoto", dania ? "Link Otomoto" : "Link Auto1", dania ? "Folder zdjęć (Dropbox)" : "Raport Auto1"]
  const komorka = (value: string | number | null | undefined) => (typeof value === "number" ? { value: Math.round(value), type: Number } : { value: value ?? "" })
  const wiersze = [
    naglowki.map((value) => ({ value, fontWeight: "bold" as const })),
    ...auta.map((r) => [r.id, r.title, regLabel(r), litersLabel(r), kmLabel(r), hpLabel(r), r._fuel, r._gear,
      r.a_eur, r.o_eur, r.d_eur, offersLabel(r), ...(r.dania ? [r.dania.typCeny, r.dania.vin, r.search_url, r.dania.folder] : [r._label, r.search_url, r.auto1_url, szczegoly[r.id]?.report])].map(komorka)),
  ]
  return zapisz(wiersze as never).toBlob()
}

// Zdjęcia z Danii leżą na naszej stronie (github.io, otwarte dla przeglądarki); pośrednik przepuszcza tylko Auto1.
export async function pobierzZdjecie(url: string): Promise<Blob> {
  if (/^https:\/\/[a-z0-9.-]+\.olxcdn\.com\//.test(url)) return pobierzZdjecieOtomoto(url)
  const odpowiedz = await fetch(url.startsWith(location.origin) || /\.github\.io\/|\.supabase\.co\//.test(url) ? url : POSREDNIK + encodeURIComponent(url))
  if (!odpowiedz.ok) throw new Error(String(odpowiedz.status))
  return odpowiedz.blob()
}

async function pobierzZdjecia(zadania: { url: string; folder: JSZip; plik: string }[], postep: (gotowe: number) => void) {
  let nastepne = 0
  let gotowe = 0
  let bledy = 0
  const robotnik = async () => {
    while (nastepne < zadania.length) {
      const z = zadania[nastepne++]
      try {
        z.folder.file(z.plik, await pobierzZdjecie(z.url))
      } catch {
        bledy++
      }
      postep(++gotowe)
    }
  }
  await Promise.all(Array.from({ length: NARAZ }, robotnik))
  return bledy
}

// Folder marki, w nim folder auta: zdjęcia, oferta i teksty do wklejenia. Ceny zakupu i linki są tylko w lista.xlsx.
export async function pobierzPaczke(auta: Wiersz[], postep: (gotowe: number, razem: number) => void) {
  const { default: Zip } = await import("jszip")
  const zip = new Zip()
  const szczegoly = auta.some((r) => !r.dania) ? await wczytajSzczegoly() : {} // Dania nie ma szczegoly.json (10 MB)
  const oferty = odczytajOferty()
  const zadania: { url: string; folder: JSZip; plik: string }[] = []
  for (const r of auta) {
    const s = szczegoly[r.id]
    const o = oferty[r.id]
    const folder = zip.folder(nazwa(r.make ?? "Inne"))!.folder(`${nazwa(r.title)} ${r.id}`)!
    folder.file("oferta.txt", trescOferty(r, s))
    const post = r.dania ? doOgloszenia(r as AutoDania) : ogloszenieZAuto1(r, s) // posty jak w oknie auta
    folder.file("whatsapp.txt", o?.whatsapp ?? ogloszenie(post, "whatsapp"))
    folder.file("facebook.txt", o?.facebook ?? ogloszenie(post, "zamowienie"))
    const wybrane = o?.zdjecia?.length ? o.zdjecia : zdjeciaAuta(r, s) // nic nie wybrane: wszystkie
    wybrane.forEach((url, i) => zadania.push({ url, folder, plik: `${String(i + 1).padStart(2, "0")}.jpg` }))
  }
  zip.file("lista.xlsx", await lista(auta, szczegoly))
  postep(0, zadania.length)
  const bledy = await pobierzZdjecia(zadania, (gotowe) => postep(gotowe, zadania.length))
  const plik = await zip.generateAsync({ type: "blob" })
  const link = document.createElement("a")
  link.href = URL.createObjectURL(plik)
  link.download = auta.length === 1 ? `${nazwa(auta[0].title)}.zip` : "autoradar-oferty.zip"
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
  return { zdjecia: zadania.length, bledy }
}
