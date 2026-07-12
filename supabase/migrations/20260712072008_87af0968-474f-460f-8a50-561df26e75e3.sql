CREATE TABLE public.debt_payments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  debt_id UUID NOT NULL REFERENCES public.shared_debts(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL CHECK (amount > 0),
  comment TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  confirmed_at TIMESTAMPTZ
);

CREATE INDEX idx_debt_payments_debt ON public.debt_payments(debt_id);
CREATE INDEX idx_debt_payments_status ON public.debt_payments(status);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.debt_payments TO authenticated;
GRANT ALL ON public.debt_payments TO service_role;

ALTER TABLE public.debt_payments ENABLE ROW LEVEL SECURITY;

-- Participants (creditor or debtor) can view payments for their debts
CREATE POLICY "Participants can view payments" ON public.debt_payments
FOR SELECT TO authenticated USING (
  EXISTS (
    SELECT 1 FROM public.shared_debts sd
    WHERE sd.id = debt_payments.debt_id
      AND (sd.creditor_user_id = auth.uid() OR sd.debtor_user_id = auth.uid())
  )
);

-- Debtor can insert pending payments for their own debt
CREATE POLICY "Debtor can create pending payment" ON public.debt_payments
FOR INSERT TO authenticated WITH CHECK (
  status = 'pending'
  AND EXISTS (
    SELECT 1 FROM public.shared_debts sd
    WHERE sd.id = debt_payments.debt_id
      AND sd.debtor_user_id = auth.uid()
      AND sd.status = 'active'
  )
);

-- Creditor can update status (confirm/reject) via app; edge function uses service role
CREATE POLICY "Creditor can update payment" ON public.debt_payments
FOR UPDATE TO authenticated USING (
  EXISTS (
    SELECT 1 FROM public.shared_debts sd
    WHERE sd.id = debt_payments.debt_id
      AND sd.creditor_user_id = auth.uid()
  )
) WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.shared_debts sd
    WHERE sd.id = debt_payments.debt_id
      AND sd.creditor_user_id = auth.uid()
  )
);