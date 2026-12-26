import Link from "next/link";
import {
  Briefcase,
  Building2,
  GraduationCap,
  Layers,
  MapPin,
} from "lucide-react";

export interface HubPillItem {
  name: string;
  slug: string;
}

export interface HomeHubBrowseProps {
  qualifications: HubPillItem[];
  roles: HubPillItem[];
  states: HubPillItem[];
  organisationTypes: HubPillItem[];
}

export function HomeHubBrowseSection({
  qualifications,
  roles,
  states,
  organisationTypes,
}: HomeHubBrowseProps) {
  const groups = [
    {
      title: "By Qualification",
      basePath: "/qualifications",
      icon: GraduationCap,
      items: qualifications,
    },
    {
      title: "By IT Role",
      basePath: "/roles",
      icon: Briefcase,
      items: roles,
    },
    {
      title: "By State",
      basePath: "/states",
      icon: MapPin,
      items: states,
    },
    {
      title: "By Organisation Type",
      basePath: "/organisation-types",
      icon: Building2,
      items: organisationTypes,
    },
  ];

  return (
    <section id="browse-hubs" className="bg-white py-14 sm:py-16">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-[#F8FAFC] px-4 py-1.5 text-xs font-bold text-[#2563EB] sm:text-sm">
            <Layers className="h-4 w-4" aria-hidden="true" />
            <span>Quick Hub Directory</span>
          </div>

          <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#0B192C] sm:text-4xl">
            Browse by Qualification, Role, State &amp; Sector
          </h2>

          <p className="mt-2.5 text-base font-medium leading-relaxed text-slate-600">
            Jump directly to dedicated public-sector IT job pages filtered by your degree, domain, state, or recruiting body.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
          {groups.map((group) => {
            const Icon = group.icon;
            return (
              <div
                key={group.title}
                className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC]/70 p-6"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-[#2563EB]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="font-display text-lg font-extrabold text-[#0B192C]">
                    {group.title}
                  </h3>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {group.items.map((item) => (
                    <Link
                      key={item.slug}
                      href={`${group.basePath}/${item.slug}`}
                      className="rounded-full border border-slate-200/80 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B192C] transition-colors hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                    >
                      {item.name}
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
