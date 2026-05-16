'use client';

import { useState } from 'react';
import { Upload, Loader2, CheckCircle2, XCircle, AlertTriangle, ImageIcon, RotateCcw } from 'lucide-react';

type Verdict = 'APPROVE' | 'REVIEW' | 'REJECT';

interface ModerationResult {
  unsafe_content: { flagged: boolean; categories: string[]; reasons: string[] };
  visible_brands: string[];
  products: string[];
  extracted_text: string;
  ad_readiness: { score: number; issues: string[]; suggestions: string[] };
  image_quality: { score: number; resolution_ok: boolean; lighting_ok: boolean; focus_ok: boolean; notes: string };
  overall_verdict: Verdict;
}

interface Props {
  /** When set, posts to the tokenized portal endpoint and persists the submission. */
  token?: string;
  /** Pre-existing verdict from a previous submission (shown on initial render). */
  previousVerdict?: Verdict | null;
}

export function SubmitForm({ token, previousVerdict }: Props) {
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ModerationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const onFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (JPG, PNG, WEBP).');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('Image must be under 8MB.');
      return;
    }
    setError(null);
    setResult(null);
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = e => setPreview((e.target?.result as string) ?? null);
    reader.readAsDataURL(file);
  };

  // Inline handler used on every file input. Setting value=''after the change
  // lets the user pick the SAME filename again without the event being skipped.
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) onFile(f);
    e.target.value = '';
  };

  const submit = async () => {
    if (!preview) return;
    setLoading(true);
    setError(null);
    setResult(null);

    const endpoint = token
      ? `/api/portal/${token}/submit-content`
      : '/api/groq/moderate-image';

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageUrl: preview }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Moderation failed');
      setResult((data.result ?? data) as ModerationResult);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setPreview(null);
    setFileName('');
    setResult(null);
    setError(null);
  };

  const verdict = result?.overall_verdict;
  const verdictStyle: Record<Verdict, { bg: string; border: string; text: string; icon: typeof CheckCircle2; label: string }> = {
    APPROVE: { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-700', icon: CheckCircle2, label: 'Approved' },
    REVIEW:  { bg: 'bg-amber-50',   border: 'border-amber-200',   text: 'text-amber-700',   icon: AlertTriangle, label: 'Needs review' },
    REJECT:  { bg: 'bg-rose-50',    border: 'border-rose-200',    text: 'text-rose-700',    icon: XCircle,       label: 'Rejected' },
  };

  return (
    <>
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <p className="text-[10px] font-black text-[#5E6AD2] uppercase tracking-[0.2em]">Step 1</p>
          {previousVerdict && !result && (
            <span className="text-[10px] font-black text-[#94A3B8] uppercase tracking-[0.2em]">
              Last verdict: {previousVerdict}
            </span>
          )}
        </div>
        <h2 className="text-xl font-bold text-[#0F172A] mb-1">Upload your content</h2>
        <p className="text-sm text-[#475569] mb-5">
          Our AI checks for unsafe content, brand visibility, product placement, image quality, and overall ad readiness.
          You&apos;ll get instant feedback — and a clear reason if it&apos;s not approved.
        </p>

        {!preview && (
          <label
            htmlFor="content-image-input"
            onDragOver={e => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={e => {
              e.preventDefault();
              setDragOver(false);
              const f = e.dataTransfer.files?.[0];
              if (f) onFile(f);
            }}
            className={`block w-full border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition ${
              dragOver
                ? 'border-[#5E6AD2] bg-[#EEF2FF]'
                : 'border-[#CBD5E1] hover:border-[#5E6AD2] hover:bg-[#F8FAFC]'
            }`}
          >
            <input
              id="content-image-input"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleInputChange}
            />
            <div className="flex flex-col items-center gap-3 pointer-events-none">
              <div className="w-12 h-12 rounded-xl bg-[#EEF2FF] flex items-center justify-center">
                <Upload className="w-6 h-6 text-[#5E6AD2]" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#0F172A]">Click to upload or drag &amp; drop</p>
                <p className="text-xs text-[#94A3B8] mt-1">JPG, PNG, WEBP up to 8MB</p>
              </div>
            </div>
          </label>
        )}

        {preview && (
          <div className="space-y-4">
            <div className="relative rounded-2xl overflow-hidden border border-[#E2E8F0] bg-[#F8FAFC]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="preview" className="w-full max-h-[400px] object-contain" />
            </div>
            <div className="flex items-center gap-2 text-xs text-[#475569]">
              <ImageIcon className="w-4 h-4" />
              <span className="font-bold">{fileName}</span>
            </div>
            <div className="flex gap-3">
              <button
                onClick={submit}
                disabled={loading}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#5E6AD2] text-white text-sm font-bold hover:bg-[#4F5BC4] disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Analyzing…</> : <>Submit for AI review</>}
              </button>
              <label
                htmlFor="content-image-replace"
                className={`inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white border border-[#E2E8F0] text-[#475569] text-sm font-bold hover:bg-[#F8FAFC] transition cursor-pointer ${loading ? 'opacity-50 pointer-events-none' : ''}`}
              >
                <input
                  id="content-image-replace"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleInputChange}
                />
                <RotateCcw className="w-4 h-4" /> Replace
              </label>
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {error}
          </div>
        )}
      </section>

      {result && verdict && (() => {
        const v = verdictStyle[verdict];
        const Icon = v.icon;
        return (
          <section className={`mt-6 border rounded-2xl p-6 shadow-sm ${v.bg} ${v.border}`}>
            <div className="flex items-start gap-4">
              <div className={`w-12 h-12 rounded-xl bg-white flex items-center justify-center ${v.text} shadow-sm`}>
                <Icon className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <p className={`text-[10px] font-black uppercase tracking-[0.2em] ${v.text}`}>AI Verdict</p>
                <h3 className={`text-2xl font-bold ${v.text}`}>{v.label}</h3>
                {verdict === 'APPROVE' && (
                  <p className="text-sm text-[#475569] mt-2">
                    Your content looks great. {token ? 'The brand has been notified.' : ''} You&apos;ll hear back shortly.
                  </p>
                )}
                {verdict === 'REVIEW' && (
                  <p className="text-sm text-[#475569] mt-2">
                    A human reviewer will take a second look. See the notes below for context.
                  </p>
                )}
                {verdict === 'REJECT' && (
                  <p className="text-sm text-[#475569] mt-2">
                    Unfortunately we can&apos;t approve this content. Please review the reasons below and resubmit a revised version.
                  </p>
                )}
              </div>
            </div>

            {(result.unsafe_content.flagged || verdict !== 'APPROVE') && (
              <div className="mt-5 space-y-3">
                {result.unsafe_content.flagged && (
                  <Block title="Unsafe content detected" tone="rose">
                    {result.unsafe_content.categories.length > 0 && (
                      <p className="text-xs"><b>Categories:</b> {result.unsafe_content.categories.join(', ')}</p>
                    )}
                    <ul className="list-disc list-inside text-sm space-y-1 mt-1">
                      {result.unsafe_content.reasons.map((r, i) => <li key={i}>{r}</li>)}
                    </ul>
                  </Block>
                )}
                {result.ad_readiness.issues.length > 0 && (
                  <Block title={`Ad readiness — score ${result.ad_readiness.score}/10`} tone="amber">
                    <p className="text-xs font-bold text-[#475569] mb-1">Issues:</p>
                    <ul className="list-disc list-inside text-sm space-y-1">
                      {result.ad_readiness.issues.map((r, i) => <li key={i}>{r}</li>)}
                    </ul>
                    {result.ad_readiness.suggestions.length > 0 && (
                      <>
                        <p className="text-xs font-bold text-[#475569] mt-3 mb-1">How to fix:</p>
                        <ul className="list-disc list-inside text-sm space-y-1">
                          {result.ad_readiness.suggestions.map((r, i) => <li key={i}>{r}</li>)}
                        </ul>
                      </>
                    )}
                  </Block>
                )}
                {result.image_quality.score < 7 && (
                  <Block title={`Image quality — score ${result.image_quality.score}/10`} tone="amber">
                    <ul className="list-disc list-inside text-sm space-y-1">
                      {!result.image_quality.resolution_ok && <li>Resolution is too low.</li>}
                      {!result.image_quality.lighting_ok && <li>Lighting needs improvement.</li>}
                      {!result.image_quality.focus_ok && <li>Image is out of focus or blurry.</li>}
                    </ul>
                    {result.image_quality.notes && <p className="text-sm mt-2">{result.image_quality.notes}</p>}
                  </Block>
                )}
              </div>
            )}

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FactCard label="Brands detected" items={result.visible_brands} />
              <FactCard label="Products detected" items={result.products} />
            </div>
            {result.extracted_text && (
              <div className="mt-3 p-3 rounded-xl bg-white border border-[#E2E8F0]">
                <p className="text-[10px] font-black text-[#94A3B8] uppercase tracking-[0.2em] mb-1">Text in image</p>
                <p className="text-sm text-[#0F172A]">{result.extracted_text}</p>
              </div>
            )}

            <label
              htmlFor="content-image-again"
              className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] text-sm font-bold hover:bg-[#F8FAFC] transition cursor-pointer"
            >
              <input
                id="content-image-again"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleInputChange}
              />
              <Upload className="w-4 h-4" />
              {verdict === 'APPROVE' ? 'Upload another image' : 'Try a different image'}
            </label>
          </section>
        );
      })()}
    </>
  );
}

function Block({ title, tone, children }: { title: string; tone: 'rose' | 'amber'; children: React.ReactNode }) {
  const styles = {
    rose: 'bg-white border-rose-200 text-rose-700',
    amber: 'bg-white border-amber-200 text-amber-700',
  };
  return (
    <div className={`rounded-xl border p-4 ${styles[tone]}`}>
      <p className="text-sm font-bold mb-2">{title}</p>
      <div className="text-[#475569]">{children}</div>
    </div>
  );
}

function FactCard({ label, items }: { label: string; items: string[] }) {
  return (
    <div className="p-3 rounded-xl bg-white border border-[#E2E8F0]">
      <p className="text-[10px] font-black text-[#94A3B8] uppercase tracking-[0.2em] mb-1">{label}</p>
      {items.length === 0 ? (
        <p className="text-sm text-[#94A3B8]">None detected</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {items.map((t, i) => (
            <span key={i} className="px-2 py-0.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-bold text-[#475569]">
              {t}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
