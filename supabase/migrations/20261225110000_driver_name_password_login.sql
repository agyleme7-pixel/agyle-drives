create unique index if not exists drivers_login_name_unique
on public.drivers (lower(btrim(full_name)))
where user_id is not null;
