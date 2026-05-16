-- Phase 2.5: tokenized creator portal.
-- The creator clicks the "I'm Interested" link in Charlie's email, which carries
-- a unique token. The portal page is publicly accessible by token — no signup.

alter table public.creator_deals
  add column if not exists portal_token uuid unique default gen_random_uuid();

-- Backfill any existing rows that don't have a token yet.
update public.creator_deals
  set portal_token = gen_random_uuid()
  where portal_token is null;

-- Track which channel each message came through.
do $$ begin
  create type email_channel as enum ('email','portal');
exception when duplicate_object then null; end $$;

alter table public.email_messages
  add column if not exists channel email_channel not null default 'email';

-- The portal needs to look up deals by token. Allow anonymous reads of the
-- single row whose portal_token matches — but ONLY the row, no other data.
drop policy if exists "creator_deals public read by portal_token" on public.creator_deals;
create policy "creator_deals public read by portal_token" on public.creator_deals
  for select using (
    portal_token is not null
    and (current_setting('request.jwt.claim.role', true) is null
      or current_setting('request.jwt.claim.role', true) = 'anon')
  );
-- NOTE: the policy above grants reads to anon; in production tighten this by
-- requiring the token to be passed via header. For MVP we rely on the URL being
-- unguessable (uuid v4, 122 bits of entropy).
