import {
  ShieldCheck,
  Sliders,
  Clock,
  BellRing,
  UserCheck,
  HeartHandshake,
} from "lucide-react";

import { WHY_CHOOSE_ITEMS } from "@/data/home-data";

const iconStyles: Record<
  string,
  { icon: React.ReactNode; color: string; background: string; accent: string }
> = {
  ShieldCheck: {
    icon: <ShieldCheck className="h-8 w-8 text-blue-600" />,
    color: "bg-blue-100/80",
    background: "bg-blue-100",
    accent: "border-b-blue-500",
  },
  Sliders: {
    icon: <Sliders className="h-8 w-8 text-green-600" />,
    color: "bg-green-100/80",
    background: "bg-green-100",
    accent: "border-b-green-500",
  },
  Clock: {
    icon: <Clock className="h-8 w-8 text-orange-500" />,
    color: "bg-orange-100/80",
    background: "bg-orange-100",
    accent: "border-b-orange-500",
  },
  BellRing: {
    icon: <BellRing className="h-8 w-8 text-purple-600" />,
    color: "bg-purple-100/80",
    background: "bg-purple-100",
    accent: "border-b-purple-600",
  },
  UserCheck: {
    icon: <UserCheck className="h-8 w-8 text-blue-600" />,
    color: "bg-blue-100/80",
    background: "bg-blue-100",
    accent: "border-b-blue-500",
  },
  HeartHandshake: {
    icon: <HeartHandshake className="h-8 w-8 text-pink-600" />,
    color: "bg-pink-100/80",
    background: "bg-pink-100",
    accent: "border-b-pink-500",
  },
};

export function WhyChooseSection() {
  return (
    <section
      id="why-choose"
      className="relative isolate overflow-hidden bg-white py-14 sm:py-16 lg:py-20"
    >
      {/* Soft Blue Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-[#dceeff] via-[#eef7ff]/70 to-transparent"
      />

      <div className="mx-auto max-w-[1550px] px-4 sm:px-10 lg:px-12">
        {/* Section Header */}
        <div className="mx-auto mb-10 max-w-4xl text-center sm:mb-12">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-blue-100 px-4 py-1.5 text-xs font-bold text-blue-700 sm:text-sm">
            <ShieldCheck className="h-4 w-4" />
            Why Job Setu
          </div>

          <h2 className="text-2xl font-extrabold tracking-tight text-[#102f57] sm:text-4xl lg:text-[46px]">
            Why Choose Job Setu
            <span
              className="relative mx-auto mt-1 block h-1.5 w-28 sm:w-32 rounded-full bg-[#f59e0b]"
              aria-hidden="true"
            />
          </h2>

          <p className="mt-3.5 text-base font-medium leading-relaxed text-[#405873] sm:text-lg">
            A smarter, simpler and more reliable way to discover government IT
            career opportunities.
          </p>
        </div>

        {/* Six Feature Cards: 3 Top + 3 Bottom */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
          {WHY_CHOOSE_ITEMS.map((item, index) => {
            const style = iconStyles[item.icon] ?? iconStyles.ShieldCheck;

            return (
              <div
                key={item.title}
                className={`group relative flex h-full min-h-[220px] sm:min-h-[225px] flex-col items-center justify-between rounded-2xl border border-[#e2ecf8] border-b-4 ${style.accent} bg-white/95 px-5 py-6 text-center shadow-xs transition-all duration-300 hover:-translate-y-1.5 hover:shadow-lg`}
              >
                {/* Number Badge */}
                <div
                  className={`absolute left-4 sm:left-5 top-4 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full ${
                    index === 1
                      ? "bg-green-500"
                      : index === 2
                        ? "bg-orange-500"
                        : index === 3
                          ? "bg-purple-600"
                          : index === 5
                            ? "bg-pink-500"
                            : "bg-blue-500"
                  } text-base sm:text-lg font-extrabold text-white shadow-md ring-4 ring-white`}
                >
                  {index + 1}
                </div>

                {/* Icon Circle */}
                <div
                  className={`mb-4 flex h-18 w-18 sm:h-20 sm:w-20 items-center justify-center rounded-full ${style.color} transition-transform duration-300 group-hover:scale-105`}
                >
                  {style.icon}
                </div>

                {/* Feature Title & Description */}
                <div className="flex-1 flex flex-col justify-center">
                  <h3 className="mb-2 text-lg font-extrabold leading-snug tracking-tight text-[#102f57] sm:text-xl">
                    {item.title}
                  </h3>

                  <p className="max-w-[360px] text-sm font-medium leading-relaxed text-[#344b68] sm:text-[15px]">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
