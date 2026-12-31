-- Loans (car, student, other): a fourth kind in cards, with a balance and rate like a card but a fixed payment. Run after money-in.sql.
alter table public.cards drop constraint cards_kind_check, add constraint cards_kind_check check (kind in ('card','bill','sub','loan')),
  add column loan_type text check (loan_type in ('car','student','other')),
  add constraint cards_loan_type_only check ((kind='loan') = (loan_type is not null));
grant insert(loan_type), update(loan_type) on public.cards to authenticated;
