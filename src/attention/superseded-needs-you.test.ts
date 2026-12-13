import { describe, expect, it } from "vitest";
import { cardFor, nextMemory, type CardInput, type SavedMemory } from "./card";

// WS-274: a status-file Needs you that the same turn overwrites is not remembered.
const at = (time: string): number => Date.parse(`2026-11-28T${time}Z`);
const file = (state: string, time: string): string =>
  ["---", "kind: implementer", "role:", "phase:", `state: ${state}`, "state-check: verified", "counts:", `updated: 2026-11-28T${time}Z`, "---", ""].join("\n");

const history = (turnStartedAt: string, needsYouBlockAt: number | null = null): CardInput["historyFacts"] => ({
  latestOwnerAt: at("14:49:30"),
  clearedAt: null,
  turnStartedAt: at(turnStartedAt),
  turnEndedAt: null,
  needsYouBlockAt,
  closing: null,
  closingEndWord: null,
  lastActivityAt: null,
});

/** One read of the sidebar: the card shown and the memory it stores. */
function read(input: CardInput, saved: SavedMemory = {}) {
  const full = { ...input, saved };
  const card = cardFor(full);
  return { word: card.word, saved: nextMemory(full, card) };
}

const midTurn = { file: file("Needs you", "14:50:32"), historyFacts: history("14:49:31") };

describe("WS-274 superseded file Needs you", () => {
  it("shows Needs you while the file says it", () => {
    expect(read(midTurn)).toMatchObject({ word: "Needs you", saved: { needsYouAt: at("14:50:32") } });
  });

  it("drops it when a later write in the same turn says something else", () => {
    const after = read({ ...midTurn, file: file("Waiting", "14:50:58") }, read(midTurn).saved);
    expect(after.word).not.toBe("Needs you");
    expect(after.saved.needsYouAt).toBeNull();
  });

  it("keeps it when the later write belongs to a later turn (WS-268)", () => {
    const after = read({ file: file("Waiting", "14:55:10"), historyFacts: history("14:55:00") }, read(midTurn).saved);
    expect(after).toMatchObject({ word: "Needs you", saved: { needsYouAt: at("14:50:32") } });
  });

  it("drops it when the overwrite lands in the same second", () => {
    const after = read({ ...midTurn, file: file("Waiting", "14:50:32") }, read(midTurn).saved);
    expect(after.saved.needsYouAt).toBeNull();
  });

  it("keeps it when the next turn starts in the second of the write", () => {
    const input = { file: file("Waiting", "14:50:33"), historyFacts: history("14:50:32.900") };
    expect(read(input, read(midTurn).saved).saved.needsYouAt).toBe(at("14:50:32"));
  });

  it("keeps the card on Needs you when a reply holds a Needs You block", () => {
    const input = { file: file("Waiting", "14:50:58"), historyFacts: history("14:49:31", at("14:50:40")) };
    expect(read(input, read(midTurn).saved).word).toBe("Needs you");
  });
});
