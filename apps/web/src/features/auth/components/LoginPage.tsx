
import Image from "next/image";
import {
    ArrowRight,
    BriefcaseBusiness,
    Bell,
    GraduationCap,
    Landmark,
    ShieldCheck,
    FileBadge,
    Mail,
} from "lucide-react";

const floatingItems = [
    {
        Icon: BriefcaseBusiness,
        position: "left-[5%] top-[24%]",
        color: "text-blue-600",
        bg: "bg-blue-50",
    },
    {
        Icon: GraduationCap,
        position: "right-[6%] top-[25%]",
        color: "text-emerald-600",
        bg: "bg-emerald-50",
    },
    {
        Icon: Bell,
        position: "left-[10%] top-[49%]",
        color: "text-orange-500",
        bg: "bg-orange-50",
    },
    {
        Icon: Landmark,
        position: "right-[10%] top-[48%]",
        color: "text-blue-600",
        bg: "bg-blue-50",
    },
    {
        Icon: FileBadge,
        position: "left-[7%] top-[70%]",
        color: "text-purple-600",
        bg: "bg-purple-50",
    },
    {
        Icon: ShieldCheck,
        position: "right-[7%] top-[70%]",
        color: "text-purple-600",
        bg: "bg-purple-50",
    },
];

function GoogleIcon() {
    return (
        <svg
            viewBox="0 0 48 48"
            width="21"
            height="21"
            aria-hidden="true"
        >
            <path
                fill="#4285F4"
                d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z"
            />
            <path
                fill="#34A853"
                d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.2A20 20 0 0 0 24 44Z"
            />
            <path
                fill="#FBBC05"
                d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.2H5.8a20 20 0 0 0 0 17.6l6.8-5.2Z"
            />
            <path
                fill="#EA4335"
                d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6 29.5 4 24 4A20 20 0 0 0 5.8 15.2l6.8 5.2C14.2 15.6 18.7 12 24 12Z"
            />
        </svg>
    );
}

