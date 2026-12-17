# Architecture rules

- Cube Chat is an independent module under `src/components/chat` and `src/lib/chat`; it must never write user conversations to the AI assistant's `chat_messages` table, because that history is sent to the AI model.
- Public participant profile data is exposed through security-definer RPCs, not by widening SELECT on `profiles`, which contains private Telegram fields.
- Chat permission selectors mirror database-enforced membership rules; covers use the private chat-avatar bucket so group media never needs public storage.
- Cube AI is a text-only consultant served by `supabase/functions/ai_chat`; never add app-management tools, voice/transcription, user memory or proactive AI calls without explicit permission, because the owner rejected agent operating costs.
- Keep the compact application guide in `supabase/functions/ai_chat/knowledge.ts`; update affected entries from actual UI code whenever Cube functions or interface steps change, without paid AI calls.
- Knowledge retrieval is deterministic and sends only relevant topics; the guide needs no additional personal-data access.
- Keep caller authentication, server request claims and spend accounting independent of model prompting; no model response may mutate Cube records.
