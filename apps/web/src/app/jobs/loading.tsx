export default function JobsLoading() {
  return (
    <div
      className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-8 lg:px-12"
      aria-busy="true"
      aria-label="Loading jobs listing"
    >
      <div className="animate-pulse space-y-6">
        <div className="h-4 w-32 rounded bg-slate-200/80" />
        <div className="space-y-2">
          <div className="h-9 w-72 rounded-xl bg-slate-200/80" />
          <div className="h-4 w-full max-w-xl rounded bg-slate-100" />
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-5">
          <div className="h-11 w-full rounded-xl bg-white" />
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-11 rounded-xl bg-white" />
            ))}
          </div>
        </div>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="rounded-2xl border border-slate-200/80 bg-white p-6"
            >
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-xl bg-slate-200/80" />
                <div className="space-y-2">
                  <div className="h-3.5 w-28 rounded bg-slate-200/80" />
                  <div className="h-3 w-20 rounded bg-slate-100" />
                </div>
              </div>
              <div className="mt-5 h-5 w-4/5 rounded bg-slate-200/80" />
              <div className="mt-3 h-4 w-3/5 rounded bg-slate-100" />
              <div className="mt-6 flex gap-2.5">
                <div className="h-10 flex-1 rounded-xl bg-slate-100" />
                <div className="h-10 flex-1 rounded-xl bg-slate-200/80" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
