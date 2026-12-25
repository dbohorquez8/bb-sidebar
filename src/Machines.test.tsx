// @vitest-environment jsdom
// WS-497 rows 1 to 6: the Machines section of the settings page, and the machine names on the sidebar's cards.
// Written from the mini-spec and the validation plan by a thread that did not build.
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { createFakePluginHost, makeHostResponse } from "@get-bb/plugin-sdk/testing";
import { loadPluginApp, renderSlot } from "@get-bb/plugin-sdk/testing/app";
import type { PluginSidebarThread } from "@get-bb/plugin-sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import plugin from "./server";
import { SidebarSettings } from "./SidebarSettings";
import { DEFAULT_SIDEBAR_SETTINGS, MACHINE_ICON_NAMES } from "./sidebar-settings";
import { idleSidebarThreadFields } from "./test-fixtures";

vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));
beforeEach(() => { vi.mocked(toast.error).mockClear(); });
afterEach(() => { cleanup(); localStorage.clear(); });

type Machine = { id: string; name: string; icon: string | null; kind: "bb" | "server"; detail: string; connected: boolean; lastSeenAt: number | null };
const DESK: Machine = { id: "host_a", name: "Cedar Desk", icon: null, kind: "bb", detail: "Runs the BB server", connected: true, lastSeenAt: 5_000 };
const BOOK: Machine = { id: "host_b", name: "Maple Book", icon: "Laptop", kind: "bb", detail: "A laptop", connected: false, lastSeenAt: 5_000 };
const SERVER: Machine = { id: "server", name: "Basement", icon: null, kind: "server", detail: "Read over SSH", connected: true, lastSeenAt: null };

/** The page over a made-up plugin server: it stores what the page sends and lists what it stored. */
function page(start: Machine[] = [DESK, BOOK, SERVER], options: Partial<NonNullable<Parameters<typeof renderSlot>[2]>> = {}) {
  const state = { machines: start.map((m) => ({ ...m })), refuse: false };
  const slot = renderSlot({ component: SidebarSettings }, {}, { ...options, rpc: {
    listProjects: () => ({ projects: [] }),
    listProjectIconSettings: () => ({ projects: [] }),
    getProjectColors: () => ({ colors: {} }),
    getSidebarSettings: () => ({ ...DEFAULT_SIDEBAR_SETTINGS, machineIcon: "Home" }),
    updateSidebarSettings: () => DEFAULT_SIDEBAR_SETTINGS,
    listMachines: () => ({ machines: state.machines.map((m) => ({ ...m })), defaultIcon: "Home" }),
    renameMachine: (raw: unknown) => {
      const { id, name } = raw as { id: string; name: string };
      if (state.refuse) throw new Error("BB refused the name");
      state.machines.find((m) => m.id === id)!.name = name;
      return { ok: true };
    },
    setMachineIcon: (raw: unknown) => {
      const { hostId, icon } = raw as { hostId: string; icon: string | null };
      state.machines.find((m) => m.id === hostId)!.icon = icon;
      return { ok: true };
    },
  } });
  const calls = (method: string) => slot.rpcCalls.filter((c) => c.method === method).map((c) => c.input);
  return { state, slot, calls };
}

const section = () => screen.getByRole("region", { name: "Machines" });
const renameButtons = (el: HTMLElement) => within(el).queryAllByRole("button", { name: /^Rename / });
/** The row of a machine: the largest part of the section that holds only its own "Rename" button. */
async function row(name: string): Promise<HTMLElement> {
  let el: HTMLElement = await screen.findByRole("button", { name: `Rename ${name}` });
  while (el.parentElement && el.parentElement !== section() && renameButtons(el.parentElement).length === 1) el = el.parentElement;
  return el;
}
/** The same row, found by its icon button, which stays while the name field is open. */
function openRow(name: string): HTMLElement {
  const icons = (el: HTMLElement) => within(el).queryAllByRole("button", { name: /^Icon for / }).length;
  let el: HTMLElement = screen.getByRole("button", { name: `Icon for ${name}` });
  while (el.parentElement && el.parentElement !== section() && icons(el.parentElement) === 1) el = el.parentElement;
  return el;
}
const iconOf = (el: HTMLElement) => el.querySelector("[data-machine-icon]")?.getAttribute("data-machine-icon");

