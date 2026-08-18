"use client";

import * as React from "react";
import { ThemeProvider } from "next-themes";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/contexts/auth-context";
import { AppProvider } from "@/contexts/app-context";
import { applyCustomTheme, getCustomTheme } from "@/lib/theme-customizer";

function CustomThemeApplier() {
  React.useEffect(() => {
    applyCustomTheme(getCustomTheme());
  }, []);
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <CustomThemeApplier />
      <AuthProvider>
        <AppProvider>
          <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
          <Toaster />
        </AppProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
