# AGYLE DRIVES

Internal delivery and fleet management platform for Agyle Middle East General Trading LLC, Dubai, UAE.

## Planned modules

- Admin dashboard for deliveries, drivers, vehicles, and daily operations
- Driver workflow with offline-first delivery updates
- GPS tracking only while a driver is on delivery duty
- Supabase Auth and PostgreSQL with role-based access and Row Level Security
- Google Maps route planning and navigation
- Future ERPNext integration (not part of the initial release)

## Technology

- Next.js App Router + TypeScript
- Supabase (PostgreSQL, Auth, Realtime)
- Vercel deployment
- Flutter Android driver app (separate client)

## Getting started

1. Install Node.js LTS.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and fill in the Supabase project URL and publishable key.
4. Run `npm run dev`.
5. Open http://localhost:3000.

Never commit `.env.local`, database passwords, Supabase secret keys, or service-role keys.

## Project status

Initial dashboard scaffold. Database schema, authentication screens, delivery workflows, and Flutter client will be added in reviewed stages.
