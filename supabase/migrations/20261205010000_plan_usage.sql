alter table public.plans drop constraint plans_price_idr_check;
alter table public.plans add constraint plans_price_idr_check check (price_idr >= 0);

alter table public.plans
  add column tier integer not null default 0 check (tier >= 0),
  add column live_sessions integer not null default 0 check (live_sessions >= 0),
  add column upload_sessions integer not null default 0 check (upload_sessions >= 0),
  add column usage_reset_days integer check (usage_reset_days > 0);

update public.plans set active = false, grace_days = 0, usage_reset_days = 30, tier = 2, live_sessions = 15, upload_sessions = 0
  where id = 'sprint';
update public.plans set active = false, grace_days = 0, usage_reset_days = 30, tier = 3, live_sessions = 20, upload_sessions = 5
  where id = 'premium';
update public.plans set active = false, grace_days = 0, usage_reset_days = 30, tier = 4, live_sessions = 20, upload_sessions = 5
  where id = 'yearly';

insert into public.plans (id, name, price_idr, duration_days, tier, live_sessions, upload_sessions, usage_reset_days) values
  ('free', 'Gratis', 0, 30, 0, 3, 0, null),
  ('flash', 'Flash Pass', 9900, 1, 1, 5, 1, 1),
  ('live', 'Live Bulanan', 19900, 30, 2, 15, 0, 30),
  ('pro', 'Pro Bulanan', 39900, 30, 3, 20, 5, 30),
  ('pro_yearly', 'Pro Tahunan', 449000, 365, 4, 20, 5, 30);

update public.subscriptions set cancelled_at = null;

drop function public.cancel_subscription();

create table public.session_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid unique references public.practice_sessions (id) on delete set null,
  mode text not null check (mode in ('live', 'upload')),
  has_questions boolean not null default false,
  created_at timestamptz not null default now()
);

create index session_usage_user_mode_created_idx on public.session_usage (user_id, mode, created_at);

alter table public.session_usage enable row level security;

create policy "Read own session usage" on public.session_usage for select to authenticated
  using ((select auth.uid()) = user_id);

insert into public.session_usage (user_id, session_id, mode, created_at, has_questions)
  select s.user_id, s.id, s.mode, s.created_at,
    exists (select 1 from public.session_questions q where q.session_id = s.id)
  from public.practice_sessions s;

create function public.plan_window(p_user uuid, p_at timestamptz)
returns table (current_plan text, window_start timestamptz, window_end timestamptz, live_limit integer, upload_limit integer)
language plpgsql stable security definer set search_path = '' as $$
declare
  running public.subscription_periods;
  chosen public.plans;
  step interval;
  blocks integer;
  month_start timestamp;
begin
  select * into running from public.subscription_periods sp
    where sp.user_id = p_user and sp.starts_at <= p_at and sp.ends_at > p_at
    order by sp.starts_at desc
    limit 1;
  if found then
    select * into chosen from public.plans p where p.id = running.plan_id;
  end if;
  if chosen.id is not null and chosen.usage_reset_days is not null then
    step := make_interval(days => chosen.usage_reset_days);
    blocks := floor(extract(epoch from p_at - running.starts_at) / extract(epoch from step));
    window_start := running.starts_at + step * blocks;
    window_end := least(window_start + step, running.ends_at);
  else
    select * into chosen from public.plans p where p.id = 'free';
    month_start := date_trunc('month', p_at at time zone 'Asia/Jakarta');
    window_start := month_start at time zone 'Asia/Jakarta';
    window_end := (month_start + interval '1 month') at time zone 'Asia/Jakarta';
  end if;
  current_plan := chosen.id;
  live_limit := chosen.live_sessions;
  upload_limit := chosen.upload_sessions;
  return next;
end;
$$;

revoke execute on function public.plan_window(uuid, timestamptz) from public, anon, authenticated;

create function public.count_session_usage() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  usage_window record;
  used integer;
  allowed integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('session_usage:' || new.user_id::text, 0));
  select * into usage_window from public.plan_window(new.user_id, now());
  allowed := case when new.mode = 'upload' then usage_window.upload_limit else usage_window.live_limit end;
  select count(*) into used from public.session_usage u
    where u.user_id = new.user_id
      and u.mode = new.mode
      and u.created_at >= usage_window.window_start
      and u.created_at < usage_window.window_end;
  if used >= coalesce(allowed, 0) then
    raise exception 'session_limit_reached' using errcode = 'P0001', detail = new.mode;
  end if;
  insert into public.session_usage (user_id, session_id, mode) values (new.user_id, new.id, new.mode);
  return null;
end;
$$;

revoke execute on function public.count_session_usage() from public, anon, authenticated;