async function edit(name: string): Promise<HTMLInputElement> {
  fireEvent.click(await screen.findByRole("button", { name: `Rename ${name}` }));
  return screen.getByRole("textbox", { name: "Machine name" }) as HTMLInputElement;
}
const type = (field: HTMLInputElement, value: string) => fireEvent.change(field, { target: { value } });
const enter = (field: HTMLInputElement) => fireEvent.keyDown(field, { key: "Enter" });
/** Lets the page's calls run. */
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });

describe("row 1: the section", () => {
  it("is the first section of the settings page", async () => {
    page();
    await screen.findByRole("button", { name: "Rename Cedar Desk" });
    expect(screen.getAllByRole("region")[0]).toBe(section());
  });

  it("has one row per machine with icon, name, one line and the connection", async () => {
    page();
    for (const [m, icon, state] of [[DESK, "Home", "Connected"], [BOOK, "Laptop", "Offline"], [SERVER, "Home", "Connected"]] as const) {
      const r = await row(m.name);
      expect(within(r).getByRole("button", { name: `Icon for ${m.name}` })).toBeDefined();
      expect(iconOf(within(r).getByRole("button", { name: `Icon for ${m.name}` })), m.name).toBe(icon);
      expect(r.textContent).toContain(m.name);
      expect(r.textContent).toContain(m.detail);
      expect(r.textContent).toContain(state);
    }
    expect(renameButtons(section())).toHaveLength(3);
  });

  it("keeps the default icon choice below the rows", async () => {
    page();
    const last = await screen.findByRole("button", { name: "Rename Basement" });
    const fallback = within(section()).getByRole("button", { name: "Default machine icon: Home" });
    expect(last.compareDocumentPosition(fallback) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Machine icon for / })).toBeNull();
  });
});

describe("row 2: rename", () => {
  it.each([
    ["Enter", (f: HTMLInputElement) => { enter(f); }],
    ["leaving the field", (f: HTMLInputElement) => { fireEvent.blur(f); }],
    ["Enter and then leaving", (f: HTMLInputElement) => { enter(f); fireEvent.blur(f); }],
  ])("%s sends one rename with the machine's id, and the new name shows", async (_n, save) => {
    const p = page();
    const field = await edit("Maple Book");
    expect(field.value).toBe("Maple Book");
    type(field, "Birch Book");
    save(field);
    await screen.findByRole("button", { name: "Rename Birch Book" });
    await settle();
    expect(p.calls("renameMachine")).toEqual([{ id: "host_b", name: "Birch Book" }]);
    expect(screen.queryByRole("textbox", { name: "Machine name" })).toBeNull();
  });

  it.each([
    ["Esc", "Birch Book", "Escape"],
    ["an empty name", "", "Enter"],
    ["blanks only", "   ", "Enter"],
    ["the same name", "Maple Book", "Enter"],
    ["an empty name, leaving the field", "", null],
    ["the same name, leaving the field", "Maple Book", null],
  ] as const)("%s changes nothing", async (_n, value, key) => {
    const p = page();
    const field = await edit("Maple Book");
    type(field, value);
    if (key) fireEvent.keyDown(field, { key });
    else fireEvent.blur(field);
    await settle();
    expect(p.calls("renameMachine")).toEqual([]);
    expect(screen.getByRole("button", { name: "Rename Maple Book" })).toBeDefined();
    expect(screen.queryByRole("textbox", { name: "Machine name" })).toBeNull();
  });

  it("a refusal brings the old name back and says so", async () => {
    const p = page();
    p.state.refuse = true;
    const field = await edit("Maple Book");
    type(field, "Birch Book");
    enter(field);
    await screen.findByRole("button", { name: "Rename Maple Book" });
    await waitFor(() => expect(vi.mocked(toast.error).mock.calls.length + screen.queryAllByRole("alert").length).toBeGreaterThan(0));
    expect(p.calls("renameMachine")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Rename Birch Book" })).toBeNull();
  });

  it("two machines may have one name", async () => {
    const p = page();
    const field = await edit("Maple Book");
    type(field, "Cedar Desk");
    enter(field);
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Rename Cedar Desk" })).toHaveLength(2));
    expect(p.calls("renameMachine")).toEqual([{ id: "host_b", name: "Cedar Desk" }]);
  });

  /** BB gets another name for Maple Book, and the page reads it while its field is open. */
  const renamedInBb = async (p: ReturnType<typeof page>, name: string) => {
    p.state.machines.find((m) => m.id === "host_b")!.name = name;
    act(() => { window.dispatchEvent(new Event("focus")); });
    await screen.findByRole("button", { name: `Icon for ${name}` });
    expect(screen.getByRole("textbox", { name: "Machine name" })).toBeDefined();
  };

  it.each([
    ["Enter", (f: HTMLInputElement) => { enter(f); }],
    ["leaving the field", (f: HTMLInputElement) => { fireEvent.blur(f); }],
  ])("untouched text while BB renames the machine: %s sends no rename, and the new name shows", async (_n, save) => {
    const p = page();
    await edit("Maple Book");
    await renamedInBb(p, "Spruce Book");
    save(screen.getByRole("textbox", { name: "Machine name" }) as HTMLInputElement);
    await settle();
    expect(p.calls("renameMachine")).toEqual([]);
    expect(screen.getByRole("button", { name: "Rename Spruce Book" })).toBeDefined();
    expect(screen.queryByRole("textbox", { name: "Machine name" })).toBeNull();
  });

  it.each([
    ["Enter", (f: HTMLInputElement) => { enter(f); }],
    ["leaving the field", (f: HTMLInputElement) => { fireEvent.blur(f); }],
  ])("edited text while BB renames the machine: %s still sends one rename", async (_n, save) => {
    const p = page();
    type(await edit("Maple Book"), "Birch Book");
    await renamedInBb(p, "Spruce Book");
    save(screen.getByRole("textbox", { name: "Machine name" }) as HTMLInputElement);
    await screen.findByRole("button", { name: "Rename Birch Book" });
    await settle();
    expect(p.calls("renameMachine")).toEqual([{ id: "host_b", name: "Birch Book" }]);
  });

  it.each(["Enter", "Escape"])("the open field's second line says how to save or cancel, until %s", async (key) => {
    page();
    const hint = "Enter saves, Esc cancels";
    const field = await edit("Maple Book");
    expect(openRow("Maple Book").textContent).toContain(hint);
    expect(openRow("Maple Book").textContent).not.toContain(BOOK.detail);
    expect(openRow("Cedar Desk").textContent).toContain(DESK.detail);
    expect(section().textContent!.split(hint)).toHaveLength(2);
    fireEvent.keyDown(field, { key });
    await settle();
    expect(openRow("Maple Book").textContent).toContain(BOOK.detail);
    expect(section().textContent).not.toContain(hint);
  });

  it("a name over 100 characters cannot be typed", async () => {
    page();
    expect((await edit("Maple Book")).maxLength).toBe(100);
  });
});

describe("rows 3, 4 and 6: the icon grid", () => {
  const open = async (name: string) => {
    fireEvent.click(await screen.findByRole("button", { name: `Icon for ${name}` }));
    return screen.getByRole("radiogroup");
  };

  it("offers every icon, ServerStack among them, and saves the choice", async () => {
    const p = page();
    const grid = await open("Cedar Desk");
    expect(within(grid).getAllByRole("radio")).toHaveLength(MACHINE_ICON_NAMES.length);
    expect(within(grid).getByRole("radio", { name: "ServerStack" })).toBeDefined();
    expect(within(grid).getByRole("radio", { name: "Home" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(within(grid).getByRole("radio", { name: "Cloud" }));
    await waitFor(() => expect(p.calls("setMachineIcon")).toEqual([{ hostId: "host_a", icon: "Cloud" }]));
    await waitFor(async () => expect(iconOf(await row("Cedar Desk"))).toBe("Cloud"));
  });

  it("moves and chooses with the arrow keys, with one tab stop", async () => {
    const p = page();
    const grid = await open("Maple Book");
    fireEvent.keyDown(grid, { key: "ArrowRight" });
    const next = MACHINE_ICON_NAMES[(MACHINE_ICON_NAMES.indexOf("Laptop") + 1) % MACHINE_ICON_NAMES.length]!;
    await waitFor(() => expect(p.calls("setMachineIcon")).toEqual([{ hostId: "host_b", icon: next }]));
    expect(grid.querySelectorAll("[tabindex='0']")).toHaveLength(1);
  });

  it("draws our own ServerStack glyph", async () => {
    page([{ ...DESK, icon: "ServerStack" }]);
    const glyph = (await row("Cedar Desk")).querySelector('[data-machine-icon="ServerStack"]')!;
    expect(glyph).not.toBeNull();
    expect(glyph.matches("svg") ? glyph.querySelector("path, rect") : glyph.querySelector("svg path, svg rect")).not.toBeNull();
  });

  it("the SSH server takes a name and an icon the same way", async () => {
    const p = page();
    fireEvent.click(within(await open("Basement")).getByRole("radio", { name: "Cloud" }));
    await waitFor(() => expect(p.calls("setMachineIcon")).toEqual([{ hostId: "server", icon: "Cloud" }]));
    const field = await edit("Basement");
    type(field, "Attic");
    enter(field);
    await screen.findByRole("button", { name: "Rename Attic" });
    expect(p.calls("renameMachine")).toEqual([{ id: "server", name: "Attic" }]);
  });

  it("an offline row can be renamed and given an icon", async () => {
    const p = page();
    const r = await row("Maple Book");
    expect(r.textContent).toContain("Offline");
    expect(r.textContent).not.toMatch(/\bConnected\b/);
    fireEvent.click(within(await open("Maple Book")).getByRole("radio", { name: "Home" }));
    await waitFor(() => expect(p.calls("setMachineIcon")).toEqual([{ hostId: "host_b", icon: "Home" }]));
    const field = await edit("Maple Book");
    type(field, "Birch Book");
    enter(field);
    await screen.findByRole("button", { name: "Rename Birch Book" });
    expect((await row("Birch Book")).textContent).toContain("Offline");
  });
});

describe("row 5: Add machine", () => {
  it("is a link to BB's own screen, and clicking it creates nothing", async () => {
    const p = page();
    await screen.findByRole("button", { name: "Rename Cedar Desk" });
    const link = within(section()).getByRole("link", { name: "Add machine" });
    expect(link.getAttribute("href")).toBe("/settings/machines");
    expect(link.getAttribute("target")).not.toBe("_blank");
    fireEvent.click(link);
    await settle();
    const reads = /^(list|get)/;
    expect(p.slot.rpcCalls.map((c) => c.method).filter((m) => !reads.test(m))).toEqual([]);
  });

  it("shows a machine added in BB when the page gets the focus, and asks no more on its own", async () => {
    const p = page();
    await screen.findByRole("button", { name: "Rename Cedar Desk" });
    await settle();
    const asked = p.calls("listMachines").length;
    await settle();
    expect(p.calls("listMachines")).toHaveLength(asked);
    p.state.machines.push({ ...DESK, id: "host_c", name: "Willow Box" });
    act(() => { window.dispatchEvent(new Event("focus")); });
    expect(await screen.findByRole("button", { name: "Rename Willow Box" })).toBeDefined();
  });
});

// ---- the sidebar's cards ----------------------------------------------------------------------------------------
// The app is loaded with the SDK's runtime in place, as BB loads it.
const inbox = (await loadPluginApp(() => import("../app"))).threadLists[0]!;
const listProps = { isCompactViewport: false, activeThreadId: null, activeProjectId: null, onNavigate: () => {}, searchQuery: "", Original: () => null };

const thread = (over: Partial<PluginSidebarThread>): PluginSidebarThread => ({
  ...idleSidebarThreadFields,
  projectId: "proj_1", titleFallback: null, parentThreadId: null, sectionId: null, originKind: null, originPluginId: null,
  providerId: "codex", hasPendingInteraction: false, activity: { workflows: 0, backgroundAgents: 0, backgroundCommands: 0, planMode: 0, goals: 0 },
  indicator: "none", indicatorLabel: null, isUnread: false, isPinned: false, isArchived: false, environment: null, host: null,
  createdAt: 100, updatedAt: Date.now(), lastReadAt: 100, latestAttentionAt: 100,
  id: "thr_1", title: "A thread",
  ...over,
} as PluginSidebarThread);
const branch = { id: "env_1", name: null, branchName: "feature/x", workspaceDisplayKind: "other", path: null, isWorktree: null, providerId: null } as never;
const threads = [
  thread({ id: "on_branch", title: "On a branch", host: { id: "host_a", name: "Old Desk" }, environment: branch }),
  thread({ id: "plain", title: "Plain", host: { id: "host_b", name: "Old Book" } }),
  thread({ id: "gone", title: "Elsewhere", host: { id: "host_z", name: "Unlisted Box" } }),
];
const sidebarThreads = { status: "ready" as const, threads, projects: [{ id: "proj_1", name: "bb", isPersonal: false, href: "", settingsHref: "" }] };

/** The plugin's own server over a made-up BB with these machines, and no Engine Room. */
async function realServer(hosts: ReturnType<typeof makeHostResponse>[]) {
  const server = createFakePluginHost({ pluginId: "bb-sidebar", sdk: {
    hosts: {
      list: async () => hosts.map((h) => ({ ...h })),
      get: async ({ hostId }: { hostId: string }) => hosts.find((h) => h.id === hostId)!,
      update: async ({ hostId, name }: { hostId: string; name: string }) => Object.assign(hosts.find((h) => h.id === hostId)!, { name }),
    },
    plugins: { callRpc: async () => ({ enabled: false, live: false }) },
    threads: { list: async () => [] }, projects: { list: async () => [] }, subscribe: (() => () => {}) as never,
  } as never });
  await plugin(server.bb);
  return server;
}

describe("row 1: the line about each machine, from the server's own list", () => {
  it("says which machine runs the BB server", async () => {
    const server = await realServer([
      { ...makeHostResponse({ id: "host_a", name: "Cedar Desk", machineProviderId: null }), os: { name: "Linux Mint" } } as never,
      { ...makeHostResponse({ id: "host_b", name: "Maple Book", machineProviderId: "manual" }), os: { name: "macOS" } } as never,
    ]);
    try {
      renderSlot({ component: SidebarSettings }, {}, { rpc: {
        listProjects: () => ({ projects: [] }),
        listProjectIconSettings: () => ({ projects: [] }),
        getProjectColors: () => ({ colors: {} }),
        getSidebarSettings: () => DEFAULT_SIDEBAR_SETTINGS,
        listMachines: () => server.harness.behavior.callRpc("listMachines", {}),
      } });
      expect((await row("Cedar Desk")).textContent).toContain("Linux Mint · runs the BB server");
      expect((await row("Maple Book")).textContent).toContain("macOS");
      expect((await row("Maple Book")).textContent).not.toContain("runs the BB server");
    } finally {
      await server.harness.lifecycle.dispose();
    }
  });
});

describe("row 2: a renamed machine where a thread still carries the old name", () => {
  it("the port-link list shows the new name", async () => {
    const p = page(undefined, {
      sidebarThreads: { status: "ready", projects: [], threads: [thread({ host: { id: "host_b", name: "Maple Book" } })] },
    });
    const field = await edit("Maple Book");
    type(field, "Birch Book");
    enter(field);
    await screen.findByRole("button", { name: "Rename Birch Book" });
    await settle();
    expect(p.calls("renameMachine")).toHaveLength(1);
    const select = screen.getByLabelText("Open port links on");
    expect(within(select).getByRole("option", { name: "Birch Book" })).toBeDefined();
    expect(within(select).queryByRole("option", { name: "Maple Book" })).toBeNull();
  });

  it("the thread's hover card shows the new name", async () => {
    const server = await realServer([makeHostResponse({ id: "host_b", name: "Old Book" })]);
    try {
      const slot = renderSlot(inbox, listProps, {
        sidebarThreads: { ...sidebarThreads, threads: [thread({ title: "Carries the old name", host: { id: "host_b", name: "Old Book" } })] },
        rpc: {
          listLifecycle: () => ({ rows: [] }),
          listMachines: () => server.harness.behavior.callRpc("listMachines", {}),
        },
      });
      await waitFor(() => expect(document.body.textContent).toContain("Old Book"));
      const before = server.harness.inspection.realtimeSignals.length;
      await server.harness.behavior.callRpc("renameMachine", { id: "host_b", name: "Birch Book" });
      for (const s of server.harness.inspection.realtimeSignals.slice(before)) await slot.behavior.emitRealtime(s.channel, s.payload);
      await waitFor(() => expect(document.body.textContent).toContain("Birch Book"));
      fireEvent.pointerMove(screen.getByRole("link", { name: "Carries the old name" }), { pointerType: "mouse" });
      const card = await screen.findByRole("dialog", { name: "Thread details" });
      expect(card.textContent).toContain("Machine: Birch Book");
      expect(card.textContent).not.toContain("Old Book");
    } finally {
      await server.harness.lifecycle.dispose();
    }
  });
});

describe("row 2: the sidebar takes machine names from the plugin's list", () => {
  it("shows the listed name although the thread carries another, and the thread's for an unlisted machine", async () => {
    renderSlot(inbox, listProps, { sidebarThreads, rpc: {
      listLifecycle: () => ({ rows: [] }),
      listMachines: () => ({ machines: [DESK, BOOK], defaultIcon: "Computer" }),
    } });
    await waitFor(() => expect(document.querySelector('[aria-label="Machine: Cedar Desk"]')).not.toBeNull());
    expect(document.body.textContent).toContain("Maple Book");
    expect(document.body.textContent).not.toContain("Old Book");
    expect(document.body.textContent).toContain("Unlisted Box");
  });

  it("a rename on the server reaches the cards through its signal, with no reload", async () => {
    const server = await realServer([makeHostResponse({ id: "host_a", name: "Old Desk" }), makeHostResponse({ id: "host_b", name: "Old Book" })]);
    try {
      const slot = renderSlot(inbox, listProps, { sidebarThreads, rpc: {
        listLifecycle: () => ({ rows: [] }),
        listMachines: () => server.harness.behavior.callRpc("listMachines", {}),
      } });
      await waitFor(() => expect(document.body.textContent).toContain("Old Book"));
      const before = server.harness.inspection.realtimeSignals.length;
      await server.harness.behavior.callRpc("renameMachine", { id: "host_b", name: "Birch Book" });
      for (const s of server.harness.inspection.realtimeSignals.slice(before)) await slot.behavior.emitRealtime(s.channel, s.payload);
      await waitFor(() => expect(document.body.textContent).toContain("Birch Book"));
      expect(document.body.textContent).not.toContain("Old Book");
    } finally {
      await server.harness.lifecycle.dispose();
    }
  });
});
