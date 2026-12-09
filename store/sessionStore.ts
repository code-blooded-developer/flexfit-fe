import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { SessionStep } from "@/lib/session";

export const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export type SessionStatus = "idle" | "running" | "paused" | "completed";

export type RestState = {
  /** Epoch ms the countdown ends, or null while the session is paused. */
  endsAt: number | null;
  /** What is left on the clock — authoritative only while `endsAt` is null. */
  remainingMs: number;
  durationSeconds: number;
  /** Where rest ends up; null means the workout is finished. */
  next: SessionStep | null;
  /** Exercise that can still be logged from the rest screen, if any. */
  catchUpExerciseId: string | null;
  /** Exercise finished with "Done" — the rest screen offers an undo. */
  completedExerciseId: string | null;
};

type StartRestInput = {
  durationSeconds: number;
  next: SessionStep | null;
  catchUpExerciseId?: string | null;
  completedExerciseId?: string | null;
};

type SessionStore = {
  /** False until localStorage has been read, so pages don't guess. */
  hydrated: boolean;
  status: SessionStatus;
  workoutId: string | null;
  date: string | null;
  startedAt: number | null;
  completedAt: number | null;
  accumulatedMs: number;
  runningSince: number | null;
  /** Epoch ms of the most recent active session tick or interaction. */
  lastActiveAt: number | null;
  /** Exercises the user moved past without finishing. */
  skippedExerciseIds: string[];
  /** Exercises the user marked done, even if sets were left unlogged. */
  completedExerciseIds: string[];
  rest: RestState | null;

  setHydrated: () => void;
  start: (workoutId: string, date: string) => void;
  pause: (at?: number) => void;
  resume: () => void;
  finish: () => void;
  touch: (at?: number) => void;
  clear: () => void;
  skipExercise: (exerciseId: string) => void;
  completeExercise: (exerciseId: string) => void;
  uncompleteExercise: (exerciseId: string) => void;
  startRest: (input: StartRestInput) => void;
  clearRest: () => void;
};

const EMPTY = {
  status: "idle" as SessionStatus,
  workoutId: null,
  date: null,
  startedAt: null,
  completedAt: null,
  accumulatedMs: 0,
  runningSince: null,
  lastActiveAt: null,
  skippedExerciseIds: [] as string[],
  completedExerciseIds: [] as string[],
  rest: null,
};

function freezeRest(rest: RestState | null, now: number): RestState | null {
  if (!rest || rest.endsAt === null) return rest;
  return {
    ...rest,
    remainingMs: Math.max(rest.endsAt - now, 0),
    endsAt: null,
  };
}

function thawRest(rest: RestState | null, now: number): RestState | null {
  if (!rest || rest.endsAt !== null) return rest;
  return { ...rest, endsAt: now + rest.remainingMs };
}

export function isSessionExpired(
  state: {
    status: SessionStatus;
    lastActiveAt: number | null;
    runningSince: number | null;
    completedAt: number | null;
    startedAt: number | null;
  },
  now: number = Date.now(),
): boolean {
  if (state.status === "idle") return false;
  const anchor =
    state.lastActiveAt ??
    state.runningSince ??
    state.completedAt ??
    state.startedAt;
  if (anchor === null) return false;
  return now - anchor > SESSION_TTL_MS;
}

/**
 * Elapsed workout time. Banked milliseconds plus whatever has run since the
 * last resume — never a counter, so throttled timers can't lose time.
 */
export function sessionElapsedMs(state: {
  accumulatedMs: number;
  runningSince: number | null;
}): number {
  return (
    state.accumulatedMs +
    (state.runningSince !== null
      ? Math.max(Date.now() - state.runningSince, 0)
      : 0)
  );
}

export function restRemainingMs(rest: RestState): number {
  return rest.endsAt !== null
    ? Math.max(rest.endsAt - Date.now(), 0)
    : Math.max(rest.remainingMs, 0);
}

