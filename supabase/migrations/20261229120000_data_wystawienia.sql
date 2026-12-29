-- Data wystawienia ogłoszenia (obok daty zakupu, przyjazdu i sprzedaży).
alter table public.moje_auta add column wystawienie_data date;
-- Każda kwota ma własną walutę: zakup (zakup_waluta), transport (transport_waluta), szkody (pole "waluta" w każdej szkodzie),
-- wystawienie i sprzedaż (sprzedaz_waluta). Pusta waluta transportu albo szkody = waluta zakupu (zapisy sprzed 29.12.2026).
alter table public.moje_auta add column transport_waluta text check (transport_waluta in ('EUR','PLN'));
