import { threadTreeIds } from "./thread-tree";
import type { OrchGroupEntry } from "./orch-progress/contract";

/**
 * The threads a stopped or queued lane still owns (WS-399): its coordinator and
 * every ticket thread its record names, plus every thread under them. The
 * sidebar neither auto-settles nor archives these. The hold ends when the lane
 * record stops saying stopped or queued: it continues, closes or is abandoned.
 */
export function laneHeldThreadIds(
  groups: readonly OrchGroupEntry[],
  threads: readonly { id: string; parentThreadId: string | null }[],
): Set<string> {
  const held = new Set<string>();
  for (const group of groups) {
    if (!group.readable || (group.laneState !== "stopped" && group.laneState !== "queued")) continue;
    const named = [group.caller, ...group.tickets.map((ticket) => ticket.threadId)];
    for (const id of named) {
      if (id === null) continue;
      for (const member of threadTreeIds(threads, id)) held.add(member);
    }
  }
  return held;
}

/**
 * Every lane record, or null when any of them may be missing: a host that could
 * not be read, or a record that could not be parsed. A stopped lane must never
 * lose its threads because its record was unreadable, so callers settle and
 * archive nothing on null.
 */
export function completeLaneRecords(result: {
  hosts: readonly { groups: readonly OrchGroupEntry[] }[];
  failedHostIds: readonly string[];
}): OrchGroupEntry[] | null {
  if (result.failedHostIds.length > 0) return null;
  const groups = result.hosts.flatMap((host) => host.groups);
  return groups.some((group) => !group.readable) ? null : groups;
}
