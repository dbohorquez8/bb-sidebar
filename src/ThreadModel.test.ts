import { beforeEach, describe, expect, it } from "vitest";
import { clearThreadModelCache, fetchThreadModel } from "./ThreadModel";
import { shortModelName } from "./attention";

// WS-464: the card label is the model the thread's own turns run on.
function fakeRpc(models: Record<string, string | null>) {
  const calls: string[] = [];
  return {
    calls,
    rpc: {
      call: async (_name: "getThreadExecutionDetails", input: { threadId: string }) => {
        calls.push(input.threadId);
        const model = models[input.threadId];
        if (model === undefined) throw new Error("offline");
        return model === null ? null : { model, reasoningLevel: "medium" };
      },
    } as unknown as Parameters<typeof fetchThreadModel>[0],
  };
}

describe("fetchThreadModel", () => {
  beforeEach(() => clearThreadModelCache());

  it("labels a Fable thread F5.2 even when its children run Sonnet", async () => {
    const { rpc, calls } = fakeRpc({ desk: "claude-fable-5-2", worker: "claude-sonnet-5-5" });
    expect(shortModelName(await fetchThreadModel(rpc, "worker", "1:10"))).toBe("S5.5");
    expect(shortModelName(await fetchThreadModel(rpc, "desk", "1:10"))).toBe("F5.2");
    expect(calls).toEqual(["worker", "desk"]);
  });

  it("asks once per revision and again when the revision moves after a model change", async () => {
    const models: Record<string, string | null> = { desk: "claude-sonnet-5-5" };
    const { rpc, calls } = fakeRpc(models);
    expect(await fetchThreadModel(rpc, "desk", "0:100")).toBe("claude-sonnet-5-5");
    expect(await fetchThreadModel(rpc, "desk", "0:100")).toBe("claude-sonnet-5-5");
    expect(calls).toHaveLength(1);
    models.desk = "claude-fable-5-2";
    expect(await fetchThreadModel(rpc, "desk", "0:100")).toBe("claude-sonnet-5-5");
    expect(await fetchThreadModel(rpc, "desk", "0:200")).toBe("claude-fable-5-2");
  });

  it("does not keep an empty or failed answer", async () => {
    const models: Record<string, string | null> = { a: null };
    const { rpc, calls } = fakeRpc(models);
    expect(await fetchThreadModel(rpc, "a", "r")).toBeNull();
    expect(await fetchThreadModel(rpc, "gone", "r")).toBeNull();
    models.a = "claude-fable-5-2";
    models.gone = "claude-sonnet-5-5";
    expect(await fetchThreadModel(rpc, "a", "r")).toBe("claude-fable-5-2");
    expect(await fetchThreadModel(rpc, "gone", "r")).toBe("claude-sonnet-5-5");
    expect(calls).toEqual(["a", "gone", "a", "gone"]);
  });
});
