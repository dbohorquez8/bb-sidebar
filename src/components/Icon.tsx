import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  ArrowDataTransferHorizontalIcon,
  Bookmark02Icon,
  HandIcon,
  Moon02Icon,
  Rocket01Icon,
  Ticket01Icon,
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  ArrowTurnBackwardIcon,
  ArrowUp01Icon,
  ArrowUpDownIcon,
  BrushCleaningIcon,
  Calendar03Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  Car05Icon,
  CheckListIcon,
  Clock01Icon,
  ComputerIcon,
  ServerStack01Icon,
  Add01Icon,
  ComputerTerminal01Icon,
  Mail01Icon,
  Notification01Icon,
  MailOpen01Icon,
  Edit02Icon,
  Flag02Icon,
  FolderGitIcon,
  GitBranchIcon,
  GitPullRequestIcon,
  HelpCircleIcon,
  Loading03Icon,
  PauseCircleIcon,
  PinIcon,
  PinOffIcon,
  PlugSocketIcon,
  Pulse01Icon,
  Search01Icon,
  Settings02Icon,
  StopCircleIcon,
  Target02Icon,
  Tick02Icon,
  UserAdd01Icon,
  WorkflowCircle03Icon,
  Yoga02Icon,
} from "@hugeicons/core-free-icons";
import { cn } from "../lib/utils";

const ICON_MAP = {
  ArrowTurnBackward: ArrowTurnBackwardIcon,
  ArrowUpDown: ArrowUpDownIcon,
  Clean: BrushCleaningIcon,
  Calendar: Calendar03Icon,
  Car: Car05Icon,
  Check: Tick02Icon,
  CheckCircle: CheckmarkCircle02Icon,
  ChevronDown: ArrowDown01Icon,
  ChevronLeft: ArrowLeft01Icon,
  ChevronRight: ArrowRight01Icon,
  ChevronUp: ArrowUp01Icon,
  CircleQuestion: HelpCircleIcon,
  CircleX: CancelCircleIcon,
  Clock: Clock01Icon,
  Computer: ComputerIcon,
  ServerStack: ServerStack01Icon,
  Plus: Add01Icon,
  Edit: Edit02Icon,
  Flag: Flag02Icon,
  FolderGit: FolderGitIcon,
  GitBranch: GitBranchIcon,
  GitPullRequest: GitPullRequestIcon,
  ListTodo: CheckListIcon,
  Loading: Loading03Icon,
  Mail: Mail01Icon,
  Bell: Notification01Icon,
  MailOpen: MailOpen01Icon,
  Meditation: Yoga02Icon,
  PauseCircle: PauseCircleIcon,
  Pin: PinIcon,
  PinOff: PinOffIcon,
  Plug: PlugSocketIcon,
  Pulse: Pulse01Icon,
  Search: Search01Icon,
  Gear: Settings02Icon,
  StopCircle: StopCircleIcon,
  Target: Target02Icon,
  Terminal: ComputerTerminal01Icon,
  UserRoundPlus: UserAdd01Icon,
  Workflow: WorkflowCircle03Icon,
  Ticket: Ticket01Icon,
  Hand: HandIcon,
  Rocket: Rocket01Icon,
  Moon: Moon02Icon,
  Bookmark: Bookmark02Icon,
  SwapArrows: ArrowDataTransferHorizontalIcon,
} as const satisfies Record<string, IconSvgElement>;

export type IconName = keyof typeof ICON_MAP;

export function Icon({
  name,
  className,
  "aria-hidden": ariaHidden,
  "aria-label": ariaLabel,
}: {
  name: IconName;
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
  "aria-label"?: string;
}) {
  return (
    <HugeiconsIcon
      icon={ICON_MAP[name]}
      className={cn(className)}
      aria-hidden={ariaHidden}
      aria-label={ariaLabel}
      data-icon={name}
    />
  );
}
