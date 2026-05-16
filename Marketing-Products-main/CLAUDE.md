# CLAUDE.md

This file gives Claude Code the context it needs to extend **InstaMarketer** with autonomous influencer-marketing execution features (Tano.ai-style), at **MVP quality** — not production.

---

## 1. Project Overview

**InstaMarketer** is an AI-powered marketing tool for product sellers. A user adds a product, and the AI builds the entire marketing plan automatically.

**Already built:**
- Auth (email/password, protected routes)
- Products (name, description, URL) analyzed by Groq/Llama
- Strategy page per product: USPs, competitor research (Serper), buyer personas, SWOT, 30/60/90 roadmap
- Campaigns: AI-written emails sent via Mailjet, AI-written social copy
- Influencers: discovered via Apify (Instagram), AI negotiation script generator, follower/engagement display
- Analytics: revenue, ROAS, open rates, network size, AI insights, weekly chart
- AI product images via Pollinations

**Existing stack (inferred — confirm in code):**
- Groq SDK (Llama models)
- Serper API (search)
- Mailjet (outbound email)
- Apify (Instagram scraping)
- Pollinations (image gen)

---

## 2. The Vision — What We're Building Toward

InstaMarketer today is a **content generator**: it helps the marketer do their job.
We are turning it into an **autonomous agent**: it does the job itself.

Concretely: instead of generating a negotiation script for the user to send, an AI agent named **"Charlie"** sends the email itself, parses the creator's reply, negotiates, follows up on a cadence, signs a contract, ships the product, collects the content, pays the creator, and reports attribution back.

Every existing feature should grow a companion that's "AI does this for you, you approve or override" — not just "AI generates this for you."

---

## 3. MVP Rules — READ THIS FIRST

This is a **personal-project MVP**. Bias hard toward shipping, not robustness.

**Do:**
- Hardcode reasonable defaults instead of building settings UIs
- Use the simplest service that works (Resend over SES, Documenso over DocuSign, etc.)
- Skip retries, queues, and rate limiting unless something actually breaks
- Use database polling instead of webhooks where possible
- Use a single shared inbox (`charlie@<userdomain>`) instead of per-user email identities
- Store secrets in `.env`, no secret manager
- Write inline SQL or simple ORM calls, no repository pattern
- Use server actions / API routes directly, no service layer
- One LLM call per decision is fine, no agent orchestration framework needed

**Don't:**
- Build admin panels, audit logs, or analytics dashboards beyond what's already there
- Add tests unless asked
- Handle every edge case — log and move on
- Add multi-tenancy, RBAC, or org/team concepts
- Spend time on Stripe Connect, KYC, or real payouts (track owed amounts, manual payout)
- Implement Instagram/TikTok whitelisting (Spark Codes, partnership ads) — just collect the asset files for now
- Build TikTok creator discovery — Instagram-only for MVP
- Add real-time features (websockets, SSE) — refresh button is fine

**When in doubt, do the dumb version that works in one screen.**

---

## 4. Features to Build (in this order)

### Phase 1 — Creator CRM + Pipeline

Replace the flat influencer list with a stateful pipeline. Every creator the system touches has a status.

**Statuses (enum):** `SOURCED → CONTACTED → NEGOTIATING → AGREED → BRIEFED → CONTENT_SUBMITTED → APPROVED → LIVE → PAID → REPORTING → DECLINED → GHOSTED`

**Add tables (Postgres / whatever DB is in use):**
```
campaigns
  id, user_id, product_id, name, type (PAID | GIFTING), budget_usd,
  target_creator_count, status, created_at

creator_deals
  id, campaign_id, influencer_id, status, agreed_rate_usd,
  negotiated_at, contract_signed_at, content_due_at,
  paid_at, revenue_attributed_usd, discount_code, utm_link

email_threads
  id, creator_deal_id, subject, status,
  last_message_at, last_message_direction (IN | OUT),
  next_followup_at, followup_count

email_messages
  id, thread_id, direction, from_addr, to_addr,
  subject, body_text, body_html, sent_at, received_at,
  classified_intent (INTERESTED | RATE_TOO_LOW | QUESTION | DECLINED | GHOST | ACCEPT | OTHER)
```

