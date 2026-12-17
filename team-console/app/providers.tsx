"use client";

import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/auth";
import { CafeProvider } from "@/lib/cafe";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <CafeProvider>
        {children}
        <Toaster position="top-right" richColors />
      </CafeProvider>
    </AuthProvider>
  );
}