export default function LoginPage() {
    return (
        <main className="relative flex min-h-dvh flex-col overflow-x-hidden bg-gradient-to-br from-[#f9f8ff] via-[#f5f8ff] to-[#e8f3ff] pb-[calc(4.5rem+env(safe-area-inset-bottom))] text-slate-900 lg:h-dvh lg:overflow-hidden lg:pb-0">

            {/* Background Decorations */}
            <div className="pointer-events-none absolute -right-32 -top-40 h-[430px] w-[430px] rounded-full border-[35px] border-blue-100/50 bg-blue-100/20" />

            <div className="pointer-events-none absolute -bottom-32 -left-28 h-[350px] w-[350px] rounded-full bg-blue-100/40 blur-2xl" />

            <div className="pointer-events-none absolute left-1/2 top-[30%] h-[480px] w-[480px] -translate-x-1/2 rounded-full border border-indigo-200/60" />

            {/* Floating Job Icons */}
            <div className="pointer-events-none absolute inset-0 hidden lg:block">
                {floatingItems.map(({ Icon, position, color, bg }, index) => (
                    <div
                        key={index}
                        className={`absolute ${position} flex h-[76px] w-[76px] items-center justify-center rounded-[22px] border border-white/80 ${bg} shadow-[0_12px_30px_rgba(59,130,246,0.12)]`}
                    >
                        <Icon size={36} strokeWidth={1.8} className={color} />
                    </div>
                ))}
            </div>

            {/* Header */}
            <header className="relative z-10 flex w-full shrink-0 items-center px-5 py-3 sm:px-8 sm:py-3 lg:px-16">
                <Image
                    src="/job-setu-logo.png"
                    alt="Job Setu - Government IT Jobs Platform"
                    width={340}
                    height={100}
                    priority
                    className="h-auto w-[220px] object-contain sm:w-[270px] lg:w-[290px]"
                />
            </header>

            {/* Main Content */}
            <section className="relative z-10 flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-4 py-3 sm:px-6">

                {/* Login Card */}
                <div className="my-auto w-full max-w-[540px] rounded-[30px] border border-white/90 bg-white/95 px-5 py-7 shadow-[0_20px_60px_rgba(76,110,180,0.16)] backdrop-blur-xl sm:px-9 sm:py-8 lg:px-10 lg:py-7">

                    {/* Official Badge */}
                    <div className="flex justify-center">
                        <div className="inline-flex items-center gap-2 rounded-full bg-blue-100/80 px-4 py-2 text-xs font-semibold text-blue-700 sm:text-sm">
                            <ShieldCheck size={17} />
                            Official Government Jobs Platform
                        </div>
                    </div>

                    {/* Heading */}
                    <div className="mt-5 text-center">
                        <h1 className="text-[27px] font-extrabold tracking-tight text-[#10264d] sm:text-3xl lg:text-[34px]">
                            Welcome to{" "}
                            <span className="text-blue-600">Job Setu</span>
                        </h1>

                        <p className="mt-2 text-sm text-slate-600 sm:text-base">
                            Login or create your account to get started
                        </p>
                    </div>

                    {/* Google Login */}
                    <button
                        type="button"
                        className="mt-7 flex min-h-[52px] w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 transition hover:border-blue-400 hover:bg-blue-50/50 sm:text-base"
                    >
                        <GoogleIcon />
                        Continue with Google
                    </button>

                    {/* Apple Login */}
                    <button
                        type="button"
                        className="mt-3 flex min-h-[52px] w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 transition hover:border-slate-500 hover:bg-slate-50 sm:text-base"
                    >
                        <svg
                            viewBox="0 0 24 24"
                            width="21"
                            height="21"
                            fill="currentColor"
                            aria-hidden="true"
                        >
                            <path d="M16.37 12.04c.02 2.08 1.83 2.77 1.85 2.78-.02.05-.29 1.01-.96 2-.58.86-1.19 1.71-2.14 1.73-.93.02-1.23-.56-2.29-.56-1.05 0-1.38.54-2.26.58-.91.03-1.6-.93-.88-1.79-1.19-1.72-2.1-4.87-.88-7 .6-1.05 1.67-1.71 2.83-1.73.88-.02 1.71.61 2.26.61.54 0 1.56-.75 2.63-.64.45.02 1.71.18 2.52 1.38-.06.04-1.51.88-1.48 2.64ZM14.7 6.44c.48-.58.81-1.38.72-2.18-.69.03-1.53.46-2.03 1.04-.45.52-.84 1.34-.73 2.12.77.06 1.56-.39 2.04-.98Z" />
                        </svg>
                        Continue with Apple
                    </button>

                    {/* Divider */}
                    <div className="my-6 flex items-center gap-4">
                        <div className="h-px flex-1 bg-slate-200" />
                        <span className="text-xs font-semibold text-slate-500">OR</span>
                        <div className="h-px flex-1 bg-slate-200" />
                    </div>

                    {/* Email OTP */}
                    <div>
                        <label
                            htmlFor="email"
                            className="mb-2 block text-sm font-bold text-slate-900"
                        >
                            Login with Email (OTP)
                        </label>

                        <div className="flex min-h-[52px] items-center gap-3 rounded-xl border border-slate-300 bg-white px-4 transition focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-100">
                            <Mail size={19} className="shrink-0 text-slate-500" />

                            <input
                                id="email"
                                type="email"
                                autoComplete="email"
                                placeholder="Enter your email address"
                                className="w-full min-w-0 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 sm:text-base"
                            />
                        </div>

                        <button
                            type="button"
                            className="mt-3 flex min-h-[52px] w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-700 px-4 text-sm font-bold text-white shadow-md shadow-blue-500/20 transition hover:from-blue-700 hover:to-indigo-800 sm:text-base"
                        >
                            Send OTP
                            <ArrowRight size={19} />
                        </button>

                        <p className="mt-2 text-center text-xs text-slate-500">
                            We&apos;ll send a 6-digit verification code to your inbox.
                        </p>
                    </div>

                    {/* Security Box */}
                    <div className="mt-5 flex items-center gap-3 rounded-2xl bg-blue-50 px-4 py-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-100">
                            <ShieldCheck size={24} className="text-blue-600" />
                        </div>

                        <div>
                            <h3 className="text-sm font-bold text-slate-900">
                                Your account is protected
                            </h3>

                            <p className="mt-1 text-xs leading-relaxed text-slate-600">
                                We use secure authentication to keep your data safe and secure.
                            </p>
                        </div>
                    </div>

                    {/* Legal Links */}
                    <p className="mt-5 text-center text-xs leading-5 text-slate-600 sm:text-sm">
                        By continuing, you agree to Job Setu&apos;
                        <br />
                        <a
                            href="/terms"
                            className="font-semibold text-blue-600 hover:underline"
                        >
                            Terms of Service
                        </a>
                        {" "}and{" "}
                        <a
                            href="/privacy"
                            className="font-semibold text-blue-600 hover:underline"
                        >
                            Privacy Policy
                        </a>.
                    </p>
                </div>
            </section>

            {/* Footer */}
            <footer className="relative z-10 mt-auto flex shrink-0 flex-col items-center justify-between gap-2 px-5 py-2 text-center text-[11px] text-slate-500 sm:flex-row sm:px-8 sm:text-left lg:px-10">
                <p>© 2026 Job Setu. All rights reserved.</p>

                <div className="flex items-center gap-4">
                    <a href="/privacy" className="transition hover:text-blue-600">
                        Privacy Policy
                    </a>

                    <span className="text-slate-300">|</span>

                    <a href="/terms" className="transition hover:text-blue-600">
                        Terms of Service
                    </a>
                </div>
            </footer>
        </main>
    );
}
