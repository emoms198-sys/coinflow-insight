# Architecture rules

- Cube Chat is an independent module under `src/components/chat` and `src/lib/chat`; it must never write user conversations to the AI assistant's `chat_messages` table, because that history is sent to the AI model.
- Public participant profile data is exposed through security-definer RPCs, not by widening SELECT on `profiles`, which contains private Telegram fields.
- Chat permission selectors mirror database-enforced membership rules; covers use the private chat-avatar bucket so group media never needs public storage.
- Cube AI is a text-only consultant served by `supabase/functions/ai_chat`; never add app-management tools, voice/transcription, user memory or proactive AI calls without explicit permission, because the owner rejected agent operating costs.
- Keep the compact application guide in `supabase/functions/ai_chat/knowledge.ts`; update affected entries from actual UI code whenever Cube functions or interface steps change, without paid AI calls.
- Knowledge retrieval is deterministic and sends only relevant topics; personal records reach the model only as the read-only snapshot built by `supabase/functions/ai_chat/context.ts` for the verified caller, and only when the message asks about the user's own data, so analysis costs nothing on how-to questions.
- All statistics in that snapshot are computed in code, and provider failures map to stable codes in `ai_chat/safety.ts` (bounded retries for temporary ones, lighter-model fallback for deep analysis), so a retired model or outage never surfaces as a generic error.
- Keep caller authentication, server request claims and spend accounting independent of model prompting; no model response may mutate Cube records.
- The profile lives in `src/components/profile` with its rules in `src/lib/profile`; award conditions and profile numbers are pure functions over the user's existing records (covered by `profile.test.ts`), and an award is stored only through the insert-only `user_achievements` table, so nothing is invented or granted twice.
- A community is a channel: every publishing and management right is decided by `community_can` in the database (creator, or staff flags in `community_permissions` written only by the creator's RPC); `src/lib/chat/community.ts` mirrors it for the interface only, so a hidden button is never the protection.
- Reaction, vote and late-attachment changes reach readers through a data-free private broadcast on `community:<id>`, not row subscriptions, because delete events skip row security; views, polls and votes are readable only through security-definer functions.
- Diary photos live in the private `diary-photos` bucket under the owner's user id; the diary and mind map keep their rules as pure functions in `src/lib/diary` and `src/lib/mindmap`.
