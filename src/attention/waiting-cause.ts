// WS-359: what a Waiting card waits on, read from live state (BB's activity counts, running child cards, the file's phase word).
// Pure. Returns a short phrase ("a gate", "2 child threads") or null when nothing live is waited on.

export interface WaitingEvidence {
  agents: number;
  commands: number;
  workflows: number;
  childThreads: number;
  /** The status file's phase word, if any ("Gates", "Landing", ...). */
  phase: string | null;
}

const GATE_PHASES = new Set(["Gates", "Gates queued", "Verifying"]);
const LAND_PHASES = new Set(["Landing", "CI", "CI queued"]);

const plural = (n: number, one: string, many: string): string => (n === 1 ? `a ${one}` : `${n} ${many}`);

export function waitingCause(e: WaitingEvidence): string | null {
  if (e.commands > 0) {
    if (e.phase !== null && GATE_PHASES.has(e.phase)) return e.commands === 1 ? "a test gate" : `${e.commands} test gates`;
    if (e.phase !== null && LAND_PHASES.has(e.phase)) return "a land";
    return plural(e.commands, "command", "commands");
  }
  if (e.childThreads > 0) return plural(e.childThreads, "child thread", "child threads");
  if (e.agents > 0) return plural(e.agents, "worker", "workers");
  if (e.workflows > 0) return plural(e.workflows, "workflow", "workflows");
  return null;
}
