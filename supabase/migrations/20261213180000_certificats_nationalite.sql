alter table public.certificats_finishers
  add column if not exists nationalite text not null default 'MDG';
