-- Replace broad FOR ALL policies with separate write policies so SELECT
-- access remains governed by the dedicated read policies.
drop policy "admins manage drivers" on public.drivers;
drop policy "admins and dispatchers manage vehicles" on public.vehicles;
drop policy "admins and dispatchers manage customers" on public.customers;
drop policy "admins and dispatchers manage deliveries" on public.deliveries;

create policy "admins insert drivers" on public.drivers for insert to authenticated
with check ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');
create policy "admins update drivers" on public.drivers for update to authenticated
using ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin')
with check ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');
create policy "admins delete drivers" on public.drivers for delete to authenticated
using ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');

create policy "admins and dispatchers manage vehicles insert" on public.vehicles for insert to authenticated
with check ((select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','dispatcher'));
create policy "admins and dispatchers manage vehicles update" on public.vehicles for update to authenticated
using ((select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','dispatcher'))
with check ((select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','dispatcher'));
create policy "admins and dispatchers manage vehicles delete" on public.vehicles for delete to authenticated
using ((select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','dispatcher'));

create policy "admins and dispatchers manage customers insert" on public.customers for insert to authenticated
with check ((select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','dispatcher'));
create policy "admins and dispatchers manage customers update" on public.customers for update to authenticated
using ((select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','dispatcher'))
with check ((select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','dispatcher'));
create policy "admins and dispatchers manage customers delete" on public.customers for delete to authenticated
using ((select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','dispatcher'));

create policy "admins and dispatchers manage deliveries insert" on public.deliveries for insert to authenticated
with check ((select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','dispatcher'));
create policy "admins and dispatchers manage deliveries update" on public.deliveries for update to authenticated
using ((select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','dispatcher'))
with check ((select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','dispatcher'));
create policy "admins and dispatchers manage deliveries delete" on public.deliveries for delete to authenticated
using ((select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','dispatcher'));

drop policy "staff can read driver records" on public.drivers;
create policy "staff can read driver records" on public.drivers for select to authenticated
using (user_id=(select auth.uid()) or (select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','dispatcher'));
drop policy "staff can read vehicles" on public.vehicles;
create policy "staff can read vehicles" on public.vehicles for select to authenticated
using ((select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','dispatcher')
 or exists (select 1 from public.drivers d where d.user_id=(select auth.uid())));
drop policy "staff can read customers" on public.customers;
create policy "staff can read customers" on public.customers for select to authenticated
using ((select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','dispatcher')
 or exists (select 1 from public.deliveries dl join public.drivers d on d.id=dl.assigned_driver_id
 where dl.customer_id=customers.id and d.user_id=(select auth.uid())));
drop policy "staff can read deliveries" on public.deliveries;
create policy "staff can read deliveries" on public.deliveries for select to authenticated
using ((select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','dispatcher')
 or exists (select 1 from public.drivers d where d.id=deliveries.assigned_driver_id and d.user_id=(select auth.uid())));
drop policy "staff can read delivery events" on public.delivery_events;
create policy "staff can read delivery events" on public.delivery_events for select to authenticated
using ((select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','dispatcher')
 or exists (select 1 from public.deliveries dl join public.drivers d on d.id=dl.assigned_driver_id
 where dl.id=delivery_events.delivery_id and d.user_id=(select auth.uid())));
drop policy "assigned drivers and dispatchers can add delivery events" on public.delivery_events;
create policy "assigned drivers and dispatchers can add delivery events" on public.delivery_events for insert to authenticated
with check (actor_user_id=(select auth.uid()) and (
 (select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','dispatcher')
 or exists (select 1 from public.deliveries dl join public.drivers d on d.id=dl.assigned_driver_id
 where dl.id=delivery_events.delivery_id and d.user_id=(select auth.uid()))));
drop policy "staff can read driver locations" on public.driver_locations;
create policy "staff can read driver locations" on public.driver_locations for select to authenticated
using ((select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','dispatcher')
 or exists (select 1 from public.drivers d where d.id=driver_locations.driver_id and d.user_id=(select auth.uid())));
drop policy "admins and dispatchers read drivers" on public.drivers;
