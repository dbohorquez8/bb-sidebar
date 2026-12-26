import { useEffect, useId, useRef, useState } from "react";
import { useRpc } from "@get-bb/plugin-sdk/app";
import { toast } from "sonner";
import type { bbSidebarRpcContract } from "./server";
import type { Machine } from "./machines";
import { Icon } from "./components/Icon";
import { cn } from "./lib/utils";
import { MachineIcon, useMachines } from "./MachineIcon";
import { DefaultMachineIconPicker, MachineIconGrid } from "./MachineIconPicker";
import { secondaryButtonClass, SettingsSection, type SaveStatus } from "./settings-ui";
import type { MachineIconName } from "./sidebar-settings";

/** BB's own limit for a machine name. */
const MAX_NAME = 100;

/** The Machines section: one row per machine, then the default icon. */
export function MachinesSettings({
  status,
  defaultIcon,
  onDefaultChange,
}: {
  status?: SaveStatus;
  defaultIcon: MachineIconName;
  onDefaultChange: (icon: MachineIconName) => void;
}) {
  const rpc = useRpc<typeof bbSidebarRpcContract>();
  const { machines, setMachines, reload } = useMachines();
  const [openId, setOpenId] = useState<string | null>(null);
  const patch = (id: string, change: Partial<Machine>) =>
    setMachines((current) => current.map((machine) => (machine.id === id ? { ...machine, ...change } : machine)));

  const rename = async (machine: Machine, name: string) => {
    patch(machine.id, { name });
    try {
      await rpc.call("renameMachine", { id: machine.id, name });
    } catch (error) {
      patch(machine.id, { name: machine.name });
      toast.error("Could not rename the machine", {
        description: error instanceof Error ? error.message : undefined,
      });
    }
    await reload();
  };
  const setIcon = async (hostId: string, icon: MachineIconName | null) => {
    try {
      await rpc.call("setMachineIcon", { hostId, icon });
    } catch {
      toast.error("Could not save the machine icon");
    }
    await reload();
  };

  return (
    <SettingsSection
      title="Machines"
      status={status}
      action={
        // BB's own screen has the steps to add a machine.
        <a href="/settings/machines" className={cn(secondaryButtonClass, "inline-flex items-center gap-1.5")}>
          <Icon name="Plus" aria-hidden className="size-3.5" />
          Add machine
        </a>
      }
    >
      {machines.map((machine) => (
        <MachineRow
          key={machine.id}
          machine={machine}
          defaultIcon={defaultIcon}
          open={openId === machine.id}
          onToggle={() => setOpenId((current) => (current === machine.id ? null : machine.id))}
          onRename={(name) => void rename(machine, name)}
          onIcon={(icon) => void setIcon(machine.id, icon)}
        />
      ))}
      <div className={cn(machines.length > 0 && "mt-1.5 border-t border-border pt-1.5")}>
        <DefaultMachineIconPicker value={defaultIcon} onChange={onDefaultChange} />
      </div>
    </SettingsSection>
  );
}

function MachineRow({
  machine,
  defaultIcon,
  open,
  onToggle,
  onRename,
  onIcon,
}: {
  machine: Machine;
  defaultIcon: MachineIconName;
  open: boolean;
  onToggle: () => void;
  onRename: (name: string) => void;
  onIcon: (icon: MachineIconName | null) => void;
}) {
  const gridId = useId();
  const hintId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const icon = machine.icon ?? defaultIcon;
  // Enter and Esc put the focus back on the name; leaving the field does not take it back.
  const nameButton = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  // The field may report a blur after Enter or Esc already closed it.
  const closed = useRef(true);
  // The name the field opened with: the list may reload with another one while it is open.
  const opened = useRef("");
  const finish = (save: boolean, keyboard: boolean) => {
    if (closed.current || draft === null) return;
    closed.current = true;
    refocus.current = keyboard;
    setDraft(null);
    const name = draft.trim();
    if (save && name !== "" && name !== opened.current.trim() && name !== machine.name) onRename(name);
  };
  useEffect(() => {
    if (draft === null && refocus.current) {
      refocus.current = false;
      nameButton.current?.focus();
    }
  }, [draft]);

  return (
    <div className="px-4 py-2.5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label={`Icon for ${machine.name}`}
          aria-expanded={open}
          aria-controls={gridId}
          onClick={onToggle}
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-md border border-border text-foreground outline-none hover:bg-muted focus-visible:ring-1 focus-visible:ring-ring",
            open && "bg-muted",
          )}
        >
          <MachineIcon name={icon} aria-hidden className="size-[18px]" />
        </button>
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3">
          <div className="min-w-0 flex-1 basis-40">
            {draft === null ? (
              <button
                ref={nameButton}
                type="button"
                aria-label={`Rename ${machine.name}`}
                onClick={() => {
                  closed.current = false;
                  opened.current = machine.name;
                  setDraft(machine.name);
                }}
                className="group flex max-w-full items-center gap-1.5 rounded-sm text-left text-sm leading-5 text-foreground outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{machine.name}</span>
                <Icon name="Edit" aria-hidden className="size-3.5 shrink-0 text-muted-foreground opacity-60 group-hover:opacity-100" />
              </button>
            ) : (
              <input
                autoFocus
                aria-label="Machine name"
                aria-describedby={hintId}
                value={draft}
                maxLength={MAX_NAME}
                spellCheck={false}
                onFocus={(event) => event.currentTarget.select()}
                onChange={(event) => setDraft(event.target.value)}
                onBlur={() => finish(true, false)}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing || (event.key !== "Enter" && event.key !== "Escape")) return;
                  event.preventDefault();
                  finish(event.key === "Enter", true);
                }}
                className="-ml-2 block h-5 w-full max-w-60 rounded-md border border-ring bg-background px-2 text-sm text-foreground outline-none ring-1 ring-inset ring-ring"
              />
            )}
            {draft === null ? (
              <p className="text-xs leading-5 text-muted-foreground">{machine.detail}</p>
            ) : (
              // The detail stays under the hint, unseen, so a detail of two lines keeps the row's height.
              <p
                data-detail={machine.detail}
                className="grid text-xs leading-5 text-muted-foreground before:invisible before:content-[attr(data-detail)] before:[grid-area:1/1]"
              >
                <span id={hintId} className="[grid-area:1/1]">Enter saves, Esc cancels</span>
              </p>
            )}
          </div>
          <span className="flex shrink-0 items-center gap-1.5 text-xs leading-5 text-muted-foreground">
            <i
              aria-hidden
              className={cn(
                "size-[7px] rounded-full",
                machine.connected ? "bg-[color:var(--bb-sidebar-tone-success)]" : "border-[1.5px] border-muted-foreground",
              )}
            />
            {machine.connected ? "Connected" : offlineText(machine.lastSeenAt)}
          </span>
        </div>
      </div>
      {open ? (
        <div className="mt-2 min-[520px]:ml-12">
          <MachineIconGrid id={gridId} label={`Icon for ${machine.name}`} value={icon} onChange={onIcon} />
          {machine.icon === null ? null : (
            <button
              type="button"
              onClick={() => onIcon(null)}
              className="mt-2 rounded-sm text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              Use default
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}

/** "Offline since 14:20", or the day when it was last seen before today. */
function offlineText(lastSeenAt: number | null): string {
  if (lastSeenAt === null) return "Offline";
  const seen = new Date(lastSeenAt);
  const today = seen.toDateString() === new Date().toDateString();
  return `Offline since ${today
    ? seen.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
    : seen.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
}
