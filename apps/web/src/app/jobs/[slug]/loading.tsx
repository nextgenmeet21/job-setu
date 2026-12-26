export default function JobDetailLoading() {
  return (
    <div
      className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-8"
      aria-busy="true"
      aria-label="Loading job details"
    >
      <div className="animate-pulse space-y-6">
        <div className="flex items-center justify-between">
          <div className="h-4 w-56 rounded bg-slate-200/80" />
          <div className="h-8 w-20 rounded-full bg-slate-200/80" />
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="h-6 w-36 rounded-full bg-slate-100" />
          <div className="mt-4 h-9 w-3/4 rounded-xl bg-slate-200/80" />
          <div className="mt-3 h-4 w-1/2 rounded bg-slate-100" />
          <div className="mt-6 flex flex-wrap gap-3">
            <div className="h-11 w-28 rounded-full bg-slate-100" />
            <div className="h-11 w-32 rounded-full bg-slate-100" />
            <div className="h-11 w-52 rounded-full bg-slate-200/80" />
          </div>
        </div>
        <div className="grid gap-6 lg:grid-cols-[1.55fr_1fr]">
          <div className="h-64 rounded-2xl border border-slate-200 bg-white" />
          <div className="h-64 rounded-2xl border border-slate-200 bg-white" />
        </div>
      </div>
    </div>
  );
}
