import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { callGroq } from '@/lib/groq/client';
import { NICHE_KEYWORDS_SYSTEM, buildKeywordUserPrompt } from '@/lib/prompts/charlie';
import { serperSearch } from '@/lib/serper/client';
import { discoverInfluencers, type ApifyInfluencerData } from '@/lib/apify/client';
import { findEmailForCreator } from '@/lib/influencers/find-email';

export const maxDuration = 120;

const USERNAME_REGEX = /(?:instagram\.com\/|@)([a-zA-Z0-9_.]{2,30})/;
const BLOCKED = new Set(['p', 'reels', 'stories', 'explore', 'tv', 'accounts', 'about', 'developer']);

async function gatherHandlesFromKeyword(keyword: string, perKeyword = 10): Promise<string[]> {
  const queries = [
    `site:instagram.com ${keyword} influencer "followers"`,
    `site:instagram.com ${keyword} creator india`,
  ];

  const handles = new Set<string>();
  for (const q of queries) {
    try {
      const res = await serperSearch(q, perKeyword);
      for (const r of res.organic ?? []) {
        const m = r.link.match(USERNAME_REGEX);
        if (m && m[1] && !BLOCKED.has(m[1].toLowerCase())) {
          handles.add(m[1]);
        }
      }
    } catch (e) {
      console.error(`[charlie] serper fail for "${q}":`, (e as Error).message);
    }
    if (handles.size >= perKeyword) break;
  }
  return Array.from(handles);
}

async function extractEmail(inf: ApifyInfluencerData): Promise<string | null> {
  const found = await findEmailForCreator({
    handle: inf.username,
    fullName: inf.fullName,
    businessEmail: inf.businessEmail,
    biography: inf.biography,
    externalUrl: inf.externalUrl,
  });
  if (found.email) {
    console.log(`[charlie] email for @${inf.username} via ${found.source}: ${found.email}`);
  }
  return found.email;
}

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { data: campaign } = await supabase
      .from('campaigns')
      .select('*, products(id, name, description, url, usps(usp_text))')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (!campaign) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    const product = (campaign as any).products;
    if (!product) {
      return NextResponse.json(
        { error: 'Link a product to this campaign first so Charlie can analyze it.' },
        { status: 400 }
      );
    }

    // 1. Derive niche keywords from product via Groq.
    const userPrompt = buildKeywordUserPrompt({
      name: product.name,
      description: product.description,
      usps: (product.usps ?? []).map((u: { usp_text: string }) => u.usp_text),
    });
    const raw = await callGroq(NICHE_KEYWORDS_SYSTEM, userPrompt, {
      parseJson: true,
      temperature: 0.4,
      maxTokens: 300,
    });

    let keywords: string[] = [];
    try {
      const parsed = JSON.parse(raw);
      keywords = Array.isArray(parsed.keywords) ? parsed.keywords.filter((k: unknown) => typeof k === 'string') : [];
    } catch {
      console.error('[charlie] keyword JSON parse failed', raw);
    }
    if (keywords.length === 0) {
      return NextResponse.json({ error: 'AI could not derive keywords from this product.' }, { status: 500 });
    }
    console.log(`[charlie] auto-source keywords for "${product.name}":`, keywords);

    // 2. Gather Instagram handles per keyword via Serper.
    const target = Math.max(campaign.target_creator_count || 5, 1);
    const allHandles = new Set<string>();
    for (const kw of keywords) {
      const got = await gatherHandlesFromKeyword(kw);
      got.forEach(h => allHandles.add(h));
      console.log(`[charlie] keyword "${kw}" -> ${got.length} handles (running total ${allHandles.size})`);
      if (allHandles.size >= target * 6) break; // grab plenty so post-email-filter still hits target
    }

    if (allHandles.size === 0) {
      return NextResponse.json({
        keywords,
        inserted: 0,
        message: `Charlie tried [${keywords.join(', ')}] but Serper returned no Instagram profiles. Try a different product or broaden the description.`,
      });
    }

    // 3. One Apify enrichment call across all collected handles.
    const handles = Array.from(allHandles).slice(0, Math.min(40, target * 8));
    console.log(`[charlie] enriching ${handles.length} handles via Apify`);
    let enriched: ApifyInfluencerData[] = [];
    try {
      enriched = await discoverInfluencers(handles, handles.length);
    } catch (e) {
      console.error('[charlie] Apify enrichment failed:', e);
      return NextResponse.json({
        keywords,
        inserted: 0,
        message: 'Apify enrichment failed. Check the dev terminal for details.',
      }, { status: 502 });
    }

    // 4. Build influencer rows. Keep ALL enriched creators so the user can see them;
    //    those without email get contact_info=null and won't be launchable by Charlie.
    if (enriched.length === 0) {
      return NextResponse.json({
        keywords,
        candidates: handles.length,
        scanned: 0,
        inserted: 0,
        message: `Charlie found ${handles.length} handles via search but Apify returned 0 enriched profiles. Check the dev terminal for the Apify run status (look for "[apify]" lines).`,
      });
    }

    // Log a sample so we can see what Apify actually returned.
    if (enriched[0]) {
      console.log(`[charlie] sample Apify item keys for @${enriched[0].username}:`, Object.keys(enriched[0]));
      console.log(`[charlie] sample externalUrl=${enriched[0].externalUrl ?? 'none'}, bio length=${enriched[0].biography?.length ?? 0}`);
    }

    // Run email extraction in parallel (each can crawl link-in-bio HTML).
    const withEmails = await Promise.all(
      enriched.map(async inf => ({ inf, email: await extractEmail(inf) }))
    );

    const ranked = withEmails
      // Prioritize creators with email first, then by follower count
      .sort((a, b) => {
        if (!!a.email !== !!b.email) return a.email ? -1 : 1;
        return (b.inf.followersCount ?? 0) - (a.inf.followersCount ?? 0);
      })
      .slice(0, Math.max(target, 5));

    const withEmailCount = ranked.filter(r => r.email).length;
    console.log(`[charlie] enriched ${enriched.length}, top ${ranked.length} kept, ${withEmailCount} have email`);

    const influencerRows = ranked.map(({ inf, email }) => ({
      user_id: user.id,
      handle: inf.username,
      platform: 'Instagram',
      followers: inf.followersCount ?? 0,
      engagement_rate: 0,
      niche: keywords.slice(0, 3),
      pricing_estimate: null,
      notes: inf.biography ? inf.biography.slice(0, 500) : '',
      contact_info: email,
      status: 'discovered',
    }));

    // Fetch any existing rows for these handles so we don't double-insert.
    const { data: existing } = await supabase
      .from('influencers')
      .select('id, handle, contact_info')
      .eq('user_id', user.id)
      .in('handle', influencerRows.map(r => r.handle));

    const existingByHandle = new Map((existing ?? []).map(r => [r.handle, r]));
    const toInsert = influencerRows.filter(r => !existingByHandle.has(r.handle));

    let inserted: { id: string; handle: string }[] = [];
    if (toInsert.length > 0) {
      const { data, error } = await supabase
        .from('influencers')
        .insert(toInsert)
        .select('id, handle');
      if (error) {
        console.error('[charlie] influencer insert error', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      inserted = data ?? [];
    }

    // Backfill missing contact_info on existing rows.
    for (const row of influencerRows) {
      const ex = existingByHandle.get(row.handle);
      if (ex && !ex.contact_info && row.contact_info) {
        await supabase.from('influencers').update({ contact_info: row.contact_info }).eq('id', ex.id);
      }
    }

    const allMatched = [
      ...inserted,
      ...(existing ?? []).map(r => ({ id: r.id, handle: r.handle })),
    ];

    // 6. Add to the campaign as SOURCED creator_deals.
    const dealRows = allMatched.map(i => ({
      campaign_id: id,
      influencer_id: i.id,
      status: 'SOURCED' as const,
    }));

    const { data: insertedDeals, error: dealErr } = await supabase
      .from('creator_deals')
      .upsert(dealRows, { onConflict: 'campaign_id,influencer_id', ignoreDuplicates: true })
      .select('id');

    if (dealErr) {
      console.error('[charlie] creator_deals insert error', dealErr);
      return NextResponse.json({ error: dealErr.message }, { status: 500 });
    }

    return NextResponse.json({
      keywords,
      scanned: enriched.length,
      with_email: withEmailCount,
      inserted: insertedDeals?.length ?? 0,
    });
  } catch (err) {
    console.error('[charlie] auto-source exception', err);
    return NextResponse.json({ error: (err as Error).message || 'Failed' }, { status: 500 });
  }
}
