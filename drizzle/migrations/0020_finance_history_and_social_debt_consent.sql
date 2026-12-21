
ALTER TABLE public.goals ADD COLUMN IF NOT EXISTS archived_at timestamptz;

CREATE TABLE public.finance_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  debt_id uuid REFERENCES public.debts(id) ON DELETE CASCADE,
  goal_id uuid REFERENCES public.goals(id) ON DELETE CASCADE,
  amount numeric NOT NULL CHECK (amount > 0),
  client_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT finance_payments_one_target CHECK ((debt_id IS NOT NULL) <> (goal_id IS NOT NULL)),
  CONSTRAINT finance_payments_once UNIQUE (user_id, client_id)
);
CREATE INDEX finance_payments_debt_idx ON public.finance_payments (debt_id, created_at DESC);
CREATE INDEX finance_payments_goal_idx ON public.finance_payments (goal_id, created_at DESC);
ALTER TABLE public.finance_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.finance_payments FROM anon, authenticated;
GRANT SELECT ON public.finance_payments TO authenticated;
CREATE POLICY "Owner reads own payment history" ON public.finance_payments FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.record_finance_payment(_kind text, _target_id uuid, _amount numeric, _client_id uuid)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _total numeric; _paid numeric; _applied numeric;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF _amount IS NULL OR _amount <= 0 THEN RAISE EXCEPTION 'Amount must be positive'; END IF;
  IF _kind NOT IN ('debt', 'goal') THEN RAISE EXCEPTION 'Unknown kind'; END IF;

  IF _kind = 'debt' THEN
    SELECT COALESCE(total_amount, amount), COALESCE(paid_amount, 0) INTO _total, _paid
      FROM public.debts WHERE id = _target_id AND user_id = _uid FOR UPDATE;
  ELSE
    SELECT target_amount, COALESCE(current_amount, 0) INTO _total, _paid
      FROM public.goals WHERE id = _target_id AND user_id = _uid FOR UPDATE;
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'Record not found'; END IF;

  -- The same tap sent twice is counted once.
  IF EXISTS (SELECT 1 FROM public.finance_payments WHERE user_id = _uid AND client_id = _client_id) THEN
    RETURN _paid;
  END IF;

  _applied := LEAST(_amount, _total - _paid);
  IF _applied <= 0 THEN RAISE EXCEPTION 'Nothing left to pay'; END IF;

  INSERT INTO public.finance_payments (user_id, debt_id, goal_id, amount, client_id)
  VALUES (_uid, CASE WHEN _kind = 'debt' THEN _target_id END, CASE WHEN _kind = 'goal' THEN _target_id END, _applied, _client_id);

  IF _kind = 'debt' THEN
    UPDATE public.debts SET paid_amount = _paid + _applied WHERE id = _target_id;
  ELSE
    UPDATE public.goals SET current_amount = _paid + _applied, is_completed = (_paid + _applied >= _total) WHERE id = _target_id;
  END IF;
  RETURN _paid + _applied;
END $$;
REVOKE ALL ON FUNCTION public.record_finance_payment(text, uuid, numeric, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_finance_payment(text, uuid, numeric, uuid) TO authenticated;

-- ===== Social debts: consent and protected terms =====
ALTER TABLE public.shared_debts ADD COLUMN IF NOT EXISTS pending_debtor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.shared_debts ADD COLUMN IF NOT EXISTS pending_terms jsonb;

CREATE POLICY "Invited user can view the proposed debt" ON public.shared_debts FOR SELECT TO authenticated
  USING (auth.uid() = pending_debtor_id);

CREATE OR REPLACE FUNCTION public.guard_shared_debt() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL OR COALESCE(current_setting('cube.shared_debt_rpc', true), '') = '1' THEN RETURN NEW; END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.creditor_user_id <> _uid OR NEW.debtor_user_id IS NOT NULL OR NEW.pending_debtor_id IS NOT NULL
       OR NEW.pending_terms IS NOT NULL OR COALESCE(NEW.paid_amount, 0) <> 0 OR NEW.status <> 'active' OR NEW.amount <= 0 THEN
      RAISE EXCEPTION 'A social debt starts unconfirmed and unpaid';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.creditor_user_id IS DISTINCT FROM OLD.creditor_user_id OR NEW.debtor_user_id IS DISTINCT FROM OLD.debtor_user_id
     OR NEW.pending_debtor_id IS DISTINCT FROM OLD.pending_debtor_id OR NEW.pending_terms IS DISTINCT FROM OLD.pending_terms THEN
    RAISE EXCEPTION 'Participants and proposed terms change only with consent';
  END IF;

  IF _uid = OLD.creditor_user_id THEN
    IF OLD.debtor_user_id IS NOT NULL AND (NEW.amount IS DISTINCT FROM OLD.amount OR NEW.description IS DISTINCT FROM OLD.description
       OR NEW.deadline IS DISTINCT FROM OLD.deadline) THEN
      RAISE EXCEPTION 'Changed terms need the other side to confirm';
    END IF;
    IF NEW.amount <= 0 OR COALESCE(NEW.paid_amount, 0) < 0 OR COALESCE(NEW.paid_amount, 0) > NEW.amount THEN
      RAISE EXCEPTION 'Invalid amounts';
    END IF;
    RETURN NEW;
  END IF;

  -- The debtor may only report that the debt is repaid.
  IF NEW.amount IS DISTINCT FROM OLD.amount OR NEW.paid_amount IS DISTINCT FROM OLD.paid_amount OR NEW.description IS DISTINCT FROM OLD.description
     OR NEW.deadline IS DISTINCT FROM OLD.deadline OR NEW.invite_token IS DISTINCT FROM OLD.invite_token
     OR NEW.invite_expires_at IS DISTINCT FROM OLD.invite_expires_at OR NEW.closed_at IS DISTINCT FROM OLD.closed_at
     OR NEW.creditor_debt_id IS DISTINCT FROM OLD.creditor_debt_id OR NEW.debtor_debt_id IS DISTINCT FROM OLD.debtor_debt_id
     OR NOT (NEW.status = OLD.status OR (OLD.status = 'active' AND NEW.status = 'pending_confirmation')) THEN
    RAISE EXCEPTION 'Only the creditor can change this debt';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_shared_debt BEFORE INSERT OR UPDATE ON public.shared_debts FOR EACH ROW EXECUTE FUNCTION public.guard_shared_debt();

CREATE OR REPLACE FUNCTION public.accept_shared_debt(_token uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _sd_id uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  PERFORM set_config('cube.shared_debt_rpc', '1', true);
  UPDATE public.shared_debts
    SET debtor_user_id = _uid, pending_debtor_id = NULL, updated_at = now()
    WHERE invite_token = _token AND status = 'active' AND debtor_user_id IS NULL
      AND (invite_expires_at IS NULL OR invite_expires_at > now()) AND creditor_user_id <> _uid
    RETURNING id INTO _sd_id;
  PERFORM set_config('cube.shared_debt_rpc', '', true);
  IF _sd_id IS NULL THEN RAISE EXCEPTION 'Invite invalid or expired'; END IF;
  RETURN _sd_id;
END $$;

CREATE OR REPLACE FUNCTION public.create_shared_debt_for_user(_target_id uuid, _amount numeric, _description text, _deadline date)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _id uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF _target_id IS NULL OR _target_id = _uid THEN RAISE EXCEPTION 'Choose another person'; END IF;
  IF _amount IS NULL OR _amount <= 0 THEN RAISE EXCEPTION 'Amount must be positive'; END IF;
  IF length(btrim(COALESCE(_description, ''))) = 0 OR length(_description) > 300 THEN RAISE EXCEPTION 'Description is required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = _target_id) THEN RAISE EXCEPTION 'User not found'; END IF;
  IF EXISTS (SELECT 1 FROM public.user_blocks WHERE (blocker_id = _uid AND blocked_id = _target_id) OR (blocker_id = _target_id AND blocked_id = _uid)) THEN
    RAISE EXCEPTION 'This person is not available';
  END IF;
  IF (SELECT count(*) FROM public.shared_debts WHERE creditor_user_id = _uid AND pending_debtor_id = _target_id AND debtor_user_id IS NULL AND status = 'active') >= 5 THEN
    RAISE EXCEPTION 'Too many unanswered proposals for this person';
  END IF;
  PERFORM set_config('cube.shared_debt_rpc', '1', true);
  INSERT INTO public.shared_debts (creditor_user_id, amount, description, deadline, status, invite_token, invite_expires_at, pending_debtor_id)
  VALUES (_uid, _amount, btrim(_description), _deadline, 'active', NULL, NULL, _target_id) RETURNING id INTO _id;
  PERFORM set_config('cube.shared_debt_rpc', '', true);
  RETURN _id;
END $$;

CREATE OR REPLACE FUNCTION public.respond_shared_debt_invite(_debt_id uuid, _accept boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _row public.shared_debts;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO _row FROM public.shared_debts WHERE id = _debt_id FOR UPDATE;
  IF NOT FOUND OR _row.pending_debtor_id IS DISTINCT FROM _uid OR _row.debtor_user_id IS NOT NULL OR _row.status <> 'active' THEN
    RAISE EXCEPTION 'Proposal is no longer available';
  END IF;
  PERFORM set_config('cube.shared_debt_rpc', '1', true);
  IF _accept THEN
    UPDATE public.shared_debts SET debtor_user_id = _uid, pending_debtor_id = NULL WHERE id = _debt_id;
  ELSE
    UPDATE public.shared_debts SET status = 'revoked', closed_at = now(), pending_debtor_id = NULL WHERE id = _debt_id;
  END IF;
  PERFORM set_config('cube.shared_debt_rpc', '', true);
END $$;

CREATE OR REPLACE FUNCTION public.propose_shared_debt_terms(_debt_id uuid, _amount numeric, _description text, _deadline date)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _row public.shared_debts; _result text;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO _row FROM public.shared_debts WHERE id = _debt_id FOR UPDATE;
  IF NOT FOUND OR _row.creditor_user_id <> _uid THEN RAISE EXCEPTION 'Only the creditor can change the terms'; END IF;
  IF _row.status <> 'active' THEN RAISE EXCEPTION 'This debt can no longer be changed'; END IF;
  IF _amount IS NULL OR _amount <= 0 OR _amount < COALESCE(_row.paid_amount, 0) THEN RAISE EXCEPTION 'Amount cannot be below what is already repaid'; END IF;
  IF length(btrim(COALESCE(_description, ''))) = 0 OR length(_description) > 300 THEN RAISE EXCEPTION 'Description is required'; END IF;
  PERFORM set_config('cube.shared_debt_rpc', '1', true);
  IF _row.debtor_user_id IS NULL THEN
    UPDATE public.shared_debts SET amount = _amount, description = btrim(_description), deadline = _deadline, pending_terms = NULL WHERE id = _debt_id;
    _result := 'applied';
  ELSIF _amount = _row.amount AND btrim(_description) = _row.description AND _deadline IS NOT DISTINCT FROM _row.deadline THEN
    UPDATE public.shared_debts SET pending_terms = NULL WHERE id = _debt_id;
    _result := 'unchanged';
  ELSE
    UPDATE public.shared_debts SET pending_terms = jsonb_build_object('amount', _amount, 'description', btrim(_description), 'deadline', _deadline) WHERE id = _debt_id;
    _result := 'proposed';
  END IF;
  PERFORM set_config('cube.shared_debt_rpc', '', true);
  RETURN _result;
END $$;

CREATE OR REPLACE FUNCTION public.respond_shared_debt_terms(_debt_id uuid, _accept boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _row public.shared_debts;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO _row FROM public.shared_debts WHERE id = _debt_id FOR UPDATE;
  IF NOT FOUND OR _row.pending_terms IS NULL THEN RAISE EXCEPTION 'Nothing to confirm'; END IF;
  -- The debtor answers; the creditor may only withdraw the proposal.
  IF NOT (_uid = _row.debtor_user_id OR (_uid = _row.creditor_user_id AND NOT _accept)) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  PERFORM set_config('cube.shared_debt_rpc', '1', true);
  IF _accept AND _row.status = 'active' AND (_row.pending_terms->>'amount')::numeric >= COALESCE(_row.paid_amount, 0) THEN
    UPDATE public.shared_debts SET amount = (_row.pending_terms->>'amount')::numeric, description = _row.pending_terms->>'description',
      deadline = NULLIF(_row.pending_terms->>'deadline', '')::date, pending_terms = NULL WHERE id = _debt_id;
  ELSE
    UPDATE public.shared_debts SET pending_terms = NULL WHERE id = _debt_id;
  END IF;
  PERFORM set_config('cube.shared_debt_rpc', '', true);
END $$;

CREATE OR REPLACE FUNCTION public.resolve_shared_debt_payment(_payment_id uuid, _accept boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _pay public.debt_payments; _debt public.shared_debts; _applied numeric; _closed boolean := false;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO _pay FROM public.debt_payments WHERE id = _payment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment not found'; END IF;
  SELECT * INTO _debt FROM public.shared_debts WHERE id = _pay.debt_id FOR UPDATE;
  IF _debt.creditor_user_id <> _uid THEN RAISE EXCEPTION 'Only the creditor confirms payments'; END IF;
  IF _pay.status <> 'pending' THEN RAISE EXCEPTION 'This payment is already answered'; END IF;
  IF NOT _accept THEN
    UPDATE public.debt_payments SET status = 'rejected', confirmed_at = now() WHERE id = _payment_id;
    RETURN false;
  END IF;
  IF _debt.status NOT IN ('active', 'pending_confirmation') THEN RAISE EXCEPTION 'This debt is closed'; END IF;
  _applied := LEAST(_pay.amount, _debt.amount - COALESCE(_debt.paid_amount, 0));
  _closed := COALESCE(_debt.paid_amount, 0) + _applied >= _debt.amount;
  UPDATE public.debt_payments SET status = 'confirmed', confirmed_at = now() WHERE id = _payment_id;
  PERFORM set_config('cube.shared_debt_rpc', '1', true);
  UPDATE public.shared_debts SET paid_amount = COALESCE(paid_amount, 0) + GREATEST(_applied, 0),
    status = CASE WHEN _closed THEN 'completed' ELSE status END,
    closed_at = CASE WHEN _closed THEN now() ELSE closed_at END
  WHERE id = _debt.id;
  PERFORM set_config('cube.shared_debt_rpc', '', true);
  RETURN _closed;
END $$;

REVOKE ALL ON FUNCTION public.create_shared_debt_for_user(uuid, numeric, text, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.respond_shared_debt_invite(uuid, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.propose_shared_debt_terms(uuid, numeric, text, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.respond_shared_debt_terms(uuid, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.resolve_shared_debt_payment(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_shared_debt_for_user(uuid, numeric, text, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_shared_debt_invite(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.propose_shared_debt_terms(uuid, numeric, text, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_shared_debt_terms(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_shared_debt_payment(uuid, boolean) TO authenticated;