create trigger practice_sessions_count_usage after insert on public.practice_sessions
  for each row execute function public.count_session_usage();

create function public.keep_used_session() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.session_usage u set has_questions = true where u.session_id = new.session_id;
  return null;
end;
$$;

revoke execute on function public.keep_used_session() from public, anon, authenticated;

create trigger session_questions_keep_usage after insert or update of session_id on public.session_questions
  for each row execute function public.keep_used_session();

create function public.my_plan_usage()
returns table (
  current_plan text,
  window_start timestamptz,
  window_end timestamptz,
  live_limit integer,
  upload_limit integer,
  live_used integer,
  upload_used integer
)
language sql stable security definer set search_path = '' as $$
  select
    w.current_plan,
    w.window_start,
    w.window_end,
    w.live_limit,
    w.upload_limit,
    (select count(*)::integer from public.session_usage u
      where u.user_id = (select auth.uid()) and u.mode = 'live'
        and u.created_at >= w.window_start and u.created_at < w.window_end),
    (select count(*)::integer from public.session_usage u
      where u.user_id = (select auth.uid()) and u.mode = 'upload'
        and u.created_at >= w.window_start and u.created_at < w.window_end)
  from public.plan_window((select auth.uid()), now()) w
  where (select auth.uid()) is not null;
$$;

revoke execute on function public.my_plan_usage() from public, anon;
grant execute on function public.my_plan_usage() to authenticated;

create function public.discard_new_session(p_session_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.session_usage u
    using public.practice_sessions s
    where u.session_id = p_session_id
      and s.id = p_session_id
      and s.user_id = (select auth.uid())
      and s.status = 'in_progress'
      and not u.has_questions;
  if not found then
    return false;
  end if;
  delete from public.practice_sessions s where s.id = p_session_id;
  return true;
end;
$$;

revoke execute on function public.discard_new_session(uuid) from public, anon;
grant execute on function public.discard_new_session(uuid) to authenticated;

create or replace function public.complete_payment(p_order_id text, p_transaction_id text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  paid_order public.payment_orders;
  new_plan public.plans;
  running public.subscription_periods;
  running_tier integer;
  upgrade boolean := false;
  continuing boolean := false;
  later record;
  next_start timestamptz;
  period_start timestamptz;
  period_end timestamptz;
  now_at timestamptz := now();
begin
  update public.payment_orders
    set status = 'paid', paid_at = now_at, midtrans_transaction_id = p_transaction_id
    where id = p_order_id and status = 'pending'
    returning * into paid_order;
  if not found then
    return false;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('subscription:' || paid_order.user_id::text, 0));
  select * into new_plan from public.plans where id = paid_order.plan_id;

  select * into running from public.subscription_periods sp
    where sp.user_id = paid_order.user_id and sp.starts_at <= now_at and sp.ends_at > now_at
    order by sp.starts_at desc
    limit 1;

  if not found then
    period_start := now_at;
  else
    continuing := true;
    select tier into running_tier from public.plans where id = running.plan_id;
    if new_plan.tier > coalesce(running_tier, 0) then
      upgrade := true;
      period_start := now_at;
      if running.starts_at < now_at then
        update public.subscription_periods set ends_at = now_at where id = running.id;
      else
        delete from public.subscription_periods where id = running.id;
      end if;
    else
      select max(sp.ends_at) into period_start from public.subscription_periods sp
        where sp.user_id = paid_order.user_id and sp.ends_at > now_at;
    end if;
  end if;
  period_end := period_start + make_interval(days => new_plan.duration_days);

  if upgrade then
    next_start := period_end;
    for later in
      select sp.id, sp.ends_at - sp.starts_at as length from public.subscription_periods sp
        where sp.user_id = paid_order.user_id and sp.starts_at > now_at
        order by sp.starts_at
    loop
      update public.subscription_periods
        set starts_at = next_start, ends_at = next_start + later.length
        where id = later.id;
      next_start := next_start + later.length;
    end loop;
  end if;

  insert into public.subscription_periods (user_id, plan_id, order_id, starts_at, ends_at)
    values (paid_order.user_id, new_plan.id, paid_order.id, period_start, period_end);

  insert into public.subscriptions (user_id, plan_id, starts_at, ends_at, cancelled_at)
    values (
      paid_order.user_id,
      new_plan.id,
      period_start,
      (select max(sp.ends_at) from public.subscription_periods sp where sp.user_id = paid_order.user_id),
      null
    )
    on conflict (user_id) do update set
      plan_id = excluded.plan_id,
      starts_at = case when continuing then public.subscriptions.starts_at else excluded.starts_at end,
      ends_at = excluded.ends_at,
      cancelled_at = null;
  return true;
end;
$$;

revoke execute on function public.complete_payment(text, text) from public, anon, authenticated;
