'use client';

import { useEffect, useRef, useState } from 'react';
import { Send, Loader2, CheckCircle, XCircle, ThumbsUp, ThumbsDown, Bot } from 'lucide-react';
import { cn } from '@/lib/utils';

type ChatMessage = { role: 'creator' | 'charlie'; text: string; at?: string };

interface Props {
  token: string;
  dealStatus: string;
  creatorHandle: string;
  brand: string;
  initialHistory: ChatMessage[];
}

export function PortalChat({ token, dealStatus, creatorHandle, brand, initialHistory }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialHistory);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [status, setStatus] = useState(dealStatus);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [greeted, setGreeted] = useState(initialHistory.length > 0);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [messages]);

  useEffect(() => {
    if (greeted) return;
    setGreeted(true);
    void send('__GREETING__', { showCreatorBubble: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = async (text: string, opts: { showCreatorBubble?: boolean } = {}) => {
    const showCreatorBubble = opts.showCreatorBubble ?? true;
    if (showCreatorBubble) {
      setMessages((m) => [...m, { role: 'creator', text }]);
    }
    setSending(true);
    try {
      const res = await fetch(`/api/portal/${token}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Charlie is offline. Try again in a sec.');
      if (json.reply) {
        setMessages((m) => [...m, { role: 'charlie', text: json.reply }]);
      }
      if (json.new_status) setStatus(json.new_status);
    } catch (e: any) {
      setMessages((m) => [...m, { role: 'charlie', text: `(Error: ${e.message})` }]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setInput('');
    await send(text);
  };

  const handleDecline = async () => {
    if (!confirm('Mark yourself as Not Interested? The brand will stop reaching out.')) return;
    setDeclining(true);
    try {
      const res = await fetch(`/api/portal/${token}/decline`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Could not record decline');
      if (json.farewell) {
        setMessages((m) => [
          ...m,
          { role: 'creator', text: "(I'm not interested)" },
          { role: 'charlie', text: json.farewell },
        ]);
      }
      setStatus('DECLINED');
    } catch (e: any) {
      setMessages((m) => [...m, { role: 'charlie', text: `(Error: ${e.message})` }]);
    } finally {
      setDeclining(false);
    }
  };

  const isClosed = status === 'AGREED' || status === 'DECLINED';

  return (
    <section className="bg-white border border-[#F1F5F9] rounded-2xl shadow-sm flex flex-col overflow-hidden" style={{ height: 580 }}>

      {/* Header */}
      <div className="border-b border-[#F8FAFC] px-5 py-3.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-9 h-9 rounded-full bg-[#111111] flex items-center justify-center">
              <Bot className="w-4 h-4 text-white" />
            </div>
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full ring-2 ring-white" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#0F172A] leading-none">Charlie · AI agent</p>
            <p className="text-[10px] text-[#94A3B8] mt-0.5">on behalf of {brand}</p>
          </div>
        </div>

        {status === 'AGREED' && (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-3 py-1 rounded-full">
            <CheckCircle className="w-3 h-3" /> Deal agreed
          </span>
        )}
        {status === 'DECLINED' && (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-100 px-3 py-1 rounded-full">
            <XCircle className="w-3 h-3" /> Declined
          </span>
        )}
      </div>

      {/* Messages */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-5 py-4 space-y-3"
        style={{ scrollbarWidth: 'none', background: '#FAFAFA' }}
      >
        {messages.length === 0 && (
          <div className="flex items-center justify-center h-full gap-2 text-[#94A3B8]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span className="text-sm">Charlie is opening the chat…</span>
          </div>
        )}

        {messages.map((m, i) => (
          <div
            key={i}
            className={cn('flex gap-2', m.role === 'charlie' ? 'justify-start items-end' : 'justify-end')}
          >
            {m.role === 'charlie' && (
              <div className="w-6 h-6 rounded-full bg-[#111111] flex items-center justify-center shrink-0 mb-0.5">
                <Bot className="w-3 h-3 text-white" />
              </div>
            )}
            <div
              className={cn(
                'max-w-[78%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed',
                m.role === 'charlie'
                  ? 'bg-white border border-[#EFEFEF] shadow-sm text-[#0F172A] rounded-bl-sm'
                  : 'bg-[#111111] text-white rounded-br-sm',
              )}
            >
              {m.text}
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex gap-2 items-end">
            <div className="w-6 h-6 rounded-full bg-[#111111] flex items-center justify-center shrink-0">
              <Bot className="w-3 h-3 text-white" />
            </div>
            <div className="bg-white border border-[#EFEFEF] shadow-sm px-4 py-3 rounded-2xl rounded-bl-sm">
              <span className="flex gap-1">
                {[0, 1, 2].map((n) => (
                  <span
                    key={n}
                    className="w-1.5 h-1.5 bg-[#D1D5DB] rounded-full animate-bounce"
                    style={{ animationDelay: `${n * 150}ms` }}
                  />
                ))}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Quick reply buttons */}
      {!isClosed && (
        <div className="border-t border-[#F8FAFC] px-4 py-2.5 flex items-center gap-2 shrink-0">
          <button
            onClick={() => send("Yes, I'm interested.")}
            disabled={sending || declining}
            className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 hover:bg-emerald-100 px-3.5 py-1.5 rounded-full transition-colors disabled:opacity-50"
          >
            <ThumbsUp className="w-3.5 h-3.5" />
            I&apos;m interested
          </button>
          <button
            onClick={handleDecline}
            disabled={sending || declining}
            className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-100 hover:bg-rose-100 px-3.5 py-1.5 rounded-full transition-colors disabled:opacity-50"
          >
            {declining ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ThumbsDown className="w-3.5 h-3.5" />
            )}
            Not interested
          </button>
          <span className="text-[10px] font-medium text-[#C4C9D4] ml-auto">or type below ↓</span>
        </div>
      )}

      {/* Input */}
      <form onSubmit={handleSubmit} className="border-t border-[#F1F5F9] p-3 flex gap-2 shrink-0 bg-white">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isClosed || sending || declining}
          placeholder={
            isClosed
              ? status === 'AGREED'
                ? 'Deal locked in. The brand will send the contract shortly.'
                : 'Chat closed — you marked yourself as not interested.'
              : `Reply as @${creatorHandle}…`
          }
          className="flex-1 h-10 px-4 text-sm border border-[#F1F5F9] rounded-xl bg-[#F8FAFC] focus:outline-none focus:border-[#5E6AD2]/50 focus:bg-white transition-all placeholder:text-[#C4C9D4] disabled:cursor-not-allowed"
        />
        <button
          type="submit"
          disabled={isClosed || sending || declining || !input.trim()}
          className="h-10 w-10 rounded-xl bg-[#111111] text-white flex items-center justify-center disabled:opacity-30 hover:bg-[#2D2D2D] active:scale-95 transition-all"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </form>
    </section>
  );
}
