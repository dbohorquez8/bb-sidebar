import { useEffect, useMemo, useRef } from "react";
import type { PluginSidebarThread } from "@get-bb/plugin-sdk";
import type { AttentionModel } from "./useAttention";
import { badgeTag, diffBadge, needsYouThreadIds } from "./desktop-badge";

interface NotificationLike {
  close(): void;
}
interface NotificationCtor {
  new (title: string, options?: { tag?: string; silent?: boolean; body?: string }): NotificationLike;
  permission: string;
  requestPermission?: () => Promise<string> | void;
}

function notificationApi(): NotificationCtor | null {
  const api = (globalThis as { Notification?: NotificationCtor }).Notification;
  return typeof api === "function" ? api : null;
}

/**
 * Keeps one silent desktop notification open per top-level thread that needs
 * the owner; a desktop panel that counts a window's notifications shows that
 * count as a badge on the app icon. Mounted once, in ThreadInbox, next to
 * useChime. Only windows inside the BB desktop app post (a remote browser must not raise OS notifications on its own device); several desktop windows post the same tags, which the OS replaces, so counts are not doubled.
 *
 * Render-loop guard: calls no React state setter. Open notifications live in
 * a ref; the effect runs only when the wanted set changes. No observers.
 */
export function useDesktopBadge({
  threads,
  attention,
  postsBadge,
}: {
  threads: readonly PluginSidebarThread[];
  attention: AttentionModel;
  postsBadge: boolean;
}): void {
  const wantedKey = useMemo(
    () => needsYouThreadIds(threads, attention.isNeedsYou).sort().join("\n"),
    [threads, attention],
  );
  const titles = useRef(new Map<string, string>());
  titles.current = new Map(threads.map((thread) => [thread.id, thread.displayTitle] as const));
  const openRef = useRef(new Map<string, NotificationLike>());
  const askedRef = useRef(false);

  const closeAll = () => {
    for (const note of openRef.current.values()) {
      try {
        note.close();
      } catch {
        void 0;
      }
    }
    openRef.current = new Map();
  };

  const inputs = useRef({ wantedKey, postsBadge });
  inputs.current = { wantedKey, postsBadge };
  const syncRef = useRef<() => void>(() => {});
  syncRef.current = () => {
    const { wantedKey: key, postsBadge: playing } = inputs.current;
    const api = notificationApi();
    if (!api) return;
    try {
      if (!playing) {
        closeAll();
        return;
      }
      if (api.permission === "default") {
        // Ask once; a grant re-runs the sync (no state setter involved).
        if (!askedRef.current) {
          askedRef.current = true;
          void Promise.resolve(api.requestPermission?.())
            .then(() => syncRef.current())
            .catch(() => undefined);
        }
        return;
      }
      if (api.permission !== "granted") {
        closeAll();
        return;
      }
      const wanted = key === "" ? [] : key.split("\n");
      const { toOpen, toClose } = diffBadge(openRef.current.keys(), wanted);
      for (const id of toClose) {
        try {
          openRef.current.get(id)?.close();
        } catch {
          void 0;
        }
        openRef.current.delete(id);
      }
      for (const id of toOpen) {
        openRef.current.set(
          id,
          new api(titles.current.get(id) ?? "Thread needs you", {
            tag: badgeTag(id),
            silent: true,
            body: "Needs you",
          }),
        );
      }
    } catch {
      void 0; // A notification that cannot post changes nothing else.
    }
  };
  useEffect(() => {
    syncRef.current();
  }, [wantedKey, postsBadge]);

  // Unmount is skipped on reload (Ctrl+R) and page exit; close on pagehide too, or the tray keeps orphans the
  // next page never owned and the badge over-counts.
  useEffect(() => {
    const onPageHide = () => closeAll();
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      closeAll();
    };
  }, []);
}
