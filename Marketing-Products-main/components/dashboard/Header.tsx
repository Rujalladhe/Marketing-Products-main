import { Bell, Search } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

interface HeaderProps {
  title: string;
  subtitle?: string;
  userInitials?: string;
}

export function Header({ title, subtitle, userInitials = 'U' }: HeaderProps) {
  return (
    <header className="h-14 border-b border-[#F1F5F9] bg-white flex items-center justify-between px-7 sticky top-0 z-30">
      <div>
        <h1 className="text-sm font-semibold text-[#0F172A] tracking-tight">{title}</h1>
        {subtitle && (
          <p className="text-[10px] font-medium text-[#94A3B8] uppercase tracking-widest mt-0.5">
            {subtitle}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button className="w-8 h-8 rounded-lg bg-[#F8FAFC] border border-[#F1F5F9] hover:border-[#E2E8F0] flex items-center justify-center transition-all">
          <Search className="w-3.5 h-3.5 text-[#94A3B8]" />
        </button>
        <button className="w-8 h-8 rounded-lg bg-[#F8FAFC] border border-[#F1F5F9] hover:border-[#E2E8F0] flex items-center justify-center transition-all relative">
          <Bell className="w-3.5 h-3.5 text-[#94A3B8]" />
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-[#5E6AD2] rounded-full ring-[1.5px] ring-white" />
        </button>
        <Avatar className="w-8 h-8 border border-[#F1F5F9]">
          <AvatarFallback className="bg-[#111111] text-white text-[10px] font-bold uppercase">
            {userInitials}
          </AvatarFallback>
        </Avatar>
      </div>
    </header>
  );
}
