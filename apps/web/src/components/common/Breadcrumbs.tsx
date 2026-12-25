import { Fragment } from "react";
import Link from "next/link";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

function getSiteOrigin(): string {
  return (
    process.env.NEXT_PUBLIC_WEB_URL?.replace(/\/$/, "") ||
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    "https://jobsetu.in"
  );
}

export function Breadcrumbs({
  items,
  className = "",
  includeJsonLd = true,
}: {
  items: BreadcrumbItem[];
  className?: string;
  includeJsonLd?: boolean;
}) {
  if (items.length === 0) return null;

  const origin = getSiteOrigin();
  const jsonLd = includeJsonLd
    ? {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: items.map((item, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: item.label,
          ...(item.href
            ? {
                item: item.href.startsWith("http")
                  ? item.href
                  : `${origin}${item.href.startsWith("/") ? item.href : `/${item.href}`}`,
              }
            : {}),
        })),
      }
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <nav
        aria-label="Breadcrumb"
        className={`flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 sm:text-sm ${className}`}
      >
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <Fragment key={`${item.label}-${idx}`}>
              {idx > 0 && (
                <span aria-hidden="true" className="text-slate-400 select-none">
                  /
                </span>
              )}
              {!isLast && item.href ? (
                <Link
                  href={item.href}
                  className="transition-colors hover:text-[#0866F5]"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className={
                    isLast
                      ? "line-clamp-1 font-semibold text-[#0B192C]"
                      : undefined
                  }
                >
                  {item.label}
                </span>
              )}
            </Fragment>
          );
        })}
      </nav>
    </>
  );
}
