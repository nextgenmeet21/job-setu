export default function Loading() {
  return (
    <div
      className="flex min-h-[60vh] flex-col gap-5 p-6 sm:p-8"
      aria-busy="true"
      aria-label="Loading admin console"
    >
      <div className="animate-pulse space-y-5">
        <div className="h-24 rounded-2xl border border-slate-200 bg-white p-6" />
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
        <div className="h-72 rounded-2xl border border-slate-200 bg-white" />
      </div>
    </div>
  );
}
