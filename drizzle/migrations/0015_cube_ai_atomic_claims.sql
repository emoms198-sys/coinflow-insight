CREATE OR REPLACE FUNCTION public.ai_claim_request(_user_id uuid, _request_id uuid, _per_minute integer, _per_day integer, _max_concurrent integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _running integer; _day integer; _minute integer; _at timestamptz;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(_user_id::text, 42));
  IF EXISTS (SELECT 1 FROM ai_requests WHERE user_id = _user_id AND request_id = _request_id) THEN
    RETURN jsonb_build_object('ok', false, 'scope', 'duplicate');
  END IF;
  SELECT count(*) INTO _running FROM ai_requests WHERE user_id = _user_id AND status = 'running' AND created_at > now() - interval '3 minutes';
  IF _running >= _max_concurrent THEN
    SELECT created_at INTO _at FROM ai_requests WHERE user_id = _user_id AND status = 'running' AND created_at > now() - interval '3 minutes'
      ORDER BY created_at OFFSET _running - _max_concurrent LIMIT 1;
    RETURN jsonb_build_object('ok', false, 'scope', 'concurrent', 'retry_at', _at + interval '3 minutes');
  END IF;
  SELECT count(*) INTO _day FROM ai_requests WHERE user_id = _user_id AND created_at > now() - interval '24 hours';
  IF _day >= _per_day THEN
    SELECT created_at INTO _at FROM ai_requests WHERE user_id = _user_id AND created_at > now() - interval '24 hours'
      ORDER BY created_at OFFSET _day - _per_day LIMIT 1;
    RETURN jsonb_build_object('ok', false, 'scope', 'day', 'retry_at', _at + interval '24 hours');
  END IF;
  SELECT count(*) INTO _minute FROM ai_requests WHERE user_id = _user_id AND created_at > now() - interval '1 minute';
  IF _minute >= _per_minute THEN
    SELECT created_at INTO _at FROM ai_requests WHERE user_id = _user_id AND created_at > now() - interval '1 minute'
      ORDER BY created_at OFFSET _minute - _per_minute LIMIT 1;
    RETURN jsonb_build_object('ok', false, 'scope', 'minute', 'retry_at', _at + interval '1 minute');
  END IF;
  INSERT INTO ai_requests (user_id, request_id) VALUES (_user_id, _request_id);
  RETURN jsonb_build_object('ok', true);
END $$;
REVOKE EXECUTE ON FUNCTION public.ai_claim_request(uuid, uuid, integer, integer, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_claim_request(uuid, uuid, integer, integer, integer) TO service_role;

CREATE OR REPLACE FUNCTION public.ai_claim_voice(_user_id uuid, _per_day integer, _cost_usd numeric)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _used integer; _at timestamptz; _id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(_user_id::text, 43));
  IF _per_day <= 0 THEN
    RETURN jsonb_build_object('ok', false, 'scope', 'off');
  END IF;
  SELECT count(*) INTO _used FROM ai_usage WHERE user_id = _user_id AND kind = 'transcription' AND created_at > now() - interval '24 hours';
  IF _used >= _per_day THEN
    SELECT created_at INTO _at FROM ai_usage WHERE user_id = _user_id AND kind = 'transcription' AND created_at > now() - interval '24 hours'
      ORDER BY created_at OFFSET _used - _per_day LIMIT 1;
    RETURN jsonb_build_object('ok', false, 'scope', 'voice', 'retry_at', _at + interval '24 hours');
  END IF;
  INSERT INTO ai_usage (user_id, kind, model, cost_usd) VALUES (_user_id, 'transcription', 'openai/gpt-transcribe', _cost_usd) RETURNING id INTO _id;
  RETURN jsonb_build_object('ok', true, 'id', _id);
END $$;
REVOKE EXECUTE ON FUNCTION public.ai_claim_voice(uuid, integer, numeric) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_claim_voice(uuid, integer, numeric) TO service_role;