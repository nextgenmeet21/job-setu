import {
  Building2,
  MapPin,
  GraduationCap,
  Briefcase,
  Clock,
  ExternalLink,
  ShieldCheck,
  IndianRupee,
  Users,
} from "lucide-react";
import type { JobListing } from "@/data/home-data";

interface JobCardProps {
  job: JobListing;
}

export function JobCard({ job }: JobCardProps) {
  // Org Type badge colors
  const getOrgBadgeStyle = (type: JobListing["orgType"]) => {
    switch (type) {
      case "Central Govt":
        return "bg-blue-50 text-blue-700 border-blue-200";
      case "PSU":
        return "bg-sky-50 text-sky-700 border-sky-200";
      case "Public Sector Bank":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "State Govt":
        return "bg-purple-50 text-purple-700 border-purple-200";
      default:
        return "bg-slate-50 text-slate-700 border-slate-200";
    }
  };

  return (
    <article className="group relative flex flex-col justify-between bg-white rounded-2xl border border-slate-200/90 hover:border-slate-300 p-5 sm:p-6 shadow-xs hover:shadow-md transition-all duration-200">
      <div>
        {/* Top Header: Organization & Badges */}
        <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0 group-hover:bg-blue-50 group-hover:text-blue-700 transition-colors">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-900 leading-tight">
                {job.organization}
              </h4>
              <p className="text-[11px] text-slate-500 font-medium truncate max-w-xs sm:max-w-sm">
                {job.department}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${getOrgBadgeStyle(
                job.orgType
              )}`}
            >
              {job.orgType}
            </span>

            {job.isVerified && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                Verified
              </span>
            )}
          </div>
        </div>

        {/* Job Title */}
        <h3 className="text-base sm:text-lg font-bold text-[#0a192f] group-hover:text-orange-600 transition-colors line-clamp-2 mb-3">
          {job.title}
        </h3>

        {/* Key Job Attributes Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 py-3 border-y border-slate-100 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="truncate">{job.location}</span>
          </div>

          <div className="flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="truncate" title={job.qualifications}>
              {job.qualifications}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="truncate">{job.experience}</span>
          </div>

          <div className="flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="truncate font-medium text-slate-800">{job.payScale}</span>
          </div>
        </div>

        {/* Micro Meta: Vacancies & Category */}
        <div className="flex items-center justify-between text-xs text-slate-500 pt-2.5">
          <span className="flex items-center gap-1 font-medium">
            <Users className="w-3.5 h-3.5 text-slate-400" />
            <strong className="text-slate-800">{job.vacancies}</strong> Vacancies
          </span>
          <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[11px] font-medium">
            {job.category}
          </span>
        </div>
      </div>

      {/* Card Footer: Deadline & Action Buttons */}
      <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        {/* Deadline pill */}
        <div className="flex items-center gap-1.5 text-xs">
          <Clock className={`w-3.5 h-3.5 ${job.isClosingSoon ? "text-amber-600" : "text-slate-400"}`} />
          <span className="text-slate-500">Apply by:</span>
          <span
            className={`font-semibold ${
              job.isClosingSoon
                ? "text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 flex items-center gap-1"
                : "text-slate-800"
            }`}
          >
            {job.deadline}
            {job.isClosingSoon && (
              <span className="text-[10px] text-amber-700 font-bold uppercase">(Closing Soon)</span>
            )}
          </span>
        </div>

        {/* Action Button */}
        <div className="w-full sm:w-auto flex items-center gap-2">
          <a
            href={job.officialNotificationUrl}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-orange-50 hover:text-orange-600 rounded-xl transition-colors border border-slate-200"
            title="Download official recruitment notification PDF"
          >
            <span>Official Gazette</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href="#create-account"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0a192f] hover:bg-orange-600 rounded-xl transition-colors shadow-xs"
          >
            Check Eligibility
          </a>
        </div>
      </div>
    </article>
  );
}
