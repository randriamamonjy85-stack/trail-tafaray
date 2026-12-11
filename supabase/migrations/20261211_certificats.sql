create table if not exists public.certificats_finishers (
  id uuid primary key default gen_random_uuid(),
  dossard text not null,
  nom text not null,
  prenom text not null,
  course text not null,
  categorie text not null default '',
  temps text not null default '',
  rang_scratch integer,
  rang_sexe integer,
  rang_cat integer,
  nom_normalise text not null,
  prenom_normalise text not null,
  fichier_pdf text not null,
  updated_at timestamptz not null default now(),
  unique (course, dossard)
);

create index if not exists certificats_finishers_dossard_idx
  on public.certificats_finishers (dossard);
create index if not exists certificats_finishers_nom_idx
  on public.certificats_finishers (nom_normalise, prenom_normalise);

alter table public.certificats_finishers enable row level security;

insert into storage.buckets (id, name, public)
values ('certificats', 'certificats', true)
on conflict (id) do update set public = true;
