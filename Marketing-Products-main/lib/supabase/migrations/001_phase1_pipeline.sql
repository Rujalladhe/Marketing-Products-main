-- Phase 1: Creator CRM + Pipeline
-- Run this in the Supabase SQL editor.

-- ============================================
-- ENUMS
-- ============================================
do $$ begin
  create type creator_deal_status as enum (
    'SOURCED','CONTACTED','NEGOTIATING','AGREED','BRIEFED',
    'CONTENT_SUBMITTED','APPROVED','LIVE','PAID','REPORTING',
    'DECLINED','GHOSTED'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type campaign_kind as enum ('PAID','GIFTING');
exception when duplicate_object then null; end $$;

do $$ begin
  create type campaign_status as enum ('DRAFT','LIVE','PAUSED','COMPLETED');
exception when duplicate_object then null; end $$;

do $$ begin
  create type email_direction as enum ('IN','OUT');
exception when duplicate_object then null; end $$;

do $$ begin
  create type email_thread_status as enum ('OPEN','CLOSED','BOUNCED');
exception when duplicate_object then null; end $$;

do $$ begin
  create type email_intent as enum (
    'INTERESTED','RATE_TOO_LOW','QUESTION','DECLINED','GHOST','ACCEPT','OTHER'
  );
exception when duplicate_object then null; end $$;

-- ============================================
-- campaigns
-- ============================================
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name text not null,
  type campaign_kind not null default 'PAID',
  budget_usd numeric(12,2) not null default 0,
  target_creator_count int not null default 0,
  status campaign_status not null default 'DRAFT',
  created_at timestamptz not null default now()
);

create index if not exists campaigns_user_idx on public.campaigns(user_id);
create index if not exists campaigns_product_idx on public.campaigns(product_id);

-- ============================================
-- creator_deals
-- ============================================
create table if not exists public.creator_deals (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  influencer_id uuid not null references public.influencers(id) on delete cascade,
  status creator_deal_status not null default 'SOURCED',
  agreed_rate_usd numeric(12,2),
  negotiated_at timestamptz,
  contract_signed_at timestamptz,
  content_due_at timestamptz,
  paid_at timestamptz,
  revenue_attributed_usd numeric(12,2) not null default 0,
  discount_code text,
  utm_link text,
  signature_meta jsonb,
  content_urls jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  unique (campaign_id, influencer_id)
);

create index if not exists creator_deals_campaign_idx on public.creator_deals(campaign_id);
create index if not exists creator_deals_status_idx on public.creator_deals(status);
create index if not exists creator_deals_influencer_idx on public.creator_deals(influencer_id);

-- ============================================
-- email_threads
-- ============================================
create table if not exists public.email_threads (
  id uuid primary key default gen_random_uuid(),
  creator_deal_id uuid not null references public.creator_deals(id) on delete cascade,
  subject text,
  status email_thread_status not null default 'OPEN',
  last_message_at timestamptz,
  last_message_direction email_direction,
  next_followup_at timestamptz,
  followup_count int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists email_threads_deal_idx on public.email_threads(creator_deal_id);
create index if not exists email_threads_followup_idx on public.email_threads(next_followup_at) where status = 'OPEN';

-- ============================================
-- email_messages
-- ============================================
create table if not exists public.email_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.email_threads(id) on delete cascade,
  direction email_direction not null,
  from_addr text not null,
  to_addr text not null,
  subject text,
  body_text text,
  body_html text,
  sent_at timestamptz,
  received_at timestamptz,
  classified_intent email_intent,
  created_at timestamptz not null default now()
);

create index if not exists email_messages_thread_idx on public.email_messages(thread_id);

-- ============================================
-- RLS
-- ============================================
alter table public.campaigns enable row level security;
alter table public.creator_deals enable row level security;
alter table public.email_threads enable row level security;
alter table public.email_messages enable row level security;

drop policy if exists "campaigns owner all" on public.campaigns;
create policy "campaigns owner all" on public.campaigns
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "creator_deals via campaign owner" on public.creator_deals;
create policy "creator_deals via campaign owner" on public.creator_deals
  for all using (
    exists (select 1 from public.campaigns c
      where c.id = creator_deals.campaign_id and c.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.campaigns c
      where c.id = creator_deals.campaign_id and c.user_id = auth.uid())
  );

drop policy if exists "email_threads via deal owner" on public.email_threads;
create policy "email_threads via deal owner" on public.email_threads
  for all using (
    exists (
      select 1 from public.creator_deals d
      join public.campaigns c on c.id = d.campaign_id
      where d.id = email_threads.creator_deal_id and c.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.creator_deals d
      join public.campaigns c on c.id = d.campaign_id
      where d.id = email_threads.creator_deal_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "email_messages via thread owner" on public.email_messages;
create policy "email_messages via thread owner" on public.email_messages
  for all using (
    exists (
      select 1 from public.email_threads t
      join public.creator_deals d on d.id = t.creator_deal_id
      join public.campaigns c on c.id = d.campaign_id
      where t.id = email_messages.thread_id and c.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.email_threads t
      join public.creator_deals d on d.id = t.creator_deal_id
      join public.campaigns c on c.id = d.campaign_id
      where t.id = email_messages.thread_id and c.user_id = auth.uid()
    )
  );
