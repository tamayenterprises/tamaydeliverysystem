insert into public.scheduling_settings (
  id,
  time_zone,
  minimum_advance_minutes,
  maximum_advance_days,
  reservation_hold_minutes
)
values (true, 'America/New_York', 120, 30, 15)
on conflict (id) do nothing;

insert into public.company_operating_hours (weekday, is_open, opens_at, closes_at)
values
  (0, false, null, null),
  (1, true, '08:00', '20:00'),
  (2, true, '08:00', '20:00'),
  (3, true, '08:00', '20:00'),
  (4, true, '08:00', '20:00'),
  (5, true, '08:00', '20:00'),
  (6, false, null, null)
on conflict (weekday) do nothing;

insert into public.delivery_window_templates (
  weekday,
  label,
  starts_at,
  ends_at,
  maximum_capacity
)
select hours.weekday, periods.label, periods.starts_at, periods.ends_at, 4
from public.company_operating_hours hours
cross join (
  values
    ('Morning', '08:00'::time, '12:00'::time),
    ('Afternoon', '12:00'::time, '17:00'::time),
    ('Evening', '17:00'::time, '20:00'::time)
) as periods(label, starts_at, ends_at)
where hours.is_open
  and not exists (
    select 1 from public.delivery_window_templates existing
    where existing.weekday = hours.weekday
  );

create or replace function public.get_customer_delivery_periods()
returns table (
  label text,
  starts_at time,
  ends_at time
)
language sql
security definer
set search_path = public, pg_temp
as $$
  select templates.label, templates.starts_at, templates.ends_at
  from public.delivery_window_templates templates
  where templates.is_enabled
  group by templates.label, templates.starts_at, templates.ends_at
  order by templates.starts_at, templates.ends_at, templates.label;
$$;

revoke all on function public.get_customer_delivery_periods() from public;
grant execute on function public.get_customer_delivery_periods() to anon, authenticated;
