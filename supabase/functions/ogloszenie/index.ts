// „Pobierz dane” w Moich autach: jedno pobranie strony ogłoszenia Otomoto na kliknięcie właściciela, bez ponawiania.
// Odmowa Otomoto (401/403/429) wraca do panelu jako „odmowa”; niczego nie obchodzimy. Niezależne od nocnego skanu.
import { czystyLink, odczytaj } from "./odczyt.ts"

const NAGLOWKI = { "Access-Control-Allow-Origin": "https://666dynamic.github.io", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST", Vary: "Origin" }
const odp = (tresc: unknown, status = 200) => new Response(JSON.stringify(tresc), { status, headers: { ...NAGLOWKI, "Content-Type": "application/json" } })

// Tylko zalogowany właściciel panelu albo klucz serwera (ten jako jedyny czyta listę kont). Klucz publiczny panelu nie wystarcza.
async function wolno(req: Request) {
  const token = req.headers.get("Authorization")?.replace(/^Bearer /, "")
  if (!token) return false
  const auth = (sciezka: string, apikey: string) => fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/${sciezka}`, { headers: { Authorization: `Bearer ${token}`, apikey } })
  const konto = await auth("user", Deno.env.get("SUPABASE_ANON_KEY")!)
  if (konto.ok) return (await konto.json()).role === "authenticated"
  await konto.body?.cancel()
  const serwer = await auth("admin/users?per_page=1", token)
  await serwer.body?.cancel()
  return serwer.ok
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: NAGLOWKI })
  if (req.method !== "POST") return odp({ blad: "metoda" }, 405)
  if (!(await wolno(req))) return odp({ blad: "logowanie" }, 401)
  const link = czystyLink((await req.json().catch(() => null))?.link)
  if (!link) return odp({ blad: "link" })
  try {
    const r = await fetch(link, { headers: { "User-Agent": "AutoRadar/0.1", Accept: "text/html" }, redirect: "manual", signal: AbortSignal.timeout(20000) })
    if ([401, 403, 429].includes(r.status)) { await r.body?.cancel(); return odp({ blad: "odmowa", status: r.status }) }
    if (r.status !== 200) { await r.body?.cancel(); return odp({ blad: "brak", status: r.status }) }
    const o = odczytaj(await r.text(), link)
    return odp(o ?? { blad: "odczyt" })
  } catch {
    return odp({ blad: "siec" })
  }
})
