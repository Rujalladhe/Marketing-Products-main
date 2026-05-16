-- Phase 4 (MVP slice): AI-moderated content submissions from creators.
-- The creator opens their tokenized portal, uploads an image, the AI moderates,
-- the verdict is persisted. APPROVE auto-advances the deal status.

do $$ begin
  create type submission_verdict as enum ('APPROVE','REVIEW','REJECT');
exception when duplicate_object then null; end $$;

create table if not exists public.content_submissions (
  id uuid primary key default gen_random_uuid(),
  creator_deal_id uuid not null references public.creator_deals(id) on delete cascade,
  -- image_url holds either a public URL or a base64 data URI (MVP keeps it
  -- inline so we don't need Supabase Storage wired up yet).
  image_url text not null,
  verdict submission_verdict not null,
  moderation_result jsonb not null,
  ad_readiness_score numeric(4,1),
  image_quality_score numeric(4,1),
  unsafe_flagged boolean not null default false,
  rejection_reasons jsonb,
  created_at timestamptz not null default now()
);

create index if not exists content_submissions_deal_idx
  on public.content_submissions(creator_deal_id);
create index if not exists content_submissions_verdict_idx
  on public.content_submissions(verdict);

-- Cache the latest verdict on the deal for cheap kanban-card reads.
alter table public.creator_deals
  add column if not exists last_submission_verdict submission_verdict,
  add column if not exists last_submission_at timestamptz;

-- ============================================
-- RLS
-- ============================================
alter table public.content_submissions enable row level security;

-- Brand owner can read/write all submissions on their campaigns' deals.
drop policy if exists "content_submissions via deal owner" on public.content_submissions;
create policy "content_submissions via deal owner" on public.content_submissions
  for all using (
    exists (
      select 1 from public.creator_deals d
      join public.campaigns c on c.id = d.campaign_id
      where d.id = content_submissions.creator_deal_id and c.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.creator_deals d
      join public.campaigns c on c.id = d.campaign_id
      where d.id = content_submissions.creator_deal_id and c.user_id = auth.uid()
    )
  );

-- All writes from the tokenized portal go through the service role, so no
-- anonymous insert policy is needed.
