import { describe, expect, it } from "vitest";
import { cardFor } from "./card";
import { waitingCause } from "./waiting-cause";

const none = { agents: 0, commands: 0, workflows: 0, childThreads: 0, phase: null };

describe("waitingCause (WS-359)", () => {
  it("names a test gate, a land, a command, children, a worker, a workflow", () => {
    expect(waitingCause({ ...none, commands: 1, phase: "Gates" })).toBe("a test gate");
    expect(waitingCause({ ...none, commands: 1, phase: "Landing" })).toBe("a land");
    expect(waitingCause({ ...none, commands: 2 })).toBe("2 commands");
    expect(waitingCause({ ...none, childThreads: 1 })).toBe("a child thread");
    expect(waitingCause({ ...none, childThreads: 3 })).toBe("3 child threads");
    expect(waitingCause({ ...none, agents: 1 })).toBe("a worker");
    expect(waitingCause({ ...none, workflows: 1 })).toBe("a workflow");
  });
  it("is null with nothing live", () => {
    expect(waitingCause(none)).toBeNull();
  });
});

describe("Waiting card cause (WS-359)", () => {
  const file = (kind: string) => `kind: ${kind}\nstate: Waiting\n`;
  it("shows the cause in the cause field", () => {
    const card = cardFor({ id: "t", file: null, facts: { background: 1, commands: 1 }, isChild: false });
    expect(card.word).toBe("Waiting");
    expect(card.cause).toBe("on a command");
  });
  it("a child with only a stale reply marker stops showing Waiting", () => {
    const card = cardFor({ id: "c", file: file("worker"), isChild: true, facts: { silentMin: 999 }, historyFacts: { latestOwnerAt: null, clearedAt: null, turnStartedAt: 1, turnEndedAt: 2, needsYouBlockAt: null, closing: "working", closingEndWord: null, lastActivityAt: 2 } });
    expect(card.word).not.toBe("Waiting");
  });
  it("a fresh reply marker with no live work shows no cause text (WS-390)", () => {
    const card = cardFor({ id: "c", file: null, isChild: false, facts: { silentMin: 0 }, historyFacts: { latestOwnerAt: null, clearedAt: null, turnStartedAt: 1, turnEndedAt: 2, needsYouBlockAt: null, closing: "working", closingEndWord: null, lastActivityAt: 2 } });
    expect(card.word).toBe("Waiting");
    expect(card.cause).toBeUndefined();
  });
  it("real causes still show: a gate, a child thread (WS-390)", () => {
    const gate = cardFor({ id: "g", file: ["---", "kind: orchestrator", "role:", "phase: Gates", "state: Waiting", "state-check: verified", "counts:", "updated: 2026-12-09T20:00:00Z", "---", ""].join("\n"), isChild: false, facts: { background: 1, commands: 1 } });
    expect(gate.cause).toBe("on a test gate");
    const kid = cardFor({ id: "k", file: null, isChild: false, facts: {}, children: [{ id: "c", facts: { turnRunning: true } }] });
    expect(kid.cause).toBe("on a child thread");
  });
});
