import { threadTreeIds } from "./thread-tree";

/** Days a thread stays settled before the sidebar archives it. 0 turns it off. */
export const DEFAULT_ARCHIVE_SETTLED_AFTER_DAYS = 7;
export const MIN_ARCHIVE_SETTLED_AFTER_DAYS = 0;
export const MAX_ARCHIVE_SETTLED_AFTER_DAYS = 365;
const DAY_MS = 24 * 60 * 60 * 1_000;

/** Why a settled tree was left alone. The sidebar shows it next to the thread. */
export type ArchiveHoldReason = "running" | "unsaved-work" | "unchecked-work" | "active-child";

export const ARCHIVE_HOLD_LABEL: Record<ArchiveHoldReason, string> = {
  running: "running",
  "unsaved-work": "unsaved work",
  "unchecked-work": "not checked",
  "active-child": "child active",
};

export const ARCHIVE_HOLD_TOOLTIP: Record<ArchiveHoldReason, string> = {
  running: "Not archived: a thread in this tree is still running",
  "unsaved-work": "Not archived: a folder in this tree has unsaved or unmerged work",
  "unchecked-work": "Not archived: BB could not check a folder in this tree for unsaved work",
  "active-child": "Not archived: a child thread is not settled yet",
};

export interface ArchiveHold {
  threadId: string;
  reason: ArchiveHoldReason;
}

export interface ArchiveTreeThread {
  id: string;
  parentThreadId: string | null;
}

/** A settled root old enough to archive, with every thread under it. */
export interface ArchiveCandidate {
  rootId: string;
  treeIds: string[];
  holds: ArchiveHold[];
}

export function validArchiveSettledAfterDays(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= MIN_ARCHIVE_SETTLED_AFTER_DAYS &&
    value <= MAX_ARCHIVE_SETTLED_AFTER_DAYS
  );
}

/**
 * The settled roots whose settle is `afterDays` or more old. A tree is archived
 * whole or not at all: archiving a parent in BB archives its children, so a
 * held child holds its whole tree. `holds` lists what holds it, from age and
 * settle state alone; the caller adds what only BB can tell (running work and
 * unsaved files).
 *
 * The thread's own settle time decides the age, so a root that was settled
 * again later starts its seven days over.
 */
export function selectArchiveCandidates({
  threads,
  afterDays,
  now,
  settledAtOf,
  isSettled,
}: {
  threads: readonly ArchiveTreeThread[];
  afterDays: number;
  now: number;
  settledAtOf: (threadId: string) => number | null;
  isSettled: (threadId: string) => boolean;
}): ArchiveCandidate[] {
  if (afterDays <= 0) return [];
  const known = new Set(threads.map((thread) => thread.id));
  const candidates: ArchiveCandidate[] = [];
  for (const root of threads) {
    // A thread whose parent is gone from the list roots its own tree.
    if (root.parentThreadId !== null && known.has(root.parentThreadId)) continue;
    const settledAt = settledAtOf(root.id);
    if (settledAt === null || !isSettled(root.id) || now - settledAt < afterDays * DAY_MS) continue;
    const treeIds = threadTreeIds(threads, root.id);
    const holds: ArchiveHold[] = treeIds
      .filter((id) => !isSettled(id))
      .map((threadId) => ({ threadId, reason: "active-child" as const }));
    candidates.push({ rootId: root.id, treeIds, holds });
  }
  return candidates;
}
