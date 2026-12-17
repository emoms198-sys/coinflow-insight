CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own roles" ON public.user_roles FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE TABLE public.ai_plan_limits (
  plan text PRIMARY KEY,
  per_minute integer NOT NULL CHECK (per_minute > 0),
  per_day integer NOT NULL CHECK (per_day > 0),
  max_concurrent integer NOT NULL CHECK (max_concurrent > 0),
  max_model_calls integer NOT NULL CHECK (max_model_calls BETWEEN 1 AND 30),
  max_tool_calls integer NOT NULL CHECK (max_tool_calls BETWEEN 1 AND 100),
  voice_per_day integer NOT NULL CHECK (voice_per_day >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.ai_plan_limits TO authenticated;
GRANT ALL ON public.ai_plan_limits TO service_role;
ALTER TABLE public.ai_plan_limits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in read plan limits" ON public.ai_plan_limits FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins add plan limits" ON public.ai_plan_limits FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins change plan limits" ON public.ai_plan_limits FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
INSERT INTO public.ai_plan_limits (plan, per_minute, per_day, max_concurrent, max_model_calls, max_tool_calls, voice_per_day) VALUES
  ('free', 20, 100, 2, 8, 24, 20),
  ('pro', 40, 500, 3, 12, 40, 100);

CREATE TABLE public.ai_budget (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  daily_usd numeric(10,2) NOT NULL CHECK (daily_usd >= 0),
  monthly_usd numeric(10,2) NOT NULL CHECK (monthly_usd >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.ai_budget TO authenticated;
GRANT ALL ON public.ai_budget TO service_role;
ALTER TABLE public.ai_budget ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read budget" ON public.ai_budget FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins change budget" ON public.ai_budget FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
INSERT INTO public.ai_budget (daily_usd, monthly_usd) VALUES (5, 50);

CREATE TABLE public.ai_user_plans (
  user_id uuid PRIMARY KEY,
  plan text NOT NULL REFERENCES public.ai_plan_limits(plan),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_user_plans_plan_idx ON public.ai_user_plans (plan);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_user_plans TO authenticated;
GRANT ALL ON public.ai_user_plans TO service_role;
ALTER TABLE public.ai_user_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own plan or admin" ON public.ai_user_plans FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins add user plan" ON public.ai_user_plans FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins change user plan" ON public.ai_user_plans FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins remove user plan" ON public.ai_user_plans FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.ai_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  request_id uuid,
  kind text NOT NULL CHECK (kind IN ('chat','transcription')),
  model text NOT NULL,
  input_tokens integer NOT NULL DEFAULT 0,
  output_tokens integer NOT NULL DEFAULT 0,
  cost_usd numeric(12,6) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_usage_user_created_idx ON public.ai_usage (user_id, created_at DESC);
CREATE INDEX ai_usage_created_idx ON public.ai_usage (created_at DESC);
GRANT SELECT ON public.ai_usage TO authenticated;
GRANT ALL ON public.ai_usage TO service_role;
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own usage or admin" ON public.ai_usage FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

CREATE OR REPLACE FUNCTION public.ai_usage_summary(_all boolean DEFAULT false)
RETURNS TABLE(period text, requests bigint, model_calls bigint, input_tokens bigint, output_tokens bigint, cost_usd numeric)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  select p.period,
    count(distinct u.request_id), count(u.id),
    coalesce(sum(u.input_tokens),0)::bigint, coalesce(sum(u.output_tokens),0)::bigint, coalesce(sum(u.cost_usd),0)
  from (values ('day', date_trunc('day', now())), ('month', date_trunc('month', now()))) as p(period, since)
  left join public.ai_usage u on u.created_at >= p.since and (_all or u.user_id = (select auth.uid()))
  group by p.period
$$;
REVOKE EXECUTE ON FUNCTION public.ai_usage_summary(boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.ai_usage_summary(boolean) TO authenticated, service_role;

DROP POLICY "Own ai requests insert" ON public.ai_requests;
DROP POLICY "Own ai requests update" ON public.ai_requests;
REVOKE INSERT, UPDATE ON public.ai_requests FROM authenticated;
CREATE INDEX ai_requests_created_idx ON public.ai_requests (created_at DESC);

ALTER TABLE public.ai_settings ADD COLUMN server_transcription boolean NOT NULL DEFAULT true;