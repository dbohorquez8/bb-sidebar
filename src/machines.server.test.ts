// WS-497 rows 1 to 7: the sidebar server's machine methods, over a made-up BB and a made-up Engine Room.
// Written from the mini-spec and the validation plan by a thread that did not build.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { createFakePluginHost, makeHostResponse } from "@get-bb/plugin-sdk/testing";
import plugin from "./server";

type Machine = { id: string; name: string; icon: string | null; kind: "bb" | "server"; detail: string; connected: boolean; lastSeenAt: number | null };
type Listing = { machines: Machine[]; defaultIcon: string };
type Engine = (args: { pluginId: string; method: string; signal?: AbortSignal }) => Promise<unknown>;

const host = (id: string, name: string, over: Record<string, unknown> = {}) => makeHostResponse({ id, name, lastSeenAt: 5_000, ...over });
const phase = (p: "creating" | "removing") => ({ lifecycle: { ...makeHostResponse().lifecycle, phase: p } });

const engine = (enabled: boolean, live: boolean): Engine => async () => ({ enabled, live });
const never: Engine = () => new Promise(() => {});

const disposers: Array<() => Promise<void>> = [];
afterEach(async () => { while (disposers.length) await disposers.pop()!(); });

async function sidebar(o: { engine?: Engine; seedSql?: string } = {}) {
  const hosts = [
    host("host_a", "Cedar Desk", { machineProviderId: null }),
    host("host_b", "Maple Book", { machineProviderId: "manual", status: "disconnected" }),
    host("host_tmp", "Passing Box", { type: "ephemeral" }),
    host("host_new", "Half Made", phase("creating")),
    host("host_gone", "Going Away", phase("removing")),
  ];
  const bbCalls: string[] = [];
  const updates: Array<{ hostId: string; name?: string }> = [];
  const pluginCalls: Array<{ pluginId: string; method: string }> = [];
  const state = { refuse: false, engine: o.engine ?? engine(false, false) };
  const find = (hostId: string) => {
    const found = hosts.find((h) => h.id === hostId);
    if (!found) throw new Error("Host not found");
    return found;
  };
  const made = createFakePluginHost({
    pluginId: "bb-sidebar",
    sdk: {
      hosts: {
        list: async () => { bbCalls.push("hosts.list"); return hosts.map((h) => ({ ...h })); },
        get: async ({ hostId }: { hostId: string }) => { bbCalls.push("hosts.get"); return { ...find(hostId) }; },
        update: async (args: { hostId: string; name?: string }) => {
          bbCalls.push("hosts.update");
          updates.push({ hostId: args.hostId, name: args.name });
          if (state.refuse) throw new Error("BB refused the name");
          const h = find(args.hostId);
          if (args.name !== undefined) h.name = args.name;
          return { ...h };
        },
      },
      plugins: {
        // As the real SDK: the reply is checked against `outputSchema`, and an aborted `signal` ends the wait.
        callRpc: async (args: { pluginId: string; method: string; signal?: AbortSignal; outputSchema?: { parse(x: unknown): unknown } }) => {
          pluginCalls.push({ pluginId: args.pluginId, method: args.method });
          const aborted = new Promise<never>((_, reject) => args.signal?.addEventListener("abort", () => reject(new Error("aborted"))));
          const reply = await Promise.race([state.engine(args), aborted]);
          return args.outputSchema ? args.outputSchema.parse(reply) : reply;
        },
      },
      threads: { list: async () => [] },
      projects: { list: async () => [] },
      subscribe: (() => () => {}) as never,
    } as never,
  });
  if (o.seedSql) made.bb.storage.database().exec(o.seedSql);
  await plugin(made.bb);
  let current = made;
  disposers.push(() => current.harness.lifecycle.dispose());
  const call = (method: string, input: unknown = {}) => current.harness.behavior.callRpc(method, input);
  return {
    hosts, updates, bbCalls, pluginCalls, state, call,
    list: () => call("listMachines") as Promise<Listing>,
    byId: async () => Object.fromEntries(((await call("listMachines")) as Listing).machines.map((m) => [m.id, m])),
    looks: () => call("machineLooks") as Promise<{ icons: Record<string, string>; defaultIcon: string; serverName: string | null }>,
    signals: () => current.harness.inspection.realtimeSignals.length,
    async reload() { current = await current.harness.lifecycle.reload(plugin) as typeof made; },
  };
}

describe("row 1: listMachines", () => {
  it("lists the persistent machines whose setup is finished, with the parts of a row", async () => {
    const s = await sidebar();
    const got = await s.list();
    expect(got.machines.map((m) => m.id).sort()).toEqual(["host_a", "host_b"]);
    expect(got.defaultIcon).toBe("Computer");
    const rows = await s.byId();
    expect(rows.host_a).toMatchObject({ name: "Cedar Desk", icon: null, kind: "bb", connected: true, lastSeenAt: 5_000 });
    expect(rows.host_b).toMatchObject({ name: "Maple Book", icon: null, kind: "bb", connected: false });
    for (const m of got.machines) expect(m.detail.trim(), `one line about ${m.name}`).not.toBe("");
  });

  it.each([[true, true], [true, false]])("adds the SSH server when the Engine Room reads one (enabled %s, live %s)", async (enabled, live) => {
    const s = await sidebar({ engine: engine(enabled, live) });
    const rows = await s.byId();
    expect(rows.server).toMatchObject({ id: "server", name: "Server", icon: null, kind: "server", connected: live });
    expect(rows.server!.detail.trim()).not.toBe("");
    expect(s.pluginCalls).toContainEqual({ pluginId: "engine-room", method: "server_get" });
  });

  it("has no server row when the Engine Room reads none, also with a name stored for it", async () => {
    const s = await sidebar({ engine: engine(false, false) });
    await s.call("renameMachine", { id: "server", name: "Basement" });
    expect((await s.list()).machines.map((m) => m.id).sort()).toEqual(["host_a", "host_b"]);
  });

  it("replaces listMachineIcons", async () => {
    const s = await sidebar();
    await expect(s.call("listMachineIcons")).rejects.toThrow();
  });
});

describe("row 2: renameMachine", () => {
  it("renames the machine in BB, shows it in the list and sends a signal", async () => {
    const s = await sidebar();
    const before = s.signals();
    await expect(s.call("renameMachine", { id: "host_b", name: "Birch Book" })).resolves.toEqual({ ok: true });
    expect(s.updates).toEqual([{ hostId: "host_b", name: "Birch Book" }]);
    expect((await s.byId()).host_b!.name).toBe("Birch Book");
    expect(s.signals()).toBeGreaterThan(before);
  });

  it("keeps no name of its own: a rename made in BB shows at the next list", async () => {
    const s = await sidebar();
    await s.call("renameMachine", { id: "host_b", name: "Birch Book" });
    s.hosts[1]!.name = "Renamed In BB";
    expect((await s.byId()).host_b!.name).toBe("Renamed In BB");
  });

  it("fails when BB refuses, and the old name stays", async () => {
    const s = await sidebar();
    s.state.refuse = true;
    await expect(s.call("renameMachine", { id: "host_b", name: "Birch Book" })).rejects.toThrow();
    expect(s.updates).toHaveLength(1);
    expect((await s.byId()).host_b!.name).toBe("Maple Book");
  });

  it("allows two machines with one name, and 100 characters", async () => {
    const s = await sidebar();
    await s.call("renameMachine", { id: "host_b", name: "Cedar Desk" });
    const long = "x".repeat(100);
    await s.call("renameMachine", { id: "host_a", name: long });
    const rows = await s.byId();
    expect([rows.host_a!.name, rows.host_b!.name]).toEqual([long, "Cedar Desk"]);
  });
});

describe("row 3: icons", () => {
  it("keeps a chosen icon after a plugin reload, ServerStack among the choices", async () => {
    const s = await sidebar();
    await s.call("setMachineIcon", { hostId: "host_a", icon: "ServerStack" });
    await s.call("setMachineIcon", { hostId: "host_b", icon: "Laptop" });
    await s.reload();
    const rows = await s.byId();
    expect([rows.host_a!.icon, rows.host_b!.icon]).toEqual(["ServerStack", "Laptop"]);
  });

  it("keeps the icons of today's database", async () => {
    const s = await sidebar({ seedSql: readFileSync(new URL("./machines-db-0.2.34.sql", import.meta.url), "utf8") });
    s.hosts.push(host("host_old1", "Old One"), host("host_old2", "Old Two"));
    const got = await s.list();
    const rows = Object.fromEntries(got.machines.map((m) => [m.id, m.icon]));
    expect([rows.host_old1, rows.host_old2, got.defaultIcon]).toEqual(["Laptop", "Cloud", "Home"]);
    expect((await s.looks()).icons).toMatchObject({ host_old1: "Laptop", host_old2: "Cloud" });
  });

  it("answers the bar from its own table, with no call to BB or to another plugin", async () => {
    const s = await sidebar({ engine: engine(true, true) });
    expect(await s.looks()).toEqual({ icons: {}, defaultIcon: "Computer", serverName: null });
    await s.call("setMachineIcon", { hostId: "host_a", icon: "Home" });
    s.bbCalls.length = 0;
    s.pluginCalls.length = 0;
    expect(await s.looks()).toEqual({ icons: { host_a: "Home" }, defaultIcon: "Computer", serverName: null });
    expect([s.bbCalls, s.pluginCalls]).toEqual([[], []]);
  });
});

describe("row 4: the SSH server", () => {
  it("stores its name and icon under `server`, sends nothing to BB, and keeps them after a reload", async () => {
    const s = await sidebar({ engine: engine(true, true) });
    s.bbCalls.length = 0;
    const before = s.signals();
    await expect(s.call("renameMachine", { id: "server", name: "Basement" })).resolves.toEqual({ ok: true });
    expect(s.signals()).toBeGreaterThan(before);
    await s.call("setMachineIcon", { hostId: "server", icon: "Cloud" });
    expect(s.bbCalls.filter((c) => c !== "hosts.list")).toEqual([]);
    await s.reload();
    expect((await s.byId()).server).toMatchObject({ name: "Basement", icon: "Cloud" });
    expect(await s.looks()).toMatchObject({ serverName: "Basement", icons: { server: "Cloud" } });
  });
});

describe("row 6: an offline machine", () => {
  it("can be renamed and given an icon", async () => {
    const s = await sidebar();
    await s.call("renameMachine", { id: "host_b", name: "Birch Book" });
    await s.call("setMachineIcon", { hostId: "host_b", icon: "Laptop" });
    expect((await s.byId()).host_b).toMatchObject({ name: "Birch Book", icon: "Laptop", connected: false });
  });
});

describe("row 7: the Engine Room is missing, slow or failing", () => {
  it.each<[string, Engine]>([
    ["absent", async () => { throw new Error('plugin "engine-room" is not installed'); }],
    ["rejecting", () => Promise.reject(new Error("down"))],
    ["answering a string", async () => "yes"],
    ["answering null", async () => null],
    ["answering the wrong shape", async () => ({ enabled: "yes", live: 1 })],
    ["never answering", never],
  ])("%s: the list comes within 2 s, without a server row", async (_name, broken) => {
    const s = await sidebar({ engine: broken });
    const from = Date.now();
    const got = await s.list();
    expect(Date.now() - from).toBeLessThan(2_000);
    expect(got.machines.map((m) => m.id).sort()).toEqual(["host_a", "host_b"]);
  });
});
