"use client";

import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import {
  identifyUser,
  initAnalytics,
  resetAnalytics,
  track,
} from "@/lib/analytics/client";

// Start at module load (client only) so events fired by child effects on first
// render are not dropped: child effects run before this provider's effects.
initAnalytics();

/**
 * Starts browser analytics and ties events to the signed-in Supabase user id.
 * Place inside AuthProvider. Renders nothing; safe when no key is configured.
 */
export function AnalyticsProvider({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  useEffect(() => {
    initAnalytics();
  }, []);

  useEffect(() => {
    if (loading) return;
    if (user) {
      // Id only: no phone, name or email.
      identifyUser(user.id);
    } else {
      resetAnalytics();
    }
    track("session_state", { signed_in: !!user });
  }, [user, loading]);

  return <>{children}</>;
}