**UI:** Single Kanban-style page per campaign, columns = statuses, cards = creators. Click card → drawer with email thread + actions.

---

### Phase 2 — Autonomous Outreach Agent (the hard one)

This is the centerpiece. The agent sends emails, reads replies, decides next action.

**Email infra (MVP choice: Resend):**
- Outbound: Resend SDK (replace Mailjet for this flow, or keep Mailjet — either works)
- Inbound: Resend's inbound webhook OR a Postmark inbound address. Webhook receives raw email JSON → store in `email_messages` → trigger classifier.
- Single shared sending address: `charlie@<your-domain>` with Reply-To threading via `+thread_<id>` plus addressing or a `Message-ID` header lookup.

**Agent loop (one function, no framework needed):**

```
on inbound email:
  1. Match to thread via In-Reply-To header or +thread_id alias
  2. Store message in email_messages
  3. Call Groq with: full thread history + creator_deal context + system prompt
     → return JSON { intent, suggested_reply, suggested_status_change, suggested_rate? }
  4. Update creator_deal.status if suggested
  5. If intent in (INTERESTED, QUESTION, RATE_TOO_LOW): auto-send suggested_reply
  6. If intent == ACCEPT: send contract email (Phase 3), set status AGREED
  7. If intent == DECLINED or GHOST: mark accordingly, stop cadence
```

**Follow-up cadence (cron / scheduled function every hour):**
```
SELECT threads WHERE status=CONTACTED AND last_message_direction=OUT
  AND next_followup_at <= NOW() AND followup_count < 4

For each: send follow-up template, increment followup_count,
  set next_followup_at = NOW() + [3d, 5d, 7d, 10d][followup_count]
```

**System prompt for the classifier** — store in `lib/prompts/charlie.ts`. Include:
- Charlie's identity ("AI agent working on behalf of <brand>")
- Negotiation guardrails (max rate = `creator_deal.campaign.budget_usd / target_creator_count * 1.3`)
- Tone: friendly, concise, transparent about being an AI
- Output: strict JSON only

**MVP simplifications:**
- One shared `charlie@` address for all users (not per-brand). Add brand name in email body/signature.
- No A/B testing of email copy
- No deliverability monitoring
- If classifier returns garbage JSON, log and skip — don't retry

---

### Phase 3 — Contracts (Lightweight)

Skip DocuSign for MVP. Use **email-based acceptance**.

**Flow:**
1. When status hits AGREED, generate a contract PDF (use `pdf-lib` or `@react-pdf/renderer`) with: brand, creator handle, deliverables, agreed rate, usage rights (default: 90 days organic + paid whitelisting), content due date.
2. Email the PDF + a tokenized accept link: `https://app/contract/accept/<token>`
3. Page shows the PDF inline + "I agree, my legal name is: [input]" + button.
4. On submit: stamp `contract_signed_at`, store name + IP + timestamp in `creator_deals.signature_meta` JSONB column.

That's the contract system. Don't overbuild.

---

### Phase 4 — Content Workflow

Tokenized submission, no creator login.

**Flow:**
1. After contract signed, auto-email the creator a brief + a tokenized upload link: `https://app/submit/<token>`.
2. Submission page: shows brief (hook, do's, don'ts, hashtags, examples), accepts video/image upload (use `uploadthing` or S3 presigned URLs — uploadthing is faster to wire up), optional caption field.
3. Brand sees submissions in a queue: approve / request changes (free-text note auto-emailed to creator) / reject.
4. On approve: status → APPROVED. Trigger Phase 5 (payment) + Phase 6 (attribution code).

**Storage:** S3 / Cloudflare R2 / uploadthing. Save URL in `creator_deals.content_urls` (JSONB array).

---

### Phase 5 — Payments (Bookkeeping Only)

**No Stripe Connect for MVP.** Just track what's owed.

- On APPROVED status: create a `payouts` row: `{ creator_deal_id, amount_usd, status: 'OWED', created_at }`.
- Dashboard page: "Payouts" — table of OWED creators with PayPal email / bank details collected during contract acceptance (add to the accept form).
- Mark as paid manually via a button → status `PAID`, stamps `paid_at`.

When you do want real payouts later, swap this for Stripe Connect Express + transfers. Don't build it now.

---

### Phase 6 — Per-Creator Attribution

Two mechanisms, both cheap:

**Discount codes:**
- On APPROVED, generate a unique code: `<CREATOR_HANDLE_UPPER>10` (or random if collision).
- If user has connected Shopify (skip for now — manual entry in admin), call Shopify Admin API to create the discount. Otherwise show the brand the code to create manually.
- Store on `creator_deals.discount_code`.

**UTM links:**
- Generate `https://<product_url>?utm_source=influencer&utm_medium=<platform>&utm_campaign=<campaign_id>&utm_content=<creator_id>`
- Store on `creator_deals.utm_link`.
- Email both to the creator after approval.

**Revenue reporting:**
- Manual for MVP: a button on the deal card "Log revenue" → updates `revenue_attributed_usd`.
- Later: Shopify webhook on order created → match `discount_code` → auto-update.

---

### Phase 7 — Gifting Campaigns

A lighter campaign type. Different flow.

- Campaign type `GIFTING`: no rate negotiation, no payment.
- Outreach email offers free product in exchange for UGC.
- On accept: collect shipping address via a tokenized form (same pattern as contract page).
- Mark `shipped_at` manually (or wire up Shippo later).
- Same content submission flow.

---

## 5. Code Conventions

- **Filenames:** kebab-case for files, PascalCase for components.
- **Server-side:** keep route handlers thin, push logic into `lib/agents/`, `lib/email/`, `lib/db/`.
- **LLM calls:** all go through `lib/llm.ts` with a single `callGroq(prompt, schema?)` helper. If a schema is passed, parse and validate the JSON response.
- **DB access:** whatever ORM is already in the codebase. If raw SQL, parameterize everything.
- **Logging:** `console.log` is fine. Prefix with `[charlie]`, `[cadence]`, `[contract]` etc. so you can grep.
- **Errors in agent loop:** catch, log, continue. Never crash the cron job.
- **Time:** store everything UTC, format in the UI.

---

## 6. Environment Variables to Add

```
RESEND_API_KEY=                    # outbound + inbound email
INBOUND_WEBHOOK_SECRET=            # verify Resend webhook signatures
CHARLIE_FROM_EMAIL=charlie@yourdomain.com
APP_URL=https://...                # for tokenized links
UPLOADTHING_SECRET=                # or S3 creds
UPLOADTHING_APP_ID=
SHOPIFY_ADMIN_TOKEN=               # optional, only if connecting Shopify
```

---

## 7. Things to Always Ask Before Doing

- "Should this be a real integration or a manual placeholder for MVP?" → default to placeholder.
- "Does this need a UI or can it be a DB-only / cron-only feature?" → default to no UI.
- "Is the existing user the brand or the creator?" → always the brand. Creators interact only via email + tokenized links, never log in.

---

## 8. What Done Looks Like for MVP

A user can:
1. Create a campaign tied to a product, set budget + target creator count + type (paid/gifting).
2. Pick creators from existing Apify discovery → adds them as `creator_deals` in SOURCED.
3. Hit "Launch" → Charlie emails all of them.
4. Walk away. Check back in 2 days.
5. See a Kanban with creators auto-moved through stages based on email replies.
6. Approve content, mark payouts paid.
7. Log revenue per creator and see ROAS per campaign.

That's the MVP. Nothing more. If a feature isn't on the path to this, don't build it.

---

## 9. Out of Scope (Explicitly)

- TikTok creator discovery and Spark Codes
- Instagram partnership ads / whitelisting
- Stripe Connect, KYC, real payouts
- E-signature (DocuSign, HelloSign)
- Per-brand email identities and domain verification flows
- Multi-user brand accounts
- Real-time updates / websockets
- Tests
- A/B testing of email copy
- Mobile apps
- Anything that takes more than a day to wire up

If you find yourself building one of these, stop and confirm.