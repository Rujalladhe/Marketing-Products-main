-- Phase 2.7: invoice email auto-sent alongside the brief when a deal flips to
-- AGREED (paid campaigns only). Stamps `invoiced_at` so we never double-send.
-- `invoice_number` is the human-facing reference shown on the invoice.

alter table public.creator_deals
  add column if not exists invoiced_at timestamptz,
  add column if not exists invoice_number text,
  add column if not exists invoice_doc jsonb;

create index if not exists creator_deals_needs_invoice_idx
  on public.creator_deals (status)
  where status = 'AGREED' and invoiced_at is null;
