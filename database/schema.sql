-- One row per person who submits the form.
create table public.signups (
  id         bigint generated always as identity primary key, -- 1, 2, 3... filled in by the database
  name       text not null,
  email      text not null unique,                            -- "unique" = the same email can't be saved twice
  created_at timestamptz not null default now()               -- filled in by the database
);

-- Lock the table. With row level security on and no rules written, the public can't read or write it.
alter table public.signups enable row level security;

-- Only the backend's secret key (which acts as "service_role") may use it.
grant select, insert, delete on public.signups to service_role;
