import { SubmitForm } from '@/components/submit/SubmitForm';

export default function SubmitPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="bg-white border-b border-[#E2E8F0] px-6 py-5">
        <div className="max-w-3xl mx-auto flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-[#5E6AD2] flex items-center justify-center text-white font-bold">AI</div>
          <div>
            <p className="text-[10px] font-black text-[#94A3B8] uppercase tracking-[0.2em]">Creator Submission</p>
            <h1 className="text-lg font-bold text-[#0F172A] tracking-tight">Test the AI content reviewer</h1>
          </div>
        </div>
      </header>
      <main className="max-w-3xl mx-auto p-6">
        <SubmitForm />
      </main>
    </div>
  );
}