export const useSessionStore = create<SessionStore>()(
  persist(
    (set, get) => ({
      hydrated: false,
      ...EMPTY,

      setHydrated: () => set({ hydrated: true }),

      start: (workoutId, date) => {
        const now = Date.now();
        set({
          ...EMPTY,
          hydrated: get().hydrated,
          status: "running",
          workoutId,
          date,
          startedAt: now,
          runningSince: now,
          lastActiveAt: now,
        });
      },

      pause: (at) => {
        const state = get();
        if (state.status !== "running") return;
        const clampedNow = Math.min(at ?? Date.now(), Date.now());
        const elapsed =
          state.runningSince !== null
            ? Math.max(clampedNow - state.runningSince, 0)
            : 0;
        set({
          status: "paused",
          accumulatedMs: state.accumulatedMs + elapsed,
          runningSince: null,
          lastActiveAt: clampedNow,
          rest: freezeRest(state.rest, clampedNow),
        });
      },

      resume: () => {
        const state = get();
        if (state.status !== "paused") return;
        const now = Date.now();
        if (isSessionExpired(state, now)) {
          set({ ...EMPTY, hydrated: state.hydrated });
          return;
        }
        set({
          status: "running",
          runningSince: now,
          lastActiveAt: now,
          rest: thawRest(state.rest, now),
        });
      },

      finish: () => {
        const state = get();
        if (state.status === "idle" || state.status === "completed") return;
        const now = Date.now();
        set({
          status: "completed",
          completedAt: now,
          accumulatedMs:
            state.accumulatedMs +
            (state.runningSince !== null
              ? Math.max(now - state.runningSince, 0)
              : 0),
          runningSince: null,
          lastActiveAt: now,
          rest: null,
        });
      },

      touch: (at) => {
        const state = get();
        if (state.status === "idle") return;
        set({ lastActiveAt: Math.min(at ?? Date.now(), Date.now()) });
      },

      clear: () => set({ ...EMPTY, hydrated: get().hydrated }),

      skipExercise: (exerciseId) =>
        set((state) => ({
          lastActiveAt: Date.now(),
          completedExerciseIds: state.completedExerciseIds.filter(
            (id) => id !== exerciseId,
          ),
          skippedExerciseIds: state.skippedExerciseIds.includes(exerciseId)
            ? state.skippedExerciseIds
            : [...state.skippedExerciseIds, exerciseId],
        })),

      completeExercise: (exerciseId) =>
        set((state) => ({
          lastActiveAt: Date.now(),
          // Doing it after all wins over an earlier skip.
          skippedExerciseIds: state.skippedExerciseIds.filter(
            (id) => id !== exerciseId,
          ),
          completedExerciseIds: state.completedExerciseIds.includes(exerciseId)
            ? state.completedExerciseIds
            : [...state.completedExerciseIds, exerciseId],
        })),

      uncompleteExercise: (exerciseId) =>
        set((state) => ({
          lastActiveAt: Date.now(),
          completedExerciseIds: state.completedExerciseIds.filter(
            (id) => id !== exerciseId,
          ),
        })),

      startRest: ({
        durationSeconds,
        next,
        catchUpExerciseId = null,
        completedExerciseId = null,
      }) => {
        const now = Date.now();
        const durationMs = durationSeconds * 1000;
        set({
          lastActiveAt: now,
          rest: {
            endsAt: now + durationMs,
            remainingMs: durationMs,
            durationSeconds,
            next,
            catchUpExerciseId,
            completedExerciseId,
          },
        });
      },

      clearRest: () => set({ rest: null, lastActiveAt: Date.now() }),
    }),
    {
      name: "flexfit.session",
      version: 2,
      migrate: (persisted) => {
        const state = (persisted ?? {}) as Partial<SessionStore>;
        return {
          ...EMPTY,
          ...state,
          lastActiveAt:
            state.lastActiveAt ??
            state.runningSince ??
            state.completedAt ??
            state.startedAt ??
            null,
        };
      },
      // Read in app/provider.tsx so server and client render the same first frame.
      skipHydration: true,
      partialize: (state) => ({
        status: state.status,
        workoutId: state.workoutId,
        date: state.date,
        startedAt: state.startedAt,
        completedAt: state.completedAt,
        accumulatedMs: state.accumulatedMs,
        runningSince: state.runningSince,
        lastActiveAt: state.lastActiveAt,
        skippedExerciseIds: state.skippedExerciseIds,
        completedExerciseIds: state.completedExerciseIds,
        rest: state.rest,
      }),
    },
  ),
);
