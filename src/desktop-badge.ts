/**
 * Pure core of the desktop (taskbar) badge: which threads need the owner, and
 * which notifications to open or close to match (WS-288).
 */

export const BADGE_TAG_PREFIX = "bb-needs-you:";

export interface BadgeThread {
  id: string;
  parentThreadId: string | null;
  isArchived: boolean;
}

export function badgeTag(threadId: string): string {
  return `${BADGE_TAG_PREFIX}${threadId}`;
}

/** Top-level, non-archived threads the attention model marks as needing the owner. Child threads never count. */
export function needsYouThreadIds(
  threads: readonly BadgeThread[],
  isNeedsYou: (threadId: string) => boolean,
): string[] {
  return threads
    .filter((thread) => thread.parentThreadId == null && !thread.isArchived && isNeedsYou(thread.id))
    .map((thread) => thread.id);
}

/** What to open and close so `open` matches `wanted`. An id in both is left alone (never re-posted). */
export function diffBadge(
  open: Iterable<string>,
  wanted: Iterable<string>,
): { toOpen: string[]; toClose: string[] } {
  const openSet = new Set(open);
  const wantedSet = new Set(wanted);
  return {
    toOpen: [...wantedSet].filter((id) => !openSet.has(id)),
    toClose: [...openSet].filter((id) => !wantedSet.has(id)),
  };
}

/**
 * True inside the BB desktop app (its preload exposes `window.bbDesktop`). Only there does a web notification
 * land on this machine's taskbar icon; a browser viewing BB remotely must not post. Not tied to the chime's
 * elected sound window: that can be a remote browser, which would leave the desktop icon without a badge.
 */
export function isDesktopShellWindow(): boolean {
  return typeof window !== "undefined" && "bbDesktop" in window;
}
