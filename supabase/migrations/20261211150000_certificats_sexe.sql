alter table public.certificats_finishers
  add column if not exists sexe text;

alter table public.certificats_finishers
  drop constraint if exists certificats_finishers_sexe_check;

alter table public.certificats_finishers
  add constraint certificats_finishers_sexe_check
  check (sexe is null or sexe in ('H', 'F'));
