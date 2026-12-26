export default function Loading() {
  return (
    <div
      className="mx-auto min-h-[60vh] max-w-[1440px] px-4 py-10 sm:px-8 lg:px-12"
      aria-busy="true"
      aria-label="Loading page"
    >
      <div className="animate-pulse space-y-6">
        <div className="h-4 w-48 rounded bg-slate-200/80" />
        <div className="space-y-3">
          <div className="h-9 w-2/3 max-w-md rounded-xl bg-slate-200/80" />
          <div className="h-4 w-full max-w-2xl rounded bg-slate-100" />
        </div>
        <div className="grid grid-cols-1 gap-5 pt-4 md:grid-cols-2 lg:grid-cols-3">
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
              <div className="mt-6 h-10 w-full rounded-xl bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
