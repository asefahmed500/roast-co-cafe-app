"use client";

import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/auth";
import { CafeProvider } from "@/lib/cafe";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <AuthProvider>
        <CafeProvider>
          {children}
          <Toaster position="top-center" />
        </CafeProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
