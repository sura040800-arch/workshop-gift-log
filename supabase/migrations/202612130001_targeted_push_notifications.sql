-- Targeted push notifications for selected staff.
alter table public.staff_profiles
  add column if not exists notification_enabled boolean not null default false;

grant update (role, is_active, notification_enabled) on public.staff_profiles to authenticated;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.staff_profiles(user_id) on delete cascade,
  endpoint text not null,
  subscription jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, public;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

drop policy if exists "Staff manage own push subscriptions" on public.push_subscriptions;
create policy "Staff manage own push subscriptions"
  on public.push_subscriptions
  for all to authenticated
  using (user_id = auth.uid() and public.is_gift_staff_active())
  with check (user_id = auth.uid() and public.is_gift_staff_active());

-- Service role only reads subscriptions when sending a notification.

-- Bind new records to the authenticated creator so the push endpoint cannot
-- be used by another staff member to re-notify arbitrary historical records.
alter table public.gifts
  add column if not exists created_by uuid references auth.users(id),
  add column if not exists notification_sent_at timestamptz;

alter table public.gifts
  alter column created_by set default auth.uid();
