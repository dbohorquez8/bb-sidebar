import { useEffect, useMemo, useRef } from "react";
import { useRealtimeConnectionState, useRpc } from "@get-bb/plugin-sdk/app";
import type { PluginSidebarThread } from "@get-bb/plugin-sdk";
import type { bbSidebarRpcContract } from "./server";
import type { AttentionModel } from "./useAttention";
import type { LifecycleApi } from "./useLifecycle";
import { useSoundSettings } from "./useSoundSettings";
import { useSoundWindows } from "./useSoundWindows";
import { useSoundWindow } from "./sounds/browser";
import {
  canStart,
  CUTOFF_MS,
  decidePlayback,
  isAudibleEntry,
  scheduleEntries,
  type ChimeEntry,
  type PlayRequest,
  type QuietPeriod,
  type ThreadSnapshot,
} from "./sounds";

/**
 * Composes the pure sound core for this window and starts sounds. Mounted
 * once, in ThreadInbox, after useAttention and useLifecycle. Calls no React
 * state setter: it reads hooks, writes refs, calls RPCs, schedules its own
 * timers, and starts sounds.
 *
 * Render-loop guard (plan App contract): every piece of state lives in a ref;
 * the entry effect runs on `snapshot` only and reads settings, put-away
 * records, and the windows snapshot through refs assigned during render; at
 * most one playback timer is pending per window.
 */
export function useChime({
  threads,
  attention,
  lifecycle,
  activeThreadId,
}: {
  threads: readonly PluginSidebarThread[];
  attention: AttentionModel;
  lifecycle: LifecycleApi;
  activeThreadId: string | null;
}): { isPlayingWindow: boolean } {
  const soundWindow = useSoundWindow();
  const { settings } = useSoundSettings();
  const windows = useSoundWindows(soundWindow, activeThreadId);
  const connectionState = useRealtimeConnectionState();
  const rpc = useRpc<typeof bbSidebarRpcContract>();

  const snapshot = useMemo<ThreadSnapshot>(
    () => ({
      statuses: attention.chimeStatuses,
      createdAt: new Map(threads.map((thread) => [thread.id, thread.createdAt] as const)),
      archived: new Set(threads.filter((thread) => thread.isArchived).map((thread) => thread.id)),
    }),
    [attention.chimeStatuses, threads],
  );

  // Child threads report to their parent, not to the owner: they never play.
  const childIds = useMemo(
    () => new Set(threads.filter((thread) => thread.parentThreadId != null).map((thread) => thread.id)),
    [threads],
  );

  // Same-render values, read by effects and timers without triggering them.
  const current = useRef({ soundWindow, settings, windows, lifecycle, snapshot, rpc, childIds, attention });
  current.current = { soundWindow, settings, windows, lifecycle, snapshot, rpc, childIds, attention };

  const quietRef = useRef<QuietPeriod | null>(null);
  const pendingRef = useRef<PlayRequest[]>([]);
  const previousActiveThreadIdRef = useRef(activeThreadId);
  const timerRef = useRef<{ clock: typeof soundWindow.clock; handle: unknown } | null>(null);
  const claimsRef = useRef(new Set<string>());
  const mountedRef = useRef(true);

  const clearTimer = () => {
    if (timerRef.current) timerRef.current.clock.clearTimeout(timerRef.current.handle);
    timerRef.current = null;
  };

  const claimAndPlay = async (play: PlayRequest) => {
    const { soundWindow: w, rpc: client } = current.current;
    const key = `${play.threadId}\0${play.status}\0${play.learnedAt}`;
    if (claimsRef.current.has(key)) return;
    claimsRef.current.add(key);
    let granted = false;
    try {
      ({ granted } = await client.call("claimSoundPlay", {
        windowId: w.windowId,
        threadId: play.threadId,
        status: play.status,
      }));
    } catch {
      granted = false; // A failed claim is a denied one.
    } finally {
      claimsRef.current.delete(key);
    }
    if (!granted || !mountedRef.current) return;
    // The claim can resolve late (a slow server, a sleeping computer): the
    // 3-second cutoff holds at the moment the sound would start.
    if (!canStart(play, w.clock.now())) return;
    // A sound that cannot start changes nothing else.
    w.output.play(play.sound, play.volume).catch(() => undefined);
  };

  const runPlaybackRef = useRef<() => void>(() => {});
  runPlaybackRef.current = () => {
    clearTimer();
    if (!mountedRef.current) return;
    const { soundWindow: w, windows: soundWindows, lifecycle: life, snapshot: snap } = current.current;
    const now = w.clock.now();
    const { start, keep } = decidePlayback(pendingRef.current, {
      now,
      isPlayingWindow: soundWindows.isPlayingWindow,
      // A thread the composer has a card for is tracked even before the next render adds it to the snapshot.
      isTracked: (threadId) => (snap.statuses.has(threadId) || (current.current.attention.hasCard?.(threadId) ?? false)) && !snap.archived.has(threadId),
      isPutAway: (threadId) => life.putAwayFor(threadId, now),
    });
    pendingRef.current = keep;
    for (const play of start) void claimAndPlay(play);
    if (keep.length > 0) {
      const oldest = Math.min(...keep.map((play) => play.learnedAt));
      const handle = w.clock.setTimeout(() => runPlaybackRef.current(), oldest + CUTOFF_MS - now + 1);
      timerRef.current = { clock: w.clock, handle };
    }
  };

  // Entries: the composer decides when a chime is due (class change, settled file, no baseline chime) and
  // calls `play`; each play goes through the audible, quiet-period, and window pipeline below.
  useEffect(() => {
    if (!attention.onChime) return undefined;
    return attention.onChime((sound, threadId) => {
      const { soundWindow: w, settings: soundSettings, windows: soundWindows, lifecycle: life, childIds } = current.current;
      const at = w.clock.now();
      const entry: ChimeEntry = { threadId, status: sound, learnedAt: at };
      const audible = isAudibleEntry(entry, {
        settings: soundSettings,
        putAway: life.putAwayFor(threadId, at),
        activeThreadId: soundWindows.activeThreadId,
        isChild: childIds.has(threadId),
      });
      if (!audible) return;
      const scheduled = scheduleEntries(quietRef.current, [entry], soundSettings);
      quietRef.current = scheduled.quiet;
      pendingRef.current = [...pendingRef.current, ...scheduled.plays];
      runPlaybackRef.current();
    });
  }, [attention.onChime]);

  // Playback: when this window is elected, the thread list changes, or a
  // thread is put away while its play waits.
  useEffect(() => {
    runPlaybackRef.current();
  }, [windows.isPlayingWindow, snapshot, lifecycle.putAwayRecords]);

  // A lost connection drops the plays still waiting.
  useEffect(() => {
    if (connectionState !== "connected") {
      pendingRef.current = [];
      clearTimer();
    }
  }, [connectionState]);

  // Opening a put-away thread in the focused pane takes it back. The first
  // route value this mount sees is not an opening.
  useEffect(() => {
    if (activeThreadId === previousActiveThreadIdRef.current) return;
    previousActiveThreadIdRef.current = activeThreadId;
    if (activeThreadId !== null) void current.current.lifecycle.takeBack(activeThreadId);
  }, [activeThreadId]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimer();
    };
  }, []);

  return { isPlayingWindow: windows.isPlayingWindow };
}
