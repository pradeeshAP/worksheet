"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { LogoMark } from "@/components/shared/logo";
import { useAuth } from "@/contexts/auth-context";

export default function RootPage() {
  const { user, isReady } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (!isReady) return;
    router.replace(user ? "/dashboard" : "/login");
  }, [isReady, user, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <motion.div
        animate={{ scale: [1, 1.08, 1], opacity: [0.7, 1, 0.7] }}
        transition={{ repeat: Infinity, duration: 1.4, ease: "easeInOut" }}
      >
        <LogoMark className="size-12" />
      </motion.div>
    </div>
  );
}
