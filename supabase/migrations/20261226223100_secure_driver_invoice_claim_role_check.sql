create or replace function public.driver_find_unassigned_delivery(p_invoice_number text)
returns table (
  delivery_id uuid, delivery_number text, invoice_number text, customer_name text,
  customer_phone text, delivery_address text, area text, city text,
  latitude double precision, longitude double precision, status text
)
language plpgsql security definer set search_path = '' stable
as $$
declare v_driver_id uuid;
begin
  if auth.uid() is null or coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') <> 'driver' then
    raise exception 'Driver authentication required';
  end if;
  select d.id into v_driver_id from public.drivers d
  where d.user_id = auth.uid() and d.is_active = true;
  if v_driver_id is null then raise exception 'Active driver profile not found'; end if;
  return query
  select dl.id, dl.delivery_number, dl.invoice_number, dl.customer_name,
         dl.customer_phone, dl.delivery_address, dl.area, dl.city,
         dl.latitude, dl.longitude, dl.status
  from public.deliveries dl
  where lower(btrim(dl.invoice_number)) = lower(btrim(p_invoice_number))
    and dl.assigned_driver_id is null and dl.status = 'pending'
  order by dl.created_at desc limit 3;
end;
$$;

create or replace function public.driver_claim_unassigned_delivery(p_delivery_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_driver_id uuid; v_current_status text;
begin
  if auth.uid() is null or coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') <> 'driver' then
    raise exception 'Driver authentication required';
  end if;
  select d.id into v_driver_id from public.drivers d
  where d.user_id = auth.uid() and d.is_active = true for update;
  if v_driver_id is null then raise exception 'Active driver profile not found'; end if;
  select dl.status into v_current_status from public.deliveries dl
  where dl.id = p_delivery_id and dl.assigned_driver_id is null and dl.status = 'pending'
  for update;
  if v_current_status is null then raise exception 'This invoice has already been taken or is no longer available'; end if;
  update public.deliveries set assigned_driver_id = v_driver_id, status = 'assigned', updated_at = now()
  where id = p_delivery_id and assigned_driver_id is null and status = 'pending';
  if not found then raise exception 'This invoice has already been taken. Please scan again.'; end if;
  insert into public.delivery_events (delivery_id,event_type,old_status,new_status,notes,actor_user_id)
  values (p_delivery_id,'assigned','pending','assigned','Driver accepted this delivery after scanning its invoice QR',auth.uid());
  return true;
end;
$$;
create index if not exists deliveries_unassigned_invoice_idx
on public.deliveries (lower(btrim(invoice_number)))
where assigned_driver_id is null and status = 'pending';
revoke all on function public.driver_find_unassigned_delivery(text) from public, anon;
revoke all on function public.driver_claim_unassigned_delivery(uuid) from public, anon;
grant execute on function public.driver_find_unassigned_delivery(text) to authenticated;
grant execute on function public.driver_claim_unassigned_delivery(uuid) to authenticated;