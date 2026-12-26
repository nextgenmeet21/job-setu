"use client";

import {
  BriefcaseBusiness,
  Building2,
  Home,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";

type PrimaryTab = "overview" | "jobs" | "organisations" | "candidates" | "profile";

const ITEMS: Array<{ id: PrimaryTab; label: string; icon: LucideIcon }> = [
  { id: "overview", label: "Home", icon: Home },
  { id: "jobs", label: "Jobs", icon: BriefcaseBusiness },
  { id: "organisations", label: "Orgs", icon: Building2 },
  { id: "candidates", label: "Users", icon: Users },
  { id: "profile", label: "Profile", icon: UserRound },
];

function NavButton({
  label,
  icon: Icon,
  active,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className="relative flex min-w-0 flex-1 flex-col items-center gap-1 pb-2 pt-2 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#2563EB]"
    >
      <span
        aria-hidden="true"
        className={`absolute top-0 h-[3px] w-10 rounded-b-full bg-[#2563EB] transition-opacity duration-200 ${
          active ? "opacity-100" : "opacity-0"
        }`}
      />
      <span
        className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-200 ${
          active
            ? "animate-nav-pop bg-[#E5F0FF] text-[#2563EB]"
            : "text-slate-500"
        }`}
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <span
        className={`max-w-full truncate text-[11px] font-semibold ${
          active ? "text-[#2563EB]" : "text-slate-600"
        }`}
      >
        {label}
      </span>
    </button>
  );
}

export function AdminMobileBottomNav({
  activeTab,
  onSelect,
}: {
  activeTab: string;
  onSelect: (tab: PrimaryTab) => void;
}) {
  return (
    <nav
      aria-label="Admin mobile navigation"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t border-white/70 bg-white/80 px-1 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(11,25,44,0.06)] backdrop-blur-xl lg:hidden"
    >
      {ITEMS.map((item) => (
        <NavButton
          key={item.id}
          label={item.label}
          icon={item.icon}
          active={activeTab === item.id}
          onClick={() => onSelect(item.id)}
        />
      ))}
    </nav>
  );
}
