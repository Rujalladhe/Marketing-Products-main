-- Phase 2.6: structured brief email auto-sent when a deal flips to AGREED.
-- Stamps `briefed_at` so we never double-send. After the brief lands, the deal
-- moves AGREED -> BRIEFED.

alter table public.creator_deals
  add column if not exists briefed_at timestamptz,
  add column if not exists brief_doc jsonb;

-- Helpful index for cron-style "needs briefing" lookups (if we ever batch them).
create index if not exists creator_deals_needs_brief_idx
  on public.creator_deals (status)
  where status = 'AGREED' and briefed_at is null;
