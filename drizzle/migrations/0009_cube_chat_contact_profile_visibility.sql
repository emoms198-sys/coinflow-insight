DO $block$
DECLARE def text;
BEGIN
 SELECT pg_get_functiondef('public.get_cube_profiles(uuid[])'::regprocedure) INTO def;
 def := replace(def, 'p.id = _uid OR c.contact_id IS NOT NULL OR EXISTS (', 'p.id = _uid OR c.contact_id IS NOT NULL OR EXISTS (SELECT 1 FROM public.contact_requests r WHERE (r.sender_id = _uid AND r.recipient_id = p.id) OR (r.recipient_id = _uid AND r.sender_id = p.id)) OR EXISTS (SELECT 1 FROM public.user_blocks b WHERE b.blocker_id = _uid AND b.blocked_id = p.id) OR EXISTS (');
 EXECUTE def;
 SELECT pg_get_functiondef('public.list_cube_conversations()'::regprocedure) INTO def;
 def := replace(def, 'p.username, p.full_name, p.avatar_url,', 'p.username, p.full_name, CASE WHEN EXISTS (SELECT 1 FROM public.user_privacy_settings s WHERE s.user_id = p.id AND (s.avatar_visibility = ''everyone'' OR (s.avatar_visibility = ''contacts'' AND public.are_cube_contacts(p.id, _uid)))) THEN p.avatar_url ELSE NULL END,');
 EXECUTE def;
END;
$block$;