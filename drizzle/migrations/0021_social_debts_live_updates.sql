ALTER PUBLICATION supabase_realtime ADD TABLE public.shared_debts;
ALTER PUBLICATION supabase_realtime ADD TABLE public.debt_payments;
DROP POLICY "Invited user can view the proposed debt" ON public.shared_debts;
CREATE POLICY "Invited user can view the proposed debt" ON public.shared_debts FOR SELECT TO authenticated USING ((select auth.uid()) = pending_debtor_id);
DROP POLICY "Owner reads own payment history" ON public.finance_payments;
CREATE POLICY "Owner reads own payment history" ON public.finance_payments FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);