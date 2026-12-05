create table public.password_credentials (
  email text primary key check (email = lower(email) and char_length(email) <= 254),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  password_hash text not null,
  updated_at timestamptz not null default now()
);

create table public.sign_in_challenges (
  id text primary key,
  email text not null check (char_length(email) <= 254),
  code_hash text not null,
  password_hash text,
  remember boolean not null default false,
  next_path text not null,
  locale text not null check (locale in ('id', 'en')),
  sent_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table public.auth_attempts (
  id bigint generated always as identity primary key,
  bucket text not null,
  created_at timestamptz not null default now()
);

create index auth_attempts_bucket_idx on public.auth_attempts (bucket, created_at);

alter table public.password_credentials enable row level security;
alter table public.sign_in_challenges enable row level security;
alter table public.auth_attempts enable row level security;

revoke all on public.password_credentials, public.sign_in_challenges, public.auth_attempts from anon, authenticated;
