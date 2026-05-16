const APIFY_API_TOKEN = process.env.APIFY_API_TOKEN;
const INSTAGRAM_ACTOR_ID = 'JNb6iSRuMKLF3OA3v';

export interface ApifyInfluencerData {
  username: string;
  fullName?: string;
  biography?: string;
  followersCount?: number;
  followsCount?: number;
  postsCount?: number;
  profilePicUrl?: string;
  isVerified?: boolean;
  externalUrl?: string;
  businessEmail?: string;
  [key: string]: unknown;
}

async function pollRun(runId: string, maxMs = 90_000): Promise<string> {
  const start = Date.now();
  let lastStatus = 'UNKNOWN';
  while (Date.now() - start < maxMs) {
    const res = await fetch(`https://api.apify.com/v2/actor-runs/${runId}?token=${APIFY_API_TOKEN}`);
    if (!res.ok) throw new Error(`Apify run-status fetch failed: ${res.status}`);
    const json = await res.json();
    lastStatus = json.data?.status ?? 'UNKNOWN';
    if (['SUCCEEDED', 'FAILED', 'ABORTED', 'TIMED-OUT'].includes(lastStatus)) {
      return lastStatus;
    }
    await new Promise(r => setTimeout(r, 3000));
  }
  return lastStatus;
}

/**
 * Discover Instagram influencers by username via Apify REST API.
 * Polls the run until it reaches a terminal state, then fetches the dataset.
 */
export async function discoverInfluencers(
  usernames: string[],
  limit = 10
): Promise<ApifyInfluencerData[]> {
  if (!APIFY_API_TOKEN) throw new Error('APIFY_API_TOKEN is missing');
  if (usernames.length === 0) return [];

  // Start the run (don't block — we'll poll).
  const startRes = await fetch(
    `https://api.apify.com/v2/acts/${INSTAGRAM_ACTOR_ID}/runs?token=${APIFY_API_TOKEN}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        usernames,
        resultsLimit: limit,
      }),
    }
  );

  if (!startRes.ok) {
    const errorText = await startRes.text();
    throw new Error(`Apify start failed ${startRes.status}: ${errorText.slice(0, 300)}`);
  }

  const startJson = await startRes.json();
  const runId: string | undefined = startJson.data?.id;
  const datasetId: string | undefined = startJson.data?.defaultDatasetId;

  if (!runId || !datasetId) {
    throw new Error(`Apify start response missing run/dataset id: ${JSON.stringify(startJson).slice(0, 300)}`);
  }

  console.log(`[apify] run ${runId} started for ${usernames.length} handles`);

  const status = await pollRun(runId);
  console.log(`[apify] run ${runId} final status: ${status}`);

  if (status !== 'SUCCEEDED') {
    throw new Error(`Apify run ended with status ${status} (run ${runId})`);
  }

  // Fetch results from dataset.
  const datasetRes = await fetch(
    `https://api.apify.com/v2/datasets/${datasetId}/items?token=${APIFY_API_TOKEN}&clean=true&format=json`
  );

  if (!datasetRes.ok) {
    throw new Error(`Apify dataset fetch failed: ${datasetRes.status}`);
  }

  const items = await datasetRes.json();
  console.log(`[apify] dataset ${datasetId} returned ${Array.isArray(items) ? items.length : 'non-array'} items`);
  return Array.isArray(items) ? (items as ApifyInfluencerData[]) : [];
}

export async function discoverByNiche(
  keywords: string[],
  limit = 20
): Promise<ApifyInfluencerData[]> {
  return discoverInfluencers(keywords, limit);
}
