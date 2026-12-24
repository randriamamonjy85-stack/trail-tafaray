-- Live : visibilité du module "Live" dans l'admin et sur le site public.
-- Ajoute la colonne live_visible à la table site_settings.
alter table site_settings add column if not exists live_visible boolean default true;

comment on column site_settings.live_visible is
  'Si faux, le lien "Live" est masqué dans le menu et /live affiche un message d\'indisponibilité.';