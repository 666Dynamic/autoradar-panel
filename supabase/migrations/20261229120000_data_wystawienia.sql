-- Data wystawienia ogłoszenia (obok daty zakupu, przyjazdu i sprzedaży).
alter table public.moje_auta add column wystawienie_data date;
-- Od 29.12.2026 sprzedaz_waluta znowu działa: cena wystawienia i sprzedaży mają własną walutę,
-- a zakup, transport i szkody są w zakup_waluta.
