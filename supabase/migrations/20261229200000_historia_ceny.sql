-- Zakładka „Cena”: historia ceny wystawienia (zapisuje się sama przy zmianie ceny) i ostatni wynik z Otomoto (wpisuje serwer).
create table public.ceny (
  id uuid primary key default gen_random_uuid(),
  auto_id uuid not null references public.moje_auta(id) on delete cascade,
  od date not null,
  kwota numeric(12,2) not null check (kwota > 0),
  waluta text not null check (waluta in ('EUR','PLN')),
  unique (auto_id, od)
);
alter table public.ceny enable row level security;
create policy "zalogowani" on public.ceny for all to authenticated using (true) with check (true);

-- {cena, miejsce, razem, najtansze, piate, srednia5, widoczne, sprawdzone}
alter table public.moje_auta add column otomoto jsonb;

create function public.zapisz_cene() returns trigger language plpgsql set search_path = '' as $$
declare
  dzis date := (now() at time zone 'Europe/Warsaw')::date;
  pierwsza date;
  druga date;
begin
  select min(od) into pierwsza from public.ceny where auto_id = new.id;
  if new.wystawienie_kwota > 0 and (tg_op = 'INSERT' or pierwsza is null
      or (new.wystawienie_kwota, new.sprzedaz_waluta) is distinct from (old.wystawienie_kwota, old.sprzedaz_waluta)) then
    -- pierwsza cena obowiązuje od daty wystawienia, każda następna od dziś; dwie zmiany jednego dnia to jeden wpis
    insert into public.ceny (auto_id, od, kwota, waluta)
    values (new.id, case when pierwsza is null then least(coalesce(new.wystawienie_data, dzis), dzis) else dzis end, new.wystawienie_kwota, new.sprzedaz_waluta)
    on conflict (auto_id, od) do update set kwota = excluded.kwota, waluta = excluded.waluta;
  end if;
  -- poprawiona data wystawienia przesuwa pierwszy wpis, o ile nie wyprzedzi drugiego
  if tg_op = 'UPDATE' and pierwsza is not null and new.wystawienie_data is not null and new.wystawienie_data is distinct from old.wystawienie_data then
    select min(od) into druga from public.ceny where auto_id = new.id and od > pierwsza;
    if new.wystawienie_data <= dzis and (druga is null or new.wystawienie_data < druga) then
      update public.ceny set od = new.wystawienie_data where auto_id = new.id and od = pierwsza;
    end if;
  end if;
  return null;
end $$;
create trigger moje_auta_cena after insert or update of wystawienie_kwota, sprzedaz_waluta, wystawienie_data on public.moje_auta
  for each row execute function public.zapisz_cene();

-- Auta, które już mają cenę: pierwszy wpis od daty wystawienia.
insert into public.ceny (auto_id, od, kwota, waluta)
select id, least(coalesce(wystawienie_data, utworzono::date), current_date), wystawienie_kwota, sprzedaz_waluta from public.moje_auta where wystawienie_kwota > 0;
