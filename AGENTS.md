# Architecture rules

- Cube Chat is an independent module under `src/components/chat` and `src/lib/chat`; it must never write user conversations to the AI assistant's `chat_messages` table, because that history is sent to the AI model.
- Public participant profile data is exposed through security-definer RPCs, not by widening SELECT on `profiles`, which contains private Telegram fields.
- Chat permission selectors mirror database-enforced membership rules; covers use the private chat-avatar bucket so group media never needs public storage.
