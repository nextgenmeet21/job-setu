import { ShieldCheck } from "lucide-react";

interface AdminTopBarProps {
  adminName?: string | null;
}

/** Slim dark strip above the console: status, product name, signed-in admin. */
export function AdminTopBar({ adminName }: AdminTopBarProps) {
  return (
    <div className="relative z-30 mx-5 mt-4 hidden h-11 items-center justify-between rounded-2xl bg-[#0D1F3F] px-6 text-xs text-slate-200 shadow-[0_14px_30px_-16px_rgba(13,31,63,0.75)] lg:flex">
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 rounded-full bg-[#12B76A] shadow-[0_0_0_3px_rgba(18,183,106,0.25)]" />
        <span>Super Admin Console · Secure session</span>
      </div>

      <span className="absolute left-1/2 -translate-x-1/2 text-[13px] font-bold tracking-wide text-white">
        Job Setu Admin
      </span>

      <div className="flex items-center gap-2">
        <ShieldCheck className="h-3.5 w-3.5 text-[#56AEF5]" aria-hidden="true" />
        <span>{adminName?.trim() || "Super Admin"}</span>
      </div>
    </div>
  );
}
