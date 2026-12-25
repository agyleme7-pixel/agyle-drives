create extension if not exists pgcrypto;

create table public.drivers (
 id uuid primary key default gen_random_uuid(),
 user_id uuid unique references auth.users(id) on delete set null,
 full_name text not null, phone text, employee_code text unique,
 license_number text, license_expiry date,
 is_active boolean not null default true, is_on_duty boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.vehicles (
 id uuid primary key default gen_random_uuid(), registration_number text not null unique,
 make text, model text, color text, vehicle_type text, insurance_expiry date,
 registration_expiry date, is_active boolean not null default true, notes text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.customers (
 id uuid primary key default gen_random_uuid(), customer_name text not null,
 company_name text, phone text, email text, address text, area text,
 city text default 'Dubai', latitude double precision, longitude double precision, notes text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint customers_latitude_range check (latitude is null or latitude between -90 and 90),
 constraint customers_longitude_range check (longitude is null or longitude between -180 and 180)
);
create table public.deliveries (
 id uuid primary key default gen_random_uuid(), delivery_number text not null unique,
 customer_id uuid references public.customers(id) on delete set null,
 assigned_driver_id uuid references public.drivers(id) on delete set null,
 vehicle_id uuid references public.vehicles(id) on delete set null,
 status text not null default 'pending' check (status in ('pending','assigned','picked_up','in_transit','delivered','failed','cancelled','rescheduled')),
 priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
 delivery_address text not null, area text, city text not null default 'Dubai',
 scheduled_date date, scheduled_from time, scheduled_to time, customer_phone text,
 reference_number text, proof_of_delivery_path text, delivered_at timestamptz,
 delivery_notes text, internal_notes text, offline_client_id uuid unique,
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.delivery_events (
 id uuid primary key default gen_random_uuid(),
 delivery_id uuid not null references public.deliveries(id) on delete cascade,
 event_type text not null check (event_type in ('created','assigned','picked_up','status_changed','delivered','failed','rescheduled','note_added','proof_uploaded','synced')),
 old_status text, new_status text, notes text, metadata jsonb not null default '{}'::jsonb,
 actor_user_id uuid references auth.users(id) on delete set null,
 client_event_id uuid unique, occurred_at timestamptz not null default now(), created_at timestamptz not null default now()
);
create table public.driver_locations (
 id bigint generated always as identity primary key,
 driver_id uuid not null references public.drivers(id) on delete cascade,
 delivery_id uuid references public.deliveries(id) on delete set null,
 latitude double precision not null check (latitude between -90 and 90),
 longitude double precision not null check (longitude between -180 and 180),
 accuracy_m double precision, recorded_at timestamptz not null default now(),
 received_at timestamptz not null default now()
);
create index drivers_user_id_idx on public.drivers(user_id);
create index deliveries_status_scheduled_idx on public.deliveries(status, scheduled_date);
create index deliveries_driver_status_idx on public.deliveries(assigned_driver_id, status);
create index deliveries_customer_id_idx on public.deliveries(customer_id);
create index deliveries_vehicle_id_idx on public.deliveries(vehicle_id);
create index delivery_events_delivery_time_idx on public.delivery_events(delivery_id, occurred_at desc);
create index driver_locations_driver_time_idx on public.driver_locations(driver_id, recorded_at desc);
create index driver_locations_delivery_time_idx on public.driver_locations(delivery_id, recorded_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end; $$;
create trigger drivers_set_updated_at before update on public.drivers for each row execute function public.set_updated_at();
create trigger vehicles_set_updated_at before update on public.vehicles for each row execute function public.set_updated_at();
create trigger customers_set_updated_at before update on public.customers for each row execute function public.set_updated_at();
create trigger deliveries_set_updated_at before update on public.deliveries for each row execute function public.set_updated_at();

alter table public.drivers enable row level security;
alter table public.vehicles enable row level security;
alter table public.customers enable row level security;
alter table public.deliveries enable row level security;
alter table public.delivery_events enable row level security;
alter table public.driver_locations enable row level security;

grant select, insert, update, delete on public.drivers to authenticated;
grant select, insert, update, delete on public.vehicles to authenticated;
grant select, insert, update, delete on public.customers to authenticated;
grant select, insert, update, delete on public.deliveries to authenticated;
grant select, insert on public.delivery_events to authenticated;
grant select, insert on public.driver_locations to authenticated;
grant usage, select on sequence public.driver_locations_id_seq to authenticated;

create policy "staff can read driver records" on public.drivers for select to authenticated
using (user_id = (select auth.uid()) or (auth.jwt() -> 'app_metadata' ->> 'role') in ('admin','dispatcher'));
create policy "admins manage drivers" on public.drivers for all to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "staff can read vehicles" on public.vehicles for select to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin','dispatcher')
 or exists (select 1 from public.drivers d where d.user_id = (select auth.uid())));
create policy "admins and dispatchers manage vehicles" on public.vehicles for all to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin','dispatcher'))
with check ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin','dispatcher'));

create policy "staff can read customers" on public.customers for select to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin','dispatcher')
 or exists (select 1 from public.deliveries dl join public.drivers d on d.id=dl.assigned_driver_id
 where dl.customer_id=customers.id and d.user_id=(select auth.uid())));
create policy "admins and dispatchers manage customers" on public.customers for all to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin','dispatcher'))
with check ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin','dispatcher'));

create policy "staff can read deliveries" on public.deliveries for select to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin','dispatcher')
 or exists (select 1 from public.drivers d where d.id=deliveries.assigned_driver_id and d.user_id=(select auth.uid())));
create policy "admins and dispatchers manage deliveries" on public.deliveries for all to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin','dispatcher'))
with check ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin','dispatcher'));

create policy "staff can read delivery events" on public.delivery_events for select to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin','dispatcher')
 or exists (select 1 from public.deliveries dl join public.drivers d on d.id=dl.assigned_driver_id
 where dl.id=delivery_events.delivery_id and d.user_id=(select auth.uid())));
create policy "assigned drivers and dispatchers can add delivery events" on public.delivery_events for insert to authenticated
with check (actor_user_id=(select auth.uid()) and (
 (auth.jwt() -> 'app_metadata' ->> 'role') in ('admin','dispatcher')
 or exists (select 1 from public.deliveries dl join public.drivers d on d.id=dl.assigned_driver_id
 where dl.id=delivery_events.delivery_id and d.user_id=(select auth.uid()))
));

create policy "staff can read driver locations" on public.driver_locations for select to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin','dispatcher')
 or exists (select 1 from public.drivers d where d.id=driver_locations.driver_id and d.user_id=(select auth.uid())));
create policy "on-duty drivers can submit own locations" on public.driver_locations for insert to authenticated
with check (exists (select 1 from public.drivers d where d.id=driver_locations.driver_id
 and d.user_id=(select auth.uid()) and d.is_on_duty=true and d.is_active=true));
