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
