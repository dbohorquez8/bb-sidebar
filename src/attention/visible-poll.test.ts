import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startVisiblePoll, type VisibilityDoc } from "./visible-poll";

function fakeDoc(state: string) {
  let listener: (() => void) | null = null;
  const doc: VisibilityDoc & { set(s: string): void } = {
    visibilityState: state,
    addEventListener: (_t, l) => { listener = l; },
    removeEventListener: () => { listener = null; },
    set(s) { doc.visibilityState = s; listener?.(); },
  };
  return doc;
}

describe("startVisiblePoll (WS-369)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("polls every interval while visible", () => {
    const run = vi.fn();
    startVisiblePoll(run, 10_000, fakeDoc("visible"));
    vi.advanceTimersByTime(30_000);
    expect(run).toHaveBeenCalledTimes(3);
  });

  it("does not poll while hidden, and catches up once on becoming visible", () => {
    const run = vi.fn();
    const doc = fakeDoc("hidden");
    startVisiblePoll(run, 10_000, doc);
    vi.advanceTimersByTime(60_000);
    expect(run).not.toHaveBeenCalled();
    doc.set("visible");
    expect(run).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10_000);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("stops polling when the window hides and when disposed", () => {
    const run = vi.fn();
    const doc = fakeDoc("visible");
    const dispose = startVisiblePoll(run, 10_000, doc);
    doc.set("hidden");
    vi.advanceTimersByTime(30_000);
    expect(run).not.toHaveBeenCalled();
    doc.set("visible");
    dispose();
    vi.advanceTimersByTime(30_000);
    expect(run).toHaveBeenCalledTimes(1);
  });
});
