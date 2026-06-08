# План: Telegram уведомления + Шаблоны Mind Map

## Часть 1 — Telegram уведомления через @cubetracker_bot

### Что нужно от вас (один раз)
Чтобы бот мог отправлять сообщения, нужно подключить Telegram-коннектор Lovable к боту @cubetracker_bot (понадобится его токен от @BotFather). Я попрошу подключить его перед публикацией функции. Без этого кнопка «Подключить» работать не будет.

### Изменения в БД (миграция)
- Таблица `user_settings`: добавить `telegram_id BIGINT`, `telegram_connected BOOLEAN DEFAULT false`, `telegram_link_code TEXT` (одноразовый код для привязки).
- Таблица `habits`: добавить `habit_time TIME` (например 20:00) и `telegram_notifications_enabled BOOLEAN DEFAULT false`.
- Новая таблица `telegram_updates` для идемпотентности входящих сообщений от бота.

### Edge Functions
1. `telegram-webhook` (verify_jwt=false) — принимает `/start <code>` от бота, находит пользователя по `telegram_link_code`, сохраняет `telegram_id`, ставит `telegram_connected=true`, отвечает приветствием.
2. `telegram-link` — генерирует уникальный `telegram_link_code` для текущего пользователя и возвращает deep-link вида `https://t.me/cubetracker_bot?start=<code>`.
3. `habit-reminder-cron` — раз в минуту проверяет привычки, у которых `telegram_notifications_enabled=true` и `habit_time` совпало с текущим временем пользователя; шлёт сообщение через коннектор-gateway. Защита от повторов в тот же день через дополнительное поле `last_reminded_at`.

### Cron
Через `pg_cron` + `pg_net` — вызов `habit-reminder-cron` каждую минуту (insert-скрипт, не миграция).

### UI
- `Settings.tsx`: новый блок «Telegram уведомления» с кнопкой «Подключить Telegram» (открывает deep-link), статус 🟢/🔴, кнопка «Отключить».
- `HabitTracker.tsx` (форма привычки): поле «Время» (input time) + переключатель «Telegram уведомления».

### Сейчас НЕ делаем
Кнопки ✅ Выполнено / ⏰ Напомнить позже — только отправка уведомлений (как и просили).

---

## Часть 2 — Шаблоны Mind Map

### БД
Новая таблица `mindmap_templates` (публичная, read-only для всех authenticated):
- `id`, `name`, `description`, `category`, `structure JSONB` (массив веток с дочерними).
- Seed-данные: 7 шаблонов из ТЗ (Бизнес, Интернет-магазин, Финансы, Контент, Саморазвитие, Изучение языка, Цель).

### UI
- `Diary.tsx`: при выборе типа «Mind-карта» — два варианта: «Пустая» или «Из шаблона». Открывается лист со списком шаблонов.
- При выборе шаблона: создаётся заметка, корневой узел = название, ветки из `structure` сохраняются в `mind_map_nodes`. Дальше — обычный редактор `MindMap.tsx`, всё редактируется/удаляется/перекрашивается как сейчас.

### Стиль
Тёмная тема, фирменный зелёный — без изменений.

---

## Технические детали
- Webhook secret: SHA-256 от `telegram-webhook:${TELEGRAM_API_KEY}` (стандартный паттерн Lovable).
- Cron-job регистрируется через `supabase--insert` после деплоя функции.
- Все GRANT/RLS на новые таблицы — по стандарту проекта.

---

**Подтвердите план — и сразу начну. После подтверждения первым шагом попрошу подключить Telegram-коннектор для @cubetracker_bot.**