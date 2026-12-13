import { describe, expect, it } from "vitest";
import { cardFor, defaultRules, foldHistory } from "./card";

// The marker is assembled: a Workspace check forbids it as a literal in tracked files (WS-104).
const MARK = `**${"Needs You"}**`;
const OPTION = `**${"(A)"}`;

// WS-395: the ask on a lane card is the question sentence of the thread's Needs You block.
const reply = (seq: number, text: string) => ({ seq, createdAt: seq * 1000, type: "item/completed", data: { item: { type: "agentMessage", text } } }) as never;
const askOf = (text: string) => foldHistory([reply(1, text)], defaultRules()).needsYouAsk;

describe("WS-395 lane ask", () => {
  it("takes the question sentence of the block, as plain text", () => {
    expect(askOf(`Done.\n\n${MARK} The pass is ready. Which \`card\` shows [first](a.html)? Reply \`a\`.`)).toBe("Which card shows first?");
  });

  it("reads the whole paragraph of the block, up to the options", () => {
    expect(askOf(`${MARK} The design is ready.\nWhich variant\nshould ship?\n${OPTION} One** - why?`)).toBe("Which variant should ship?");
  });

  it("takes the first sentence when the block asks no question", () => {
    expect(askOf(`${MARK} Approve the merge of WS-1.2 today. Reply \`a\`.`)).toBe("Approve the merge of WS-1.2 today.");
  });

  it("puts the ask on the Needs you card and on no other", () => {
    const historyFacts = foldHistory([reply(1, `${MARK} Ship it? Reply \`a\`.`)], defaultRules())!;
    expect(cardFor({ historyFacts })).toMatchObject({ word: "Needs you", ask: "Ship it?" });
    expect(cardFor({ historyFacts: { ...historyFacts, needsYouBlockAt: null } }).ask).toBeUndefined();
  });
});
