UPDATE public.habits h
SET reminder_time_utc = (
  ((CURRENT_DATE + h.time) AT TIME ZONE COALESCE(p.timezone, 'Europe/Moscow') AT TIME ZONE 'UTC')::time
)
FROM public.profiles p
WHERE h.user_id = p.id
  AND h.time IS NOT NULL
  AND h.reminder_time_utc IS NULL;

UPDATE public.habits h
SET reminder_time_utc = (
  ((CURRENT_DATE + h.time) AT TIME ZONE 'Europe/Moscow' AT TIME ZONE 'UTC')::time
)
WHERE h.time IS NOT NULL
  AND h.reminder_time_utc IS NULL;