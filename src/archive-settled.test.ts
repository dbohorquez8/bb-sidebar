import { describe, expect, it } from "vitest";
import { selectArchiveCandidates, validArchiveSettledAfterDays } from "./archive-settled";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = 100 * DAY;

function select(
  threads: { id: string; parentThreadId: string | null }[],
  settledAt: Record<string, number | null>,
  options: { afterDays?: number; unsettled?: string[] } = {},
) {
  return selectArchiveCandidates({
    threads,
    afterDays: options.afterDays ?? 7,
    now: NOW,
    settledAtOf: (id) => settledAt[id] ?? null,
    isSettled: (id) => !(options.unsettled ?? []).includes(id),
  });
}

const solo = [{ id: "root", parentThreadId: null }];

describe("selectArchiveCandidates", () => {
  it("waits for the full age: 6 days 23 hours no, 7 days yes", () => {
    expect(select(solo, { root: NOW - (7 * DAY - HOUR) })).toEqual([]);
    expect(select(solo, { root: NOW - 7 * DAY })).toEqual([
      { rootId: "root", treeIds: ["root"], holds: [] },
    ]);
  });

  it("selects nothing when the setting is 0", () => {
    expect(select(solo, { root: 0 }, { afterDays: 0 })).toEqual([]);
  });

  it("skips a thread that has no settle time or is not settled", () => {
    expect(select(solo, {})).toEqual([]);
    expect(select(solo, { root: 0 }, { unsettled: ["root"] })).toEqual([]);
  });

  it("treats a thread whose parent is missing as a root", () => {
    const threads = [{ id: "orphan", parentThreadId: "gone" }];
    expect(select(threads, { orphan: 0 })).toEqual([
      { rootId: "orphan", treeIds: ["orphan"], holds: [] },
    ]);
  });

  it("never selects a child as a root and lists the whole tree under its root", () => {
    const threads = [
      { id: "root", parentThreadId: null },
      { id: "kid", parentThreadId: "root" },
      { id: "grandkid", parentThreadId: "kid" },
    ];
    const result = select(threads, { root: 0, kid: 0, grandkid: 0 });
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ rootId: "root", holds: [] });
    expect([...result[0]!.treeIds].sort()).toEqual(["grandkid", "kid", "root"]);
  });

  it("holds a tree whose child is not settled", () => {
    const threads = [
      { id: "root", parentThreadId: null },
      { id: "kid", parentThreadId: "root" },
    ];
    const result = select(threads, { root: 0, kid: 0 }, { unsettled: ["kid"] });
    expect(result[0]!.holds).toEqual([{ threadId: "kid", reason: "active-child" }]);
  });

  it("restarts the clock when a root is settled again", () => {
    expect(select(solo, { root: 0 })).toHaveLength(1);
    expect(select(solo, { root: NOW - DAY })).toEqual([]);
  });
});

describe("validArchiveSettledAfterDays", () => {
  it.each([0, 1, 7, 365])("accepts %s", (value) => {
    expect(validArchiveSettledAfterDays(value)).toBe(true);
  });
  it.each([-1, 366, 1.5, Number.NaN, "7", null, undefined])("rejects %s", (value) => {
    expect(validArchiveSettledAfterDays(value)).toBe(false);
  });
});
