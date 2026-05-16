'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard, Package, Megaphone, Camera,
  Users, MessageSquare, BarChart3, Settings,
  LogOut, Workflow, Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';

const navItems = [
  {
    group: 'Platform',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ],
  },
  {
    group: 'Engine',
    items: [
      { href: '/products', label: 'My Products', icon: Package },
      { href: '/strategy', label: 'Strategy', icon: Megaphone },
    ],
  },
  {
    group: 'Content',
    items: [
      { href: '/campaigns/pipeline', label: 'Pipeline', icon: Workflow },
      { href: '/campaigns/social', label: 'Social Studio', icon: Camera },
    ],
  },
  {
    group: 'Creators',
    items: [
      { href: '/influencers/discover', label: 'Discovery', icon: Users },
      { href: '/influencers/negotiate', label: 'Negotiation Lab', icon: MessageSquare },
    ],
  },
  {
    group: 'Intelligence',
    items: [
      { href: '/analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    toast.success('Signed out');
    router.push('/login');
    router.refresh();
  };

  return (
    <aside className="fixed left-0 top-0 bottom-0 w-60 bg-white border-r border-[#F1F5F9] flex flex-col z-40">
      {/* Logo */}
      <div className="h-16 px-5 flex items-center gap-3 border-b border-[#F1F5F9]">
        <div className="w-8 h-8 rounded-xl bg-[#111111] flex items-center justify-center flex-shrink-0">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
        <div>
          <p className="font-bold text-sm text-[#0F172A] tracking-tight leading-none">Marketica</p>
          <p className="text-[9px] font-bold text-[#5E6AD2] uppercase tracking-[0.18em] mt-0.5">V3 Autonomous</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-5 px-3 space-y-6 scrollbar-hide">
        {navItems.map((group) => (
          <div key={group.group}>
            <p className="text-[9px] font-black text-[#C4C9D4] px-3 mb-2 uppercase tracking-[0.2em]">
              {group.group}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href ||
                  (item.href !== '/dashboard' && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150',
                      isActive
                        ? 'bg-[#F1F5F9] text-[#0F172A]'
                        : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC]',
                    )}
                  >
                    <Icon
                      className={cn(
                        'w-4 h-4 shrink-0 transition-colors',
                        isActive ? 'text-[#5E6AD2]' : 'text-[#94A3B8]',
                      )}
                    />
                    <span className="flex-1 tracking-tight">{item.label}</span>
                    {isActive && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#5E6AD2]" />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom */}
      <div className="p-3 border-t border-[#F1F5F9] space-y-0.5">
        <Link
          href="/settings"
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] transition-all"
        >
          <Settings className="w-4 h-4 text-[#94A3B8]" />
          Settings
        </Link>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#64748B] hover:text-rose-600 hover:bg-rose-50 transition-all"
        >
          <LogOut className="w-4 h-4 text-[#94A3B8]" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
