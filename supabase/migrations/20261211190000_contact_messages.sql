-- Les opérations de lecture et de gestion passent par l'API après vérification
-- de la session et de la liste ADMIN_EMAILS ; aucune policy de lecture publique.
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nom text not null check (char_length(nom) <= 120 and nom ~ '[^[:space:]]' and nom !~ '[[:cntrl:]]'),
  email text not null check (char_length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  message text not null check (char_length(message) <= 5000 and message ~ '[^[:space:]]'),
  lu boolean not null default false
);

create index if not exists contact_messages_created_at_idx
  on public.contact_messages (created_at desc, id desc);
create index if not exists contact_messages_unread_idx
  on public.contact_messages (lu) where lu = false;

alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from public, anon, authenticated;
grant insert (nom, email, message) on public.contact_messages to anon, authenticated;
grant all on public.contact_messages to service_role;
drop policy if exists contact_messages_insert_public on public.contact_messages;
create policy contact_messages_insert_public on public.contact_messages
  for insert to anon, authenticated with check (lu = false);

-- Les insertions directes PostgREST ne passent pas par la limitation de l'API.
create table if not exists public.contact_message_rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null,
  primary key (bucket, window_start)
);
alter table public.contact_message_rate_limits enable row level security;
revoke all on public.contact_message_rate_limits from public, anon, authenticated;

create or replace function public.limit_direct_contact_inserts()
returns trigger language plpgsql security definer set search_path = pg_catalog, public
as $$
declare
  headers jsonb;
  ip text;
  bucket_name text;
  window_begin timestamptz := to_timestamp(floor(extract(epoch from now()) / 3600) * 3600);
  attempts integer;
begin
  -- Le serveur utilise service_role et applique séparément le limiteur existant.
  if current_setting('role', true) not in ('anon', 'authenticated')
     and session_user not in ('anon', 'authenticated') then
    return new;
  end if;
  headers := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  ip := left(coalesce(nullif(headers->>'cf-connecting-ip', ''),
                      nullif(headers->>'x-real-ip', ''),
                      nullif(split_part(headers->>'x-forwarded-for', ',', 1), ''),
                      'unknown'), 80);
  foreach bucket_name in array array['ip:' || md5(ip), 'global'] loop
    insert into public.contact_message_rate_limits as limits (bucket, window_start, hits)
    values (bucket_name, window_begin, 1)
    on conflict (bucket, window_start) do update set hits = limits.hits + 1
    returning hits into attempts;
    if attempts > (case when bucket_name = 'global' then 300 else 5 end) then
      raise exception 'Trop de messages. Réessayez plus tard.' using errcode = 'P0001';
    end if;
  end loop;
  if random() < 0.02 then
    delete from public.contact_message_rate_limits where contact_message_rate_limits.window_start < now() - interval '2 days';
  end if;
  return new;
end;
$$;
revoke all on function public.limit_direct_contact_inserts() from public, anon, authenticated;
drop trigger if exists limit_direct_contact_inserts on public.contact_messages;
create trigger limit_direct_contact_inserts before insert on public.contact_messages
  for each row execute function public.limit_direct_contact_inserts();

-- Corrige également les contenus éditables déjà enregistrés dans Supabase.
do $$
declare col record;
begin
  for col in
    select column_name from information_schema.columns
    where table_schema = 'public' and table_name = 'site_settings'
      and data_type in ('text', 'character varying')
  loop
    execute format(
      'update public.site_settings set %1$I = regexp_replace(%1$I, %2$L, %3$L, %4$L) where %1$I ~* %2$L',
      col.column_name, 'contact@trailtafaray[.]mg', 'trailtafaray@gmail.com', 'gi'
    );
  end loop;
end;
$$;
