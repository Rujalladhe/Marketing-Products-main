-- Phase 2: store Resend message ids + provider so we can thread inbound replies.
-- Run this in the Supabase SQL editor after 001.

alter table public.email_messages
  add column if not exists provider text,
  add column if not exists provider_message_id text;

create index if not exists email_messages_provider_id_idx
  on public.email_messages (provider_message_id) where provider_message_id is not null;

-- Optional: outbound thread routing alias used in Reply-To.
-- We don't need a column for it (it's derived from thread.id at send time).
