do $$
begin
  if not exists (select 1 from storage.buckets where id = 'certificats') then
    raise exception 'Le bucket certificats est introuvable.';
  end if;
end;
$$;

update storage.buckets set public = false where id = 'certificats';

drop policy if exists certificats_no_direct_select on storage.objects;
create policy certificats_no_direct_select on storage.objects
  as restrictive for select to anon, authenticated
  using (bucket_id <> 'certificats');
