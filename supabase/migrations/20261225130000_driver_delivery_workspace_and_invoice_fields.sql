alter table public.deliveries
  add column if not exists customer_name text,
  add column if not exists invoice_number text;

update public.deliveries d
set customer_name = c.customer_name
from public.customers c
where d.customer_id = c.id
  and (d.customer_name is null or btrim(d.customer_name) = '');

create or replace function public.driver_update_delivery_status(
  p_delivery_id uuid,
  p_next_status text,
  p_notes text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_driver_id uuid;
  v_current_status text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select d.id into v_driver_id
  from public.drivers d
  where d.user_id = auth.uid()
    and d.is_active = true;

  if v_driver_id is null then
    raise exception 'Active driver profile not found';
  end if;

  if p_next_status not in ('picked_up', 'in_transit', 'delivered', 'failed') then
    raise exception 'Invalid driver status';
  end if;

  if p_next_status = 'failed' and coalesce(btrim(p_notes), '') = '' then
    raise exception 'Please enter a reason for failed delivery';
  end if;

  select dl.status into v_current_status
  from public.deliveries dl
  where dl.id = p_delivery_id
    and dl.assigned_driver_id = v_driver_id
  for update;

  if v_current_status is null then
    raise exception 'Delivery not found or not assigned to this driver';
  end if;

  if not (
    (v_current_status in ('assigned', 'pending') and p_next_status in ('picked_up', 'in_transit', 'failed'))
    or (v_current_status = 'picked_up' and p_next_status in ('in_transit', 'delivered', 'failed'))
    or (v_current_status = 'in_transit' and p_next_status in ('delivered', 'failed'))
  ) then
    raise exception 'This status change is not allowed';
  end if;

  update public.deliveries
  set status = p_next_status,
      delivered_at = case when p_next_status = 'delivered' then now() else null end,
      updated_at = now()
  where id = p_delivery_id
    and assigned_driver_id = v_driver_id;

  insert into public.delivery_events (
    delivery_id, event_type, old_status, new_status, notes, actor_user_id
  ) values (
    p_delivery_id,
    case when p_next_status = 'delivered' then 'delivered'
         when p_next_status = 'failed' then 'failed'
         else 'status_changed' end,
    v_current_status,
    p_next_status,
    nullif(btrim(p_notes), ''),
    auth.uid()
  );

  return true;
end;
$$;

revoke all on function public.driver_update_delivery_status(uuid, text, text) from public;
grant execute on function public.driver_update_delivery_status(uuid, text, text) to authenticated;
