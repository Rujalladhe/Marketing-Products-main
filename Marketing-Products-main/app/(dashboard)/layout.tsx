import { Sidebar } from '@/components/dashboard/Sidebar';
import { ChatWidget } from '@/components/chatbot/ChatWidget';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <Sidebar />
      <main className="ml-60 min-h-screen">
        {children}
      </main>
      <ChatWidget />
    </div>
  );
}
