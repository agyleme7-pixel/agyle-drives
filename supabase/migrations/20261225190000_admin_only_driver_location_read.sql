drop policy if exists "staff can read driver locations" on public.driver_locations;

create policy "admins only can read driver locations"
on public.driver_locations
for select
to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
