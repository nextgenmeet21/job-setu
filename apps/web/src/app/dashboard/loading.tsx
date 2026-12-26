export default function DashboardLoading() {
  return (
    <div
      className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-8"
      aria-busy="true"
      aria-label="Loading candidate dashboard"
    >
      <div className="animate-pulse space-y-6">
        <div className="h-24 rounded-2xl border border-slate-200 bg-white p-6" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-52 rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      </div>
    </div>
  );
}
