alter table public.plans add column grace_days integer not null default 0 check (grace_days >= 0);

update public.plans set grace_days = 7 where id in ('premium', 'yearly');

alter table public.payment_orders
  add column snap_token text,
  add column snap_redirect_url text;

alter table public.subscriptions add column cancelled_at timestamptz;

create table public.subscription_periods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id text not null references public.plans (id),
  order_id text unique references public.payment_orders (id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  created_at timestamptz not null default now()
);

create index subscription_periods_user_starts_idx on public.subscription_periods (user_id, starts_at);

alter table public.subscription_periods enable row level security;

create policy "Read own subscription periods" on public.subscription_periods for select to authenticated
  using ((select auth.uid()) = user_id);

insert into public.subscription_periods (user_id, plan_id, starts_at, ends_at)
  select user_id, plan_id, starts_at, ends_at from public.subscriptions;

create or replace function public.complete_payment(p_order_id text, p_transaction_id text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  paid_order public.payment_orders;
  new_plan public.plans;
  chain public.subscriptions;
  chain_grace integer;
  continuing boolean := false;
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

  select * into new_plan from public.plans where id = paid_order.plan_id;
  select * into chain from public.subscriptions where user_id = paid_order.user_id for update;

  if not found then
    period_start := now_at;
  else
    select grace_days into chain_grace from public.plans where id = chain.plan_id;
    if chain.ends_at > now_at then
      period_start := chain.ends_at;
      continuing := true;
    elsif chain.cancelled_at is null
      and chain.ends_at + make_interval(days => coalesce(chain_grace, 0)) > now_at then
      period_start := case when new_plan.grace_days = 0 then now_at else chain.ends_at end;
      continuing := true;
    else
      period_start := now_at;
    end if;
  end if;
  period_end := period_start + make_interval(days => new_plan.duration_days);

  insert into public.subscription_periods (user_id, plan_id, order_id, starts_at, ends_at)
    values (paid_order.user_id, new_plan.id, paid_order.id, period_start, period_end);

  insert into public.subscriptions (user_id, plan_id, starts_at, ends_at, cancelled_at)
    values (paid_order.user_id, new_plan.id, period_start, period_end, null)
    on conflict (user_id) do update set
      plan_id = excluded.plan_id,
      starts_at = case when continuing then public.subscriptions.starts_at else excluded.starts_at end,
      ends_at = excluded.ends_at,
      cancelled_at = null;
  return true;
end;
$$;

revoke execute on function public.complete_payment(text, text) from public, anon, authenticated;

create function public.cancel_subscription() returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  ends timestamptz;
begin
  update public.subscriptions s
    set cancelled_at = now()
    where s.user_id = (select auth.uid())
      and s.cancelled_at is null
      and s.ends_at > now()
      and exists (select 1 from public.plans p where p.id = s.plan_id and p.grace_days > 0)
    returning s.ends_at into ends;
  return ends;
end;
$$;

revoke execute on function public.cancel_subscription() from public, anon;
grant execute on function public.cancel_subscription() to authenticated;
