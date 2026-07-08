-- Shared debts between two Cube users
CREATE TABLE public.shared_debts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creditor_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  debtor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  amount NUMERIC NOT NULL CHECK (amount > 0),
  description TEXT NOT NULL,
  deadline DATE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','pending_confirmation','completed','revoked')),
  invite_token UUID UNIQUE DEFAULT gen_random_uuid(),
  invite_expires_at TIMESTAMPTZ DEFAULT (now() + interval '30 days'),
  creditor_debt_id UUID,
  debtor_debt_id UUID,
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.shared_debts TO authenticated;
GRANT ALL ON public.shared_debts TO service_role;

ALTER TABLE public.shared_debts ENABLE ROW LEVEL SECURITY;

-- Creditors and debtors can view their own shared debts
CREATE POLICY "Users can view own shared debts" ON public.shared_debts
FOR SELECT TO authenticated
USING (auth.uid() = creditor_user_id OR auth.uid() = debtor_user_id);

-- Only creditor can create
CREATE POLICY "Creditor can insert" ON public.shared_debts
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = creditor_user_id);

-- Creditor and debtor can update (status transitions handled in app/edge)
CREATE POLICY "Participants can update" ON public.shared_debts
FOR UPDATE TO authenticated
USING (auth.uid() = creditor_user_id OR auth.uid() = debtor_user_id)
WITH CHECK (auth.uid() = creditor_user_id OR auth.uid() = debtor_user_id);

-- Only creditor can delete
CREATE POLICY "Creditor can delete" ON public.shared_debts
FOR DELETE TO authenticated
USING (auth.uid() = creditor_user_id);

CREATE TRIGGER shared_debts_touch_updated_at
BEFORE UPDATE ON public.shared_debts
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX idx_shared_debts_creditor ON public.shared_debts(creditor_user_id);
CREATE INDEX idx_shared_debts_debtor ON public.shared_debts(debtor_user_id);
CREATE INDEX idx_shared_debts_token ON public.shared_debts(invite_token);

-- Public lookup by invite token (no auth) for the invite landing page
CREATE OR REPLACE FUNCTION public.get_shared_debt_by_token(_token UUID)
RETURNS TABLE (
  id UUID,
  amount NUMERIC,
  description TEXT,
  deadline DATE,
  status TEXT,
  invite_expires_at TIMESTAMPTZ,
  creditor_name TEXT,
  has_debtor BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT sd.id, sd.amount, sd.description, sd.deadline, sd.status, sd.invite_expires_at,
         COALESCE(u.raw_user_meta_data->>'full_name', split_part(u.email, '@', 1), 'Пользователь Cube') AS creditor_name,
         sd.debtor_user_id IS NOT NULL AS has_debtor
  FROM public.shared_debts sd
  JOIN auth.users u ON u.id = sd.creditor_user_id
  WHERE sd.invite_token = _token
    AND sd.status = 'active'
    AND sd.debtor_user_id IS NULL
    AND (sd.invite_expires_at IS NULL OR sd.invite_expires_at > now())
$$;

GRANT EXECUTE ON FUNCTION public.get_shared_debt_by_token(UUID) TO anon, authenticated;

-- Debtor accepts invite (attaches themselves)
CREATE OR REPLACE FUNCTION public.accept_shared_debt(_token UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid UUID := auth.uid();
  _sd_id UUID;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  UPDATE public.shared_debts
    SET debtor_user_id = _uid, updated_at = now()
    WHERE invite_token = _token
      AND status = 'active'
      AND debtor_user_id IS NULL
      AND (invite_expires_at IS NULL OR invite_expires_at > now())
      AND creditor_user_id <> _uid
    RETURNING id INTO _sd_id;

  IF _sd_id IS NULL THEN
    RAISE EXCEPTION 'Invite invalid or expired';
  END IF;

  RETURN _sd_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.accept_shared_debt(UUID) TO authenticated;