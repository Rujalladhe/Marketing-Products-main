import { serperSearch } from '@/lib/serper/client';

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const BAD_DOMAINS = [
  'sentry.io', 'sentry-next.io', 'wixpress.com', 'example.com',
  'gmail.com2x', 'gmail.com3x', 'sentry.wixpress.com',
  'instagram.com', 'facebook.com', 'apple.com', 'google.com',
  'w3.org', 'schema.org',
];
const BAD_LOCALS = ['no-reply', 'noreply', 'support@instagram', 'press@instagram'];

function pickBestEmail(candidates: string[]): string | null {
  const seen = new Set<string>();
  const cleaned = candidates
    .map(e => e.trim().toLowerCase())
    .filter(e => {
      if (seen.has(e)) return false;
      seen.add(e);
      if (BAD_LOCALS.some(b => e.startsWith(b))) return false;
      if (BAD_DOMAINS.some(b => e.endsWith(`@${b}`) || e.endsWith(b))) return false;
      if (e.endsWith('.png') || e.endsWith('.jpg') || e.endsWith('.svg')) return false;
      return true;
    });
  // Prefer non-generic mailboxes (anything not info@/contact@) and shorter
  cleaned.sort((a, b) => {
    const aGeneric = /^(info|contact|hello|hi|admin|team|press|hr)@/.test(a) ? 1 : 0;
    const bGeneric = /^(info|contact|hello|hi|admin|team|press|hr)@/.test(b) ? 1 : 0;
    if (aGeneric !== bGeneric) return aGeneric - bGeneric;
    return a.length - b.length;
  });
  return cleaned[0] ?? null;
}

export function emailsFromText(text: string | null | undefined): string[] {
  if (!text) return [];
  return Array.from(text.match(EMAIL_REGEX) ?? []);
}

async function fetchTextWithTimeout(url: string, timeoutMs = 5000): Promise<string | null> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        // Pretend to be a normal browser so Linktree/Beacons/etc. serve HTML.
        'User-Agent': 'Mozilla/5.0 (compatible; CharlieBot/1.0; +https://instamarketer.local)',
        Accept: 'text/html,application/xhtml+xml',
      },
      redirect: 'follow',
    });
    clearTimeout(t);
    if (!res.ok) return null;
    const ctype = res.headers.get('content-type') ?? '';
    if (!ctype.includes('text') && !ctype.includes('html')) return null;
    return await res.text();
  } catch {
    return null;
  }
}

async function googleDorkForEmail(handle: string, fullName?: string | null): Promise<string | null> {
  const cleanHandle = handle.replace(/^@/, '');
  const queries = [
    `"@${cleanHandle}" (email OR contact OR collaborate OR PR)`,
    `"${cleanHandle}" instagram (gmail.com OR outlook.com OR yahoo.com)`,
    fullName ? `"${fullName}" instagram email contact` : null,
  ].filter(Boolean) as string[];

  for (const q of queries) {
    try {
      const res = await serperSearch(q, 10);
      const text = (res.organic ?? [])
        .map(r => `${r.title} ${r.snippet} ${r.link}`)
        .join(' \n ');
      const hits = emailsFromText(text);
      // Strip emails that mention the handle in the local part heuristically — keep all, pick best
      const pick = pickBestEmail(hits);
      if (pick) return pick;
    } catch (e) {
      console.warn(`[charlie] google-dork query failed:`, (e as Error).message);
    }
  }
  return null;
}

/**
 * Best-effort email finder for one creator.
 * Cascade: businessEmail → bio → externalUrl HTML → Google dork via Serper.
 * Returns the first plausible non-generic address, or null.
 */
export async function findEmailForCreator(args: {
  handle?: string;
  fullName?: string | null;
  businessEmail?: string | null;
  biography?: string | null;
  externalUrl?: string | null;
}): Promise<{ email: string | null; source: string }> {
  if (args.businessEmail && EMAIL_REGEX.test(args.businessEmail)) {
    return { email: args.businessEmail.toLowerCase(), source: 'businessEmail' };
  }

  const bioHits = emailsFromText(args.biography);
  const bioPick = pickBestEmail(bioHits);
  if (bioPick) return { email: bioPick, source: 'bio' };

  if (args.externalUrl) {
    const html = await fetchTextWithTimeout(args.externalUrl);
    if (html) {
      const mailtos = Array.from(html.matchAll(/mailto:([^"'?\s>]+)/gi)).map(m => m[1]);
      const mailtoPick = pickBestEmail(mailtos);
      if (mailtoPick) return { email: mailtoPick, source: 'mailto' };

      const allHits = emailsFromText(html);
      const htmlPick = pickBestEmail(allHits);
      if (htmlPick) return { email: htmlPick, source: 'link-in-bio' };
    }
  }

  if (args.handle) {
    const dorked = await googleDorkForEmail(args.handle, args.fullName);
    if (dorked) return { email: dorked, source: 'google-dork' };
  }

  return { email: null, source: 'none' };
}
