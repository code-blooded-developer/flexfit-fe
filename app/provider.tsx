"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import {
  isSessionExpired,
  type SessionStatus,
  useSessionStore,
} from "@/store/sessionStore";

const queryClient = new QueryClient();
const HEARTBEAT_MS = 5000;
const SESSION_ROUTES = ["/exercise", "/rest", "/complete"];

function resetExpiredSession(router: ReturnType<typeof useRouter>) {
  useSessionStore.getState().clear();
  const path = window.location.pathname;
  if (SESSION_ROUTES.some((route) => path.startsWith(route))) {
    router.replace("/workout");
  }
}

export default function AppProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js");
    }
  }, []);

  useEffect(() => {
    // The session store hydrates manually so the first client render matches
    // the server's empty state. Coming back from a reload or closed tab counts
    // as leaving: expire sessions idle for >24h, otherwise bank up to the
    // last active timestamp rather than accruing time while the tab was shut.
    const finish = () => {
      const session = useSessionStore.getState();
      if (session.hydrated) return;

      const now = Date.now();
      if (isSessionExpired(session, now)) {
        resetExpiredSession(router);
        useSessionStore.getState().setHydrated();
        return;
      }

      if (session.status === "running") {
        const freezeAt = session.lastActiveAt ?? session.runningSince ?? now;
        session.pause(freezeAt);
      }
      session.setHydrated();
    };

    const unsubscribe = useSessionStore.persist.onFinishHydration(finish);
    void Promise.resolve(useSessionStore.persist.rehydrate()).then(finish);

    return unsubscribe;
  }, [router]);

  useEffect(() => {
    let heartbeatId: number | null = null;

    const stopHeartbeat = () => {
      if (heartbeatId !== null) {
        window.clearInterval(heartbeatId);
        heartbeatId = null;
      }
    };

    const syncHeartbeat = (status: SessionStatus) => {
      if (status === "running" && document.visibilityState === "visible") {
        if (heartbeatId === null) {
          heartbeatId = window.setInterval(() => {
            const s = useSessionStore.getState();
            if (!s.hydrated || s.status !== "running") return;
            const now = Date.now();
            if (isSessionExpired(s, now)) {
              resetExpiredSession(router);
              return;
            }
            if (document.visibilityState === "visible") {
              s.touch(now);
            }
          }, HEARTBEAT_MS);
        }
      } else {
        stopHeartbeat();
      }
    };

    const freezeOrExpireOnLeave = () => {
      const s = useSessionStore.getState();
      if (!s.hydrated || s.status === "idle") return;
      const now = Date.now();
      if (isSessionExpired(s, now)) {
        s.clear();
        return;
      }
      if (s.status === "running") {
        const leaveAt =
          document.visibilityState === "hidden"
            ? (s.lastActiveAt ?? s.runningSince ?? now)
            : now;
        s.pause(leaveAt);
      }
    };

    const onVisibilityChange = () => {
      const s = useSessionStore.getState();
      if (s.hydrated && s.status !== "idle") {
        const now = Date.now();
        if (isSessionExpired(s, now)) {
          resetExpiredSession(router);
        } else if (s.status === "running") {
          s.touch(now);
        }
      }
      syncHeartbeat(useSessionStore.getState().status);
    };

    const onFocus = () => {
      const s = useSessionStore.getState();
      if (!s.hydrated || s.status === "idle") return;
      if (isSessionExpired(s, Date.now())) {
        resetExpiredSession(router);
      }
    };

    const unsubscribe = useSessionStore.subscribe((state) => {
      syncHeartbeat(state.status);
    });

    syncHeartbeat(useSessionStore.getState().status);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pagehide", freezeOrExpireOnLeave);
    window.addEventListener("beforeunload", freezeOrExpireOnLeave);

    return () => {
      stopHeartbeat();
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pagehide", freezeOrExpireOnLeave);
      window.removeEventListener("beforeunload", freezeOrExpireOnLeave);
    };
  }, [router]);

  return (
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary>{children}</ErrorBoundary>
    </QueryClientProvider>
  );
}
