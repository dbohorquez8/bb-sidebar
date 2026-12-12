import { describe, expect, it } from "vitest";
import { selectArchiveCandidates } from "./archive-settled";
import { decideAutoSettle, type AutoSettleThread } from "./auto-settle";
import { completeLaneRecords, laneHeldThreadIds } from "./lane-hold";
import { parseLedger } from "./orch-progress/ledger";
import type { OrchGroupEntry } from "./orch-progress/contract";

const DAY = 24 * 60 * 60 * 1_000;

function group(extra: Record<string, unknown>): OrchGroupEntry {
  const header = {
    caller: "lead",
    tickets: ["T-1"],
    state: { "T-1": { thread_id: "worker" } },
    ...extra,
  };
  const content = `<!-- orchestrate-ledger-json\n${JSON.stringify(header)}\n-->\n# Ledger\n`;
  return parseLedger(content, "group-1", 0);
}

const threads = [
  { id: "lead", parentThreadId: null },
  { id: "worker", parentThreadId: "lead" },
  { id: "reviewer", parentThreadId: "worker" },
  { id: "solo", parentThreadId: null },
];

const quiet: AutoSettleThread = {
  activity: {
    activeBackgroundAgentCount: 0,
    activeBackgroundCommandCount: 0,
    activeGoalCount: 0,
    activePlanModeCount: 0,
    activeWorkflowCount: 0,
  },
  createdAt: 0,
  hasPendingInteraction: false,
  latestAttentionAt: 0,
  pinnedAt: null,
  queuedWork: "none",
  status: "idle",
  updatedAt: 0,
};
const lifecycle = { settledAt: null, settledOverride: null, snoozedUntil: null };
const policy = { afterDays: 3, onMerge: true };

describe("lane hold (WS-399)", () => {
  it("reads stopped and queued from the lane record, and nothing once the lane ended", () => {
    expect(group({ lane_state: "stopped" })).toMatchObject({ laneState: "stopped" });
    expect(group({ lane_state: "queued" })).toMatchObject({ laneState: "queued" });
    expect(group({ lane_state: "stopped", ended: { at: "2026-12-12T00:00:00Z" } })).toMatchObject({ laneState: null });
    expect(group({ lane_state: "running" })).toMatchObject({ laneState: null });
    expect(group({})).toMatchObject({ laneState: null });
  });

  it("holds the coordinator, the ticket threads and every thread under them, and no other thread", () => {
    const held = laneHeldThreadIds([group({ lane_state: "stopped" })], threads);
    expect([...held].sort()).toEqual(["lead", "reviewer", "worker"]);
  });

  it("holds nothing for a running, closed or unreadable lane record (a thread of no lane behaves as today)", () => {
    expect(laneHeldThreadIds([group({})], threads).size).toBe(0);
    expect(laneHeldThreadIds([group({ lane_state: "stopped", ended: { at: "x" } })], threads).size).toBe(0);
    expect(laneHeldThreadIds([{ readable: false, groupId: "g", mtimeMs: 0 }], threads).size).toBe(0);
  });

  it("reports no records at all when a host failed or a record is unreadable, so callers hold everything", () => {
    const ok = group({ lane_state: "stopped" });
    expect(completeLaneRecords({ hosts: [{ groups: [ok] }], failedHostIds: [] })).toEqual([ok]);
    expect(completeLaneRecords({ hosts: [{ groups: [ok] }], failedHostIds: ["host_2"] })).toBeNull();
    expect(
      completeLaneRecords({ hosts: [{ groups: [{ readable: false, groupId: "g", mtimeMs: 0 }] }], failedHostIds: [] }),
    ).toBeNull();
  });

  it("simulates a stopped lane for 10 days: its threads are never settled and never archived", () => {
    const held = laneHeldThreadIds([group({ lane_state: "stopped" })], threads);
    for (let day = 1; day <= 10; day += 1) {
      const now = day * DAY;
      for (const id of held) {
        const decision = decideAutoSettle({
          lifecycle,
          now,
          pullRequest: { outcome: "absent" },
          settings: policy,
          thread: quiet,
          laneHeld: held.has(id),
        });
        expect(decision).toBe("keep");
      }
      // Even a tree settled by hand on day 0 is not archived by the 7-day step.
      const candidates = selectArchiveCandidates({
        threads,
        afterDays: 7,
        now,
        settledAtOf: () => 0,
        isSettled: () => true,
        isLaneHeld: (id) => held.has(id),
      });
      const lane = candidates.find((candidate) => candidate.rootId === "lead");
      if (day >= 7) {
        expect(lane?.holds.some((hold) => hold.reason === "lane-held")).toBe(true);
      }
      // A thread of no lane behaves as today.
      const solo = candidates.find((candidate) => candidate.rootId === "solo");
      if (day >= 7) expect(solo?.holds).toEqual([]);
    }
  });

  it("settles and archives the same threads normally once the lane closed", () => {
    const closed = laneHeldThreadIds([group({ lane_state: "stopped", ended: { at: "x" } })], threads);
    expect(
      decideAutoSettle({
        lifecycle,
        now: 10 * DAY,
        pullRequest: { outcome: "absent" },
        settings: policy,
        thread: quiet,
        laneHeld: closed.has("lead"),
      }),
    ).toBe("settle");
    const lane = selectArchiveCandidates({
      threads,
      afterDays: 7,
      now: 10 * DAY,
      settledAtOf: () => 0,
      isSettled: () => true,
      isLaneHeld: (id) => closed.has(id),
    }).find((candidate) => candidate.rootId === "lead");
    expect(lane?.holds).toEqual([]);
  });

  it("unsettles a thread an earlier pass settled when its lane is now held", () => {
    expect(
      decideAutoSettle({
        lifecycle: { ...lifecycle, settledAt: 5 * DAY },
        now: 6 * DAY,
        pullRequest: { outcome: "absent" },
        settings: policy,
        thread: quiet,
        laneHeld: true,
      }),
    ).toBe("unsettle");
  });
});
