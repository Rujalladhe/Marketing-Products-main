-- Phase 4.1: post-approval "go live" notification email.
-- When an image submission is APPROVED, Charlie emails the creator and asks
-- them to publish it on their socials. The invoice/payment slip is held back
-- until the deal flips to LIVE — never before. Idempotency via go_live_sent_at.

alter table public.creator_deals
  add column if not exists go_live_sent_at timestamptz,
  add column if not exists live_at timestamptz;

-- Useful for spotting deals that are approved but not yet promoted.
create index if not exists creator_deals_awaiting_live_idx
  on public.creator_deals (status)
  where status = 'APPROVED' and go_live_sent_at is not null;
