// Wspólne części karty auta: Auto1, Dania i Moje auta mają ten sam układ i te same elementy.
import * as React from "react"
import { CheckIcon, CopyIcon, DownloadIcon, ExternalLinkIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, type CarouselApi } from "@/components/ui/carousel"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { odczytajOferty, zapiszOferte } from "@/lib/pamiec"
import type { Link } from "@/lib/sprawdz"
import { cn } from "@/lib/utils"

// Rząd równych przycisków na górze karty.
export function PrzyciskLinku({ nazwa, url, onClick }: { nazwa: string; url: string; onClick?: () => void }) {
  return <Button asChild variant="outline" size="sm" className="flex-1"><a href={url} target="_blank" rel="noopener" onClick={onClick}>{nazwa}<ExternalLinkIcon /></a></Button>
}

// Sprawdzenie auta: tylko linki, panel niczego z tych stron nie pobiera.
export function SprawdzAuto({ linki, className }: { linki: Link[]; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-x-1 gap-y-0.5 text-sm text-muted-foreground", className)}>
      <span className="mr-1">Sprawdź auto:</span>
      {linki.map((l) => (
        <Button key={l.nazwa} asChild variant="link" size="sm" className="h-7 px-1.5"><a href={l.url} target="_blank" rel="noopener">{l.nazwa}<ExternalLinkIcon /></a></Button>
      ))}
    </div>
  )
}

// Duże zdjęcie i pasek miniatur. Auto1 dokłada na zdjęcie pole wyboru do paczki.
export function Galeria({ nazwa, zdjecia, naZdjeciu, zaznaczone }: { nazwa: string; zdjecia: string[]; naZdjeciu?: (url: string, i: number) => React.ReactNode; zaznaczone?: string[] }) {
  const [api, ustawApi] = React.useState<CarouselApi>()
  const [biezace, ustawBiezace] = React.useState(0)
  const miniatury = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    if (!api) return
    const pokaz = () => {
      ustawBiezace(api.selectedScrollSnap())
      miniatury.current?.children[api.selectedScrollSnap()]?.scrollIntoView({ block: "nearest", inline: "nearest" })
    }
    api.on("select", pokaz)
    return () => { api.off("select", pokaz) }
  }, [api])
  return (
    <>
      <Carousel className="mx-10" opts={{ loop: true }} setApi={ustawApi}>
        <CarouselContent>
          {zdjecia.map((url, i) => (
            <CarouselItem key={url} className="relative">
              <img src={url} alt={`${nazwa}, zdjęcie ${i + 1}`} loading="lazy" className="mx-auto max-h-[38svh] rounded-lg object-contain" />
              {naZdjeciu?.(url, i)}
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious type="button" />
        <CarouselNext type="button" />
      </Carousel>
      {zdjecia.length > 1 && (
        <div ref={miniatury} className="flex gap-1.5 overflow-x-auto p-0.5 pb-1">
          {zdjecia.map((url, i) => (
            <button key={url} type="button" aria-label={`Pokaż zdjęcie ${i + 1}`} onClick={() => api?.scrollTo(i)}
              className={cn("relative shrink-0 overflow-hidden rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50", i === biezace ? "ring-2 ring-primary" : "opacity-60 hover:opacity-100")}>
              <img src={url} alt="" loading="lazy" className="h-12 w-16 object-cover" />
              {zaznaczone?.includes(url) && <CheckIcon className="absolute top-0.5 left-0.5 size-3.5 rounded-sm bg-primary p-0.5 text-primary-foreground" />}
            </button>
          ))}
        </div>
      )}
    </>
  )
}

function Tekst({ id, rodzaj, domyslny }: { id: string; rodzaj: "whatsapp" | "facebook"; domyslny: string }) {
  const [tresc, ustaw] = React.useState(() => odczytajOferty()[id]?.[rodzaj] ?? domyslny)
  const [skopiowano, ustawSkopiowano] = React.useState(false)
  const kopiuj = () => navigator.clipboard.writeText(tresc).then(() => {
    ustawSkopiowano(true)
    setTimeout(() => ustawSkopiowano(false), 1500)
  }, () => toast.error("Nie udało się skopiować."))
  return (
    <div className="relative">
      <Textarea className="max-h-40 pr-10" value={tresc} onChange={(e) => { ustaw(e.target.value); zapiszOferte(id, { [rodzaj]: e.target.value }) }} />
      <Button variant="ghost" size="icon-sm" className="absolute top-1.5 right-1.5" aria-label="Kopiuj tekst" onClick={kopiuj}>
        {skopiowano ? <CheckIcon /> : <CopyIcon />}
      </Button>
    </div>
  )
}

// Post do ręcznej publikacji (wzory właściciela). Tekst można poprawić; zostaje w tej przeglądarce.
export function Post({ id, nazwaFacebook = "Możliwość sprowadzenia", facebook, whatsapp, zip, dopisek }: { id: string; nazwaFacebook?: string; facebook: string; whatsapp: string; zip?: string | null; dopisek?: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border p-3">
      <h3 className="text-sm font-medium">Post</h3>
      <Tabs defaultValue="facebook">
        <TabsList>
          <TabsTrigger value="facebook">{nazwaFacebook}</TabsTrigger>
          <TabsTrigger value="whatsapp">WhatsApp</TabsTrigger>
        </TabsList>
        <TabsContent value="facebook"><Tekst id={id} rodzaj="facebook" domyslny={facebook} /></TabsContent>
        <TabsContent value="whatsapp"><Tekst id={id} rodzaj="whatsapp" domyslny={whatsapp} /></TabsContent>
      </Tabs>
      {/* Zip z Dropboxa (dl=1) pobiera przeglądarka, serwer niczego z Dropboxa nie pobiera. */}
      {zip && <Button asChild size="sm"><a href={zip} target="_blank" rel="noopener"><DownloadIcon />Pobierz wszystkie zdjęcia (ZIP)</a></Button>}
      {dopisek && <p className="text-xs text-muted-foreground">{dopisek}</p>}
    </div>
  )
}
