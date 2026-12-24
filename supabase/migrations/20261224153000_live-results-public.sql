-- Live : lecture publique du fichier live/results.json depuis le bucket certificats.
-- Le bucket certificats est utilisé par l'API POST /api/live-push pour les résultats en direct.
-- Le présent policy autorise la lecture publique de live/results.json uniquement.
-- Les autres objets du bucket restent restreints (cf. migration 20261211160000).

drop policy if exists certificats_no_direct_select on storage.objects;

create policy certificats_live_results_public_select on storage.objects
  for select
  to anon
  using (bucket_id = 'certificats' and name = 'live/results.json');