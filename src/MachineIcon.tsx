import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  experimental_Icon as BbIcon,
  useRealtime,
  useRealtimeConnectionState,
  useRpc,
} from "@get-bb/plugin-sdk/app";
import type { bbSidebarRpcContract } from "./server";
import type { Machine } from "./machines";
import { Icon } from "./components/Icon";
import {
  DEFAULT_SIDEBAR_SETTINGS,
  MACHINE_ICONS_CHANNEL,
  type MachineIconName,
} from "./sidebar-settings";

/**
 * Every machine with its name and icon, read on mount, when the window gets the focus
 * (BB announces no rename) and when the plugin says one changed.
 */
export function useMachineEntries() {
  const rpc = useRpc<typeof bbSidebarRpcContract>();
  const connection = useRealtimeConnectionState();
  const previousConnection = useRef(connection);
  const [machines, setMachines] = useState<Machine[]>([]);
  const request = useRef(0);
  const load = useCallback(async () => {
    const seq = ++request.current;
    try {
      const result = await rpc.call("listMachines", {});
      if (seq === request.current) setMachines(result.machines);
    } catch {
      // Keep the default icon while the backend is reloading.
    }
  }, [rpc]);
  useEffect(() => {
    void load();
    const onFocus = () => { void load(); };
    window.addEventListener("focus", onFocus);
    return () => {
      request.current += 1;
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);
  useRealtime(MACHINE_ICONS_CHANNEL, () => { void load(); });
  useEffect(() => {
    if (connection === "connected" && previousConnection.current !== "connected") void load();
    previousConnection.current = connection;
  }, [connection, load]);
  return { machines, setMachines, reload: load };
}

interface Machines {
  entries: ReturnType<typeof useMachineEntries> | null;
  byHost: ReadonlyMap<string, Machine>;
  fallback: MachineIconName;
}

const MachinesContext = createContext<Machines>({
  entries: null,
  byHost: new Map(),
  fallback: DEFAULT_SIDEBAR_SETTINGS.machineIcon,
});

/** Supplies each machine's name and icon, and the default icon for machines without one. */
export function MachineIconsProvider({ fallback, children }: { fallback: MachineIconName; children: ReactNode }) {
  const entries = useMachineEntries();
  const value = useMemo(() => ({
    entries,
    byHost: new Map(entries.machines.map((machine) => [machine.id, machine])),
    fallback,
  }), [entries.machines, entries.setMachines, entries.reload, fallback]);
  return <MachinesContext.Provider value={value}>{children}</MachinesContext.Provider>;
}

/** The list the provider read; only inside a `MachinesProvider`. */
export function useMachines() {
  return useContext(MachinesContext).entries!;
}

/** The machine's name as the plugin's list has it, else the name the caller has. */
export function useMachineName() {
  const { byHost } = useContext(MachinesContext);
  return (host: { id: string; name: string }) => byHost.get(host.id)?.name ?? host.name;
}

/**
 * One machine icon: the named icon, else the machine's own, else the default.
 * "Computer" and "ServerStack" are the sidebar's own glyphs; BB's icon library draws the rest.
 */
export function MachineIcon({
  name,
  hostId,
  className,
  "aria-hidden": ariaHidden,
  "aria-label": ariaLabel,
}: {
  name?: MachineIconName;
  hostId?: string;
  className?: string;
  "aria-hidden"?: boolean;
  "aria-label"?: string;
}) {
  const { byHost, fallback } = useContext(MachinesContext);
  const icon = name ?? (hostId === undefined ? undefined : byHost.get(hostId)?.icon) ?? fallback;
  return (
    <span data-machine-icon={icon} className="contents">
      {icon === "Computer" || icon === "ServerStack"
        ? <Icon name={icon} className={className} aria-hidden={ariaHidden} aria-label={ariaLabel} />
        : <BbIcon name={icon} fallback="Laptop" className={className} aria-hidden={ariaHidden} aria-label={ariaLabel} />}
    </span>
  );
}
