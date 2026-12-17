# Architecture rules

- Cube Chat is an independent module under `src/components/chat` and `src/lib/chat`; it must never write user conversations to the AI assistant's `chat_messages` table, because that history is sent to the AI model.
- Public participant profile data is exposed through security-definer RPCs, not by widening SELECT on `profiles`, which contains private Telegram fields.
- Chat permission selectors mirror database-enforced membership rules; covers use the private chat-avatar bucket so group media never needs public storage.
- Cube AI acts only through the tool registry in `supabase/functions/cube_agent/tools`; a new Cube feature is connected by adding tools there, never by special-casing the chat UI or the prompt, so the assistant grows without rework.
- Agent tools run with the caller's own RLS-scoped client; the service-role client in `cube_agent` is only for the request log, usage and limits, so the model can never exceed the user's rights.
- The model is reached only through `cube_agent/provider.ts`; tools, memory and UI must not import a vendor API, so the model can be swapped without touching them.
- Money, dates, limits and confirmation rules live as pure modules in `cube_agent/lib` with Vitest tests in `src/test`; the model never computes them.
- Changes the assistant made in earlier turns are replayed to the model as real tool calls, never as text in assistant messages, because text journals teach the model to claim actions without calling tools.
