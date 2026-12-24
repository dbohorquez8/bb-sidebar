// The server side of the Machines page. A machine's name is BB's own and is never stored here; its icon is.
// The server the Engine Room reads over SSH is not a BB machine: its name and icon are kept under one reserved id.
import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { z } from "zod";
import { MACHINE_ICON_NAMES, MACHINE_ICONS_CHANNEL, SERVER_MACHINE_ID, type MachineIconName } from "./sidebar-settings";

/** BB allows 100 characters. */
export const MAX_MACHINE_NAME = 100;
export const SERVER_MACHINE_MIGRATION = `CREATE TABLE IF NOT EXISTS server_machine (
     id   INTEGER PRIMARY KEY CHECK (id = 1),
     name TEXT NOT NULL
   )`;

const ENGINE_ROOM_PLUGIN_ID = "engine-room";
const ENGINE_ROOM_TIMEOUT_MS = 1_000;
const serverState = z.object({ enabled: z.boolean(), live: z.boolean() });
const hostOs = z.object({ name: z.string() });

export interface Machine {
  id: string;
  name: string;
  /** The machine's own icon; null uses the default. */
  icon: MachineIconName | null;
  kind: "bb" | "server";
  detail: string;
  connected: boolean;
  lastSeenAt: number | null;
}

export function createMachines(
  bb: BbPluginApi,
  db: ReturnType<BbPluginApi["storage"]["database"]>,
  defaultIcon: () => MachineIconName,
) {
  /** A stored icon that is no longer in the library falls back to the default. */
  const icons = (): Record<string, MachineIconName> => {
    const rows = db.prepare("SELECT host_id, icon FROM machine_icons").all() as Array<{ host_id: string; icon: string }>;
    return Object.fromEntries(rows.flatMap((row) =>
      (MACHINE_ICON_NAMES as readonly string[]).includes(row.icon) ? [[row.host_id, row.icon as MachineIconName]] : []));
  };
  const serverName = (): string | null =>
    (db.prepare("SELECT name FROM server_machine WHERE id = 1").get() as { name: string } | undefined)?.name ?? null;

  /** What the Engine Room reads over SSH; an Engine Room that is missing, slow or failing reads nothing. */
  const sshServer = async () => {
    try {
      return await bb.sdk.plugins.callRpc({
        pluginId: ENGINE_ROOM_PLUGIN_ID,
        method: "server_get",
        input: {},
        outputSchema: serverState,
        signal: AbortSignal.timeout(ENGINE_ROOM_TIMEOUT_MS),
      });
    } catch {
      return { enabled: false, live: false };
    }
  };

  const changed = (hostId: string) => bb.realtime.publish(MACHINE_ICONS_CHANNEL, { hostId });

  return {
    async list(): Promise<{ machines: Machine[]; defaultIcon: MachineIconName }> {
      const [hosts, server] = await Promise.all([bb.sdk.hosts.list(), sshServer()]);
      const own = icons();
      const machines: Machine[] = hosts
        .filter((host) => host.type === "persistent" && host.lifecycle?.phase === "active")
        // The BB server's own machine first: its row is the one without a provider.
        .sort((a, b) => Number(a.machineProviderId !== null) - Number(b.machineProviderId !== null))
        .map((host) => {
          const os = hostOs.safeParse((host as { os?: unknown }).os);
          const runsBb = host.machineProviderId === null;
          return {
            id: host.id,
            name: host.name,
            icon: own[host.id] ?? null,
            kind: "bb",
            detail: os.success
              ? `${os.data.name}${runsBb ? " · runs the BB server" : ""}`
              : runsBb ? "Runs the BB server" : "BB machine",
            connected: host.status === "connected",
            lastSeenAt: host.lastSeenAt,
          };
        });
      if (server.enabled) {
        machines.push({
          id: SERVER_MACHINE_ID,
          name: serverName() ?? "Server",
          icon: own[SERVER_MACHINE_ID] ?? null,
          kind: "server",
          detail: "Read over SSH · not a BB machine",
          connected: server.live,
          lastSeenAt: null,
        });
      }
      return { machines, defaultIcon: defaultIcon() };
    },

    /** For the Engine Room's bar, which asks often: this plugin's tables only. */
    looks: () => ({ icons: icons(), defaultIcon: defaultIcon(), serverName: serverName() }),

    async rename(id: string, name: string) {
      if (id === SERVER_MACHINE_ID) {
        db.prepare("INSERT INTO server_machine (id, name) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name").run(name);
      } else {
        await bb.sdk.hosts.update({ hostId: id, name });
      }
      changed(id);
      return { ok: true };
    },

    async setIcon(hostId: string, icon: MachineIconName | null) {
      if (hostId !== SERVER_MACHINE_ID) await bb.sdk.hosts.get({ hostId });
      if (icon === null) {
        db.prepare("DELETE FROM machine_icons WHERE host_id = ?").run(hostId);
      } else {
        db.prepare("INSERT INTO machine_icons (host_id, icon) VALUES (?, ?) ON CONFLICT(host_id) DO UPDATE SET icon = excluded.icon").run(hostId, icon);
      }
      changed(hostId);
      return { ok: true };
    },
  };
}
