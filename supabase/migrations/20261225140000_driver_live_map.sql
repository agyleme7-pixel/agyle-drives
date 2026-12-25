alter table public.deliveries
  add column if not exists latitude double precision,
  add column if not exists longitude double precision;

create or replace function public.driver_set_on_duty(p_on_duty boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare v_driver_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.drivers
    set is_on_duty = p_on_duty, updated_at = now()
    where user_id = auth.uid() and is_active = true
    returning id into v_driver_id;
  if v_driver_id is null then raise exception 'Active driver profile not found'; end if;
  return true;
end;
$$;

revoke all on function public.driver_set_on_duty(boolean) from public;
grant execute on function public.driver_set_on_duty(boolean) to authenticated;
