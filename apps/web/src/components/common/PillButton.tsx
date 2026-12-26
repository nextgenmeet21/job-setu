import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";

interface PillButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: "solid" | "outline";
}

/** Rounded CTA with the circular arrow chip matching the Admin Console. */
export function PillButton({
  children,
  variant = "solid",
  className = "",
  ...rest
}: PillButtonProps) {
  const base =
    "group/btn inline-flex max-w-full items-center gap-2.5 rounded-full text-xs font-bold transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:opacity-60";
  const look =
    variant === "solid"
      ? "bg-[#0B192C] pl-5 pr-1.5 py-1.5 text-white shadow-sm hover:bg-[#2563EB]"
      : "border-2 border-[#2563EB] bg-white/60 px-5 py-2.5 text-[#2563EB] backdrop-blur hover:bg-[#2563EB] hover:text-white";

  return (
    <button type="button" className={`${base} ${look} ${className}`} {...rest}>
      <span>{children}</span>
      {variant === "solid" && (
        <span
          aria-hidden="true"
          className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#2563EB] text-white transition-all duration-500 group-hover/btn:rotate-45 group-hover/btn:bg-white group-hover/btn:text-[#2563EB]"
        >
          <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      )}
    </button>
  );
}
