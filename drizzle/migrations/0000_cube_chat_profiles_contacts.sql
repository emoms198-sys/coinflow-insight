ALTER TABLE public.profiles
  ADD COLUMN username TEXT,
  ADD COLUMN full_name TEXT,
  ADD COLUMN bio TEXT NOT NULL DEFAULT '',
  ADD COLUMN avatar_url TEXT,
  ADD COLUMN last_seen_at TIMESTAMPTZ;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_username_format CHECK (
    username IS NULL OR username ~ '^[A-Za-z0-9_]{3,20}$'
  ),
  ADD CONSTRAINT profiles_full_name_length CHECK (full_name IS NULL OR char_length(full_name) <= 80),
  ADD CONSTRAINT profiles_bio_length CHECK (char_length(bio) <= 500);

CREATE UNIQUE INDEX profiles_username_lower_key ON public.profiles (lower(username)) WHERE username IS NOT NULL;
CREATE INDEX profiles_full_name_lower_idx ON public.profiles (lower(full_name)) WHERE full_name IS NOT NULL;

CREATE TABLE public.user_privacy_settings (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  direct_messages TEXT NOT NULL DEFAULT 'contacts' CHECK (direct_messages IN ('everyone', 'contacts', 'nobody')),
  contact_requests TEXT NOT NULL DEFAULT 'everyone' CHECK (contact_requests IN ('everyone', 'nobody')),
  group_invites TEXT NOT NULL DEFAULT 'contacts' CHECK (group_invites IN ('everyone', 'contacts', 'nobody')),
  community_invites TEXT NOT NULL DEFAULT 'contacts' CHECK (community_invites IN ('everyone', 'contacts', 'nobody')),
  username_visibility TEXT NOT NULL DEFAULT 'everyone' CHECK (username_visibility IN ('everyone', 'contacts', 'nobody')),
  avatar_visibility TEXT NOT NULL DEFAULT 'everyone' CHECK (avatar_visibility IN ('everyone', 'contacts', 'nobody')),
  activity_visibility TEXT NOT NULL DEFAULT 'contacts' CHECK (activity_visibility IN ('everyone', 'contacts', 'nobody')),
  show_online BOOLEAN NOT NULL DEFAULT true,
  read_receipts BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_privacy_settings TO authenticated;
GRANT ALL ON public.user_privacy_settings TO service_role;
ALTER TABLE public.user_privacy_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own privacy settings" ON public.user_privacy_settings
  FOR ALL TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));
