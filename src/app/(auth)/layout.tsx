"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import { Logo, LogoMark } from "@/components/shared/logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { COMPANY } from "@/constants";
import { useAuth } from "@/contexts/auth-context";

const HIGHLIGHTS = [
  { icon: CheckCircle2, title: "One update, every day", text: "Structured daily work logs with reviews and threaded discussion." },
  { icon: ShieldCheck, title: "Role-based control", text: "Granular permissions for admins and employees across the workspace." },
  { icon: Sparkles, title: "Insightful dashboards", text: "Live productivity trends, attendance and team activity at a glance." },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const { user, isReady } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (isReady && user) router.replace("/dashboard");
  }, [isReady, user, router]);

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-primary via-violet-600 to-indigo-700 p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 opacity-30 [background-image:radial-gradient(circle_at_20%_20%,white_1px,transparent_1px)] [background-size:26px_26px]" />
        <div className="absolute -right-16 top-10 size-72 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-20 -left-10 size-80 rounded-full bg-indigo-400/20 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <LogoMark className="bg-white/15 backdrop-blur" />
          <div>
            <div className="text-sm font-bold tracking-tight">{COMPANY.name}</div>
            <div className="text-[11px] font-medium uppercase tracking-wide text-white/70">
              {COMPANY.product}
            </div>
          </div>
        </div>

        <div className="relative max-w-md space-y-8">
          <div className="space-y-3">
            <h2 className="text-3xl font-bold leading-tight tracking-tight">
              The operating system for your team&apos;s daily work.
            </h2>
            <p className="text-white/80">{COMPANY.tagline}</p>
          </div>
          <div className="space-y-4">
            {HIGHLIGHTS.map((h, i) => (
              <motion.div
                key={h.title}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 + i * 0.12 }}
                className="flex gap-3"
              >
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/15 backdrop-blur">
                  <h.icon className="size-5" />
                </div>
                <div>
                  <p className="font-semibold">{h.title}</p>
                  <p className="text-sm text-white/75">{h.text}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        <div className="relative flex items-center gap-2 text-xs text-white/60">
          <ShieldCheck className="size-4" />
          Role-based access · Session controls · Admin-issued invites only
        </div>
      </div>

      {/* Form panel */}
      <div className="relative flex flex-col">
        <div className="flex items-center justify-between p-6">
          <div className="lg:hidden">
            <Logo />
          </div>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center px-6 pb-12">
          <div className="w-full max-w-sm">{children}</div>
        </div>
      </div>
    </div>
  );
}
