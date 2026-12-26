import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <p className="text-sm font-bold text-[#2563EB]">404</p>
      <h1 className="mt-2 text-2xl font-extrabold text-[#0B192C]">Page not found</h1>
      <p className="mt-2 text-sm text-slate-600">
        The page you are looking for does not exist or has moved.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-[44px] items-center rounded-full bg-[#2563EB] px-6 text-sm font-bold text-white"
      >
        Go to home
      </Link>
    </main>
  );
}