CREATE TRIGGER user_privacy_settings_touch BEFORE UPDATE ON public.user_privacy_settings
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.contact_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at TIMESTAMPTZ,
  CHECK (sender_id <> recipient_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.contact_requests TO authenticated;
GRANT ALL ON public.contact_requests TO service_role;
ALTER TABLE public.contact_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants view contact requests" ON public.contact_requests
  FOR SELECT TO authenticated
  USING (sender_id = (select auth.uid()) OR recipient_id = (select auth.uid()));
CREATE INDEX contact_requests_sender_idx ON public.contact_requests (sender_id, created_at DESC);
CREATE INDEX contact_requests_recipient_idx ON public.contact_requests (recipient_id, status, created_at DESC);
CREATE UNIQUE INDEX contact_requests_pending_unique ON public.contact_requests (sender_id, recipient_id) WHERE status = 'pending';

CREATE TABLE public.contacts (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, contact_id),
  CHECK (user_id <> contact_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.contacts TO authenticated;
GRANT ALL ON public.contacts TO service_role;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own contacts" ON public.contacts
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users delete own contacts" ON public.contacts
  FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE INDEX contacts_contact_idx ON public.contacts (contact_id, user_id);

CREATE TABLE public.user_blocks (
  blocker_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_blocks TO authenticated;
GRANT ALL ON public.user_blocks TO service_role;
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own blocks" ON public.user_blocks
  FOR SELECT TO authenticated USING (blocker_id = (select auth.uid()));
CREATE POLICY "Users block others" ON public.user_blocks
  FOR INSERT TO authenticated WITH CHECK (blocker_id = (select auth.uid()));
CREATE POLICY "Users remove own blocks" ON public.user_blocks
  FOR DELETE TO authenticated USING (blocker_id = (select auth.uid()));
CREATE INDEX user_blocks_blocked_idx ON public.user_blocks (blocked_id, blocker_id);

CREATE OR REPLACE FUNCTION public.search_cube_users(_query TEXT, _limit INTEGER DEFAULT 20)
RETURNS TABLE (
  id UUID,
  username TEXT,
  full_name TEXT,
  bio TEXT,
  avatar_url TEXT,
  last_seen_at TIMESTAMPTZ
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE
  _uid UUID := auth.uid();
  _q TEXT := trim(coalesce(_query, ''));
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF char_length(_q) < 2 THEN RETURN; END IF;
  RETURN QUERY
    SELECT p.id, p.username, p.full_name, p.bio,
      CASE WHEN s.avatar_visibility = 'everyone' OR (s.avatar_visibility = 'contacts' AND c.contact_id IS NOT NULL) OR p.id = _uid THEN p.avatar_url ELSE NULL END,
      CASE WHEN s.show_online AND (s.activity_visibility = 'everyone' OR (s.activity_visibility = 'contacts' AND c.contact_id IS NOT NULL) OR p.id = _uid) THEN p.last_seen_at ELSE NULL END
    FROM public.profiles p
    JOIN public.user_privacy_settings s ON s.user_id = p.id
    LEFT JOIN public.contacts c ON c.user_id = _uid AND c.contact_id = p.id
    WHERE p.username IS NOT NULL
      AND (p.id = _uid OR (
        NOT EXISTS (SELECT 1 FROM public.user_blocks b WHERE (b.blocker_id = _uid AND b.blocked_id = p.id) OR (b.blocker_id = p.id AND b.blocked_id = _uid))
        AND (s.username_visibility = 'everyone' OR (s.username_visibility = 'contacts' AND c.contact_id IS NOT NULL))
      ))
      AND (p.username ILIKE '%' || _q || '%' OR coalesce(p.full_name, '') ILIKE '%' || _q || '%')
    ORDER BY (lower(p.username) = lower(_q)) DESC, p.username
    LIMIT least(greatest(coalesce(_limit, 20), 1), 50);
END;
$function$;
REVOKE ALL ON FUNCTION public.search_cube_users(TEXT, INTEGER) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.search_cube_users(TEXT, INTEGER) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.send_contact_request(_recipient_id UUID)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE
  _uid UUID := auth.uid();
  _id UUID;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF _recipient_id IS NULL OR _recipient_id = _uid THEN RAISE EXCEPTION 'Invalid recipient'; END IF;
  IF EXISTS (SELECT 1 FROM public.user_blocks b WHERE (b.blocker_id = _uid AND b.blocked_id = _recipient_id) OR (b.blocker_id = _recipient_id AND b.blocked_id = _uid)) THEN
    RAISE EXCEPTION 'Contact request unavailable';
  END IF;
  IF EXISTS (SELECT 1 FROM public.contacts WHERE user_id = _uid AND contact_id = _recipient_id) THEN
    RAISE EXCEPTION 'Already in contacts';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_privacy_settings WHERE user_id = _recipient_id AND contact_requests = 'nobody') THEN
    RAISE EXCEPTION 'User does not accept contact requests';
  END IF;
  INSERT INTO public.contact_requests (sender_id, recipient_id) VALUES (_uid, _recipient_id)
  ON CONFLICT DO NOTHING RETURNING id INTO _id;
  IF _id IS NULL THEN
    SELECT id INTO _id FROM public.contact_requests WHERE sender_id = _uid AND recipient_id = _recipient_id AND status = 'pending';
  END IF;
  IF _id IS NULL THEN RAISE EXCEPTION 'A previous request was declined'; END IF;
  RETURN _id;
END;
$function$;
REVOKE ALL ON FUNCTION public.send_contact_request(UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.send_contact_request(UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.respond_contact_request(_request_id UUID, _accept BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE
  _uid UUID := auth.uid();
  _sender UUID;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  UPDATE public.contact_requests SET status = CASE WHEN _accept THEN 'accepted' ELSE 'declined' END, responded_at = now()
  WHERE id = _request_id AND recipient_id = _uid AND status = 'pending'
  RETURNING sender_id INTO _sender;
  IF _sender IS NULL THEN RAISE EXCEPTION 'Request not found or already answered'; END IF;
  IF _accept THEN
    INSERT INTO public.contacts (user_id, contact_id) VALUES (_uid, _sender), (_sender, _uid) ON CONFLICT DO NOTHING;
  END IF;
END;
$function$;
REVOKE ALL ON FUNCTION public.respond_contact_request(UUID, BOOLEAN) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.respond_contact_request(UUID, BOOLEAN) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.block_cube_user(_blocked_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF _blocked_id IS NULL OR _blocked_id = _uid THEN RAISE EXCEPTION 'Invalid user'; END IF;
  INSERT INTO public.user_blocks (blocker_id, blocked_id) VALUES (_uid, _blocked_id) ON CONFLICT DO NOTHING;
  DELETE FROM public.contacts WHERE (user_id = _uid AND contact_id = _blocked_id) OR (user_id = _blocked_id AND contact_id = _uid);
  DELETE FROM public.contact_requests WHERE status = 'pending' AND ((sender_id = _uid AND recipient_id = _blocked_id) OR (sender_id = _blocked_id AND recipient_id = _uid));
END;
$function$;
REVOKE ALL ON FUNCTION public.block_cube_user(UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.block_cube_user(UUID) TO authenticated, service_role;

INSERT INTO public.user_privacy_settings (user_id)
SELECT p.id FROM public.profiles p ON CONFLICT (user_id) DO NOTHING;
