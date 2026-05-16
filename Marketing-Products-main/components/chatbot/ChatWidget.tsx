'use client';

import { useState, useRef, useEffect } from 'react';
import { X, Send, Loader2, Bot, Sparkles, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

type Message = { role: 'user' | 'assistant'; content: string };

const SUGGESTED = [
  'How do I find the right creators?',
  'What makes a good creator brief?',
  'How should I track campaign ROI?',
];

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [greeted, setGreeted] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  useEffect(() => {
    if (open && !greeted) {
      setGreeted(true);
      setMessages([
        {
          role: 'assistant',
          content:
            "Hi! I'm Charlie, your AI marketing assistant. I can help with campaign strategy, creator outreach, analytics, and more. What would you like to know?",
        },
      ]);
    }
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open, greeted]);

  const send = async (text: string) => {
    if (!text.trim() || loading) return;
    const newMessages: Message[] = [...messages, { role: 'user', content: text }];
    setMessages(newMessages);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chatbot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newMessages }),
      });
      const data = await res.json();
      setMessages((m) => [...m, { role: 'assistant', content: data.reply }]);
    } catch {
      setMessages((m) => [
        ...m,
        { role: 'assistant', content: "Sorry, I'm having trouble connecting. Please try again." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* ── Floating trigger button ───────────────────────── */}
      <button
        onClick={() => setOpen(true)}
        className={cn(
          'fixed bottom-6 right-6 z-50 w-14 h-14 bg-[#111111] text-white rounded-full shadow-2xl shadow-black/25 flex items-center justify-center hover:scale-105 active:scale-95 transition-all duration-200',
          open && 'scale-0 pointer-events-none',
        )}
        aria-label="Open Charlie AI"
      >
        <Sparkles className="w-5 h-5" />
        {/* unread dot */}
        <span className="absolute top-3 right-3 w-2.5 h-2.5 bg-[#5E6AD2] rounded-full ring-2 ring-white" />
      </button>

      {/* ── Chat panel ────────────────────────────────────── */}
      <div
        className={cn(
          'fixed bottom-6 right-6 z-50 w-[360px] flex flex-col rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl shadow-black/15 overflow-hidden transition-all duration-300 ease-out',
          open
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 translate-y-6 pointer-events-none',
        )}
        style={{ height: 540 }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-white border-b border-[#F3F4F6] shrink-0">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-9 h-9 rounded-full bg-[#111111] flex items-center justify-center shadow-sm">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full ring-2 ring-white" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#111111] leading-none">Charlie AI</p>
              <p className="text-[10px] text-emerald-500 font-medium mt-0.5">● Online · Marketing assistant</p>
            </div>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="w-7 h-7 rounded-lg hover:bg-[#F3F4F6] flex items-center justify-center transition-colors"
            aria-label="Close"
          >
            <ChevronDown className="w-4 h-4 text-[#9CA3AF]" />
          </button>
        </div>

        {/* Messages area */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAFAFA]"
          style={{ scrollbarWidth: 'none' }}
        >
          {messages.map((msg, i) => (
            <div
              key={i}
              className={cn('flex gap-2', msg.role === 'user' ? 'justify-end' : 'justify-start items-end')}
            >
              {msg.role === 'assistant' && (
                <div className="w-6 h-6 rounded-full bg-[#111111] flex items-center justify-center shrink-0 mb-0.5">
                  <Bot className="w-3 h-3 text-white" />
                </div>
              )}
              <div
                className={cn(
                  'max-w-[78%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed',
                  msg.role === 'user'
                    ? 'bg-[#111111] text-white rounded-br-sm'
                    : 'bg-white text-[#111111] rounded-bl-sm border border-[#EFEFEF] shadow-sm',
                )}
              >
                {msg.content}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex gap-2 items-end">
              <div className="w-6 h-6 rounded-full bg-[#111111] flex items-center justify-center shrink-0">
                <Bot className="w-3 h-3 text-white" />
              </div>
              <div className="bg-white border border-[#EFEFEF] shadow-sm px-4 py-3 rounded-2xl rounded-bl-sm flex items-center gap-2">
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

          {/* Suggested prompts (shown before any user message) */}
          {messages.length === 1 && !loading && (
            <div className="pt-2 space-y-2">
              <p className="text-[10px] font-bold text-[#9CA3AF] uppercase tracking-widest">Suggested</p>
              {SUGGESTED.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="w-full text-left text-xs text-[#374151] bg-white border border-[#EFEFEF] rounded-xl px-3.5 py-2.5 hover:border-[#5E6AD2]/40 hover:bg-[#5E6AD2]/5 transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Input row */}
        <div className="p-3 border-t border-[#F3F4F6] bg-white shrink-0">
          <div className="flex gap-2">
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && send(input)}
              placeholder="Ask Charlie anything…"
              className="flex-1 text-sm px-3.5 py-2.5 bg-[#F9FAFB] border border-[#F3F4F6] rounded-xl placeholder:text-[#C4C9D4] focus:outline-none focus:border-[#5E6AD2]/60 focus:bg-white transition-all"
              disabled={loading}
            />
            <button
              onClick={() => send(input)}
              disabled={!input.trim() || loading}
              className="w-10 h-10 bg-[#111111] text-white rounded-xl flex items-center justify-center disabled:opacity-30 hover:bg-[#2D2D2D] active:scale-95 transition-all"
              aria-label="Send"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            </button>
          </div>
          <p className="text-center text-[9px] text-[#D1D5DB] mt-2 tracking-wide">
            Powered by Groq · Llama 3.1 · Marketica AI
          </p>
        </div>
      </div>
    </>
  );
}
