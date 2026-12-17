"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ConsoleShell } from "@/components/console-shell";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/lib/auth";

export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner className="size-6 text-muted-foreground" />
      </div>
    );
  }
  if (!user) return null;

  return <ConsoleShell user={user}>{children}</ConsoleShell>;
}
