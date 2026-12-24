import { useId, useState, type KeyboardEvent } from "react";
import { Icon } from "./components/Icon";
import { cn } from "./lib/utils";
import { MachineIcon } from "./MachineIcon";
import { SettingRow } from "./settings-ui";
import { MACHINE_ICON_NAMES, type MachineIconName } from "./sidebar-settings";

/** Every icon as a radio group: one tab stop, and the arrow keys move and choose. */
export function MachineIconGrid({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: MachineIconName;
  onChange: (icon: MachineIconName) => void;
}) {
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const count = MACHINE_ICON_NAMES.length;
    const next = MACHINE_ICON_NAMES[(MACHINE_ICON_NAMES.indexOf(value) + step + count) % count]!;
    onChange(next);
    event.currentTarget.querySelector<HTMLElement>(`[aria-label="${next}"]`)?.focus();
  };
  return (
    <div
      id={id}
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="grid grid-cols-[repeat(auto-fill,minmax(2rem,1fr))] gap-1"
    >
      {MACHINE_ICON_NAMES.map((name) => (
        <button
          key={name}
          type="button"
          role="radio"
          aria-checked={name === value}
          tabIndex={name === value ? 0 : -1}
          aria-label={name}
          title={name}
          onClick={() => onChange(name)}
          className={cn(
            "flex size-8 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring",
            name === value && "bg-muted text-foreground ring-1 ring-border",
          )}
        >
          <MachineIcon name={name} aria-hidden className="size-4" />
        </button>
      ))}
    </div>
  );
}

/** The icon of machines without their own: a button that opens the grid. */
export function DefaultMachineIconPicker({
  value,
  onChange,
}: {
  value: MachineIconName;
  onChange: (icon: MachineIconName) => void;
}) {
  const [open, setOpen] = useState(false);
  const gridId = useId();
  return (
    <SettingRow
      title="Default machine icon"
      description="For machines without their own."
      control={
        <button
          type="button"
          aria-expanded={open}
          aria-controls={gridId}
          aria-label={`Default machine icon: ${value}`}
          onClick={() => setOpen((current) => !current)}
          className="inline-flex h-8 w-40 items-center gap-2 rounded-md border border-border bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring"
        >
          <MachineIcon name={value} aria-hidden className="size-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate text-left">{value}</span>
          <Icon
            name={open ? "ChevronUp" : "ChevronDown"}
            aria-hidden
            className="size-3.5 shrink-0 text-muted-foreground"
          />
        </button>
      }
    >
      {open ? <MachineIconGrid id={gridId} label="Default machine icon" value={value} onChange={onChange} /> : null}
    </SettingRow>
  );
}
