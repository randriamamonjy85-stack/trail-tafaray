-- Les insertions directes ne traversent pas l'API : appliquer les mêmes limites
-- sans modifier les messages déjà enregistrés.
drop policy if exists contact_messages_insert_public on public.contact_messages;
create policy contact_messages_insert_public on public.contact_messages
  for insert to anon, authenticated
  with check (
    lu = false
    and char_length(nom) <= 80 and nom ~ '[^[:space:]]'
    and nom !~ '<[^>]*>' and nom !~ '[[:cntrl:]]'
    and char_length(message) <= 1500 and message ~ '[^[:space:]]'
    and message !~ '<[^>]*>' and message !~ '[[:cntrl:]]'
    and char_length(email) <= 254
    and email ~ '^[^[:space:]@<>]+@[^[:space:]@<>]+\.[^[:space:]@<>]+$'
  );
