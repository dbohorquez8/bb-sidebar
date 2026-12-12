// WS-369: run a poll only while the window is visible; catch up once when it becomes visible again.
export type VisibilityDoc = {
  visibilityState: string;
  addEventListener(type: "visibilitychange", listener: () => void): void;
  removeEventListener(type: "visibilitychange", listener: () => void): void;
};

export function startVisiblePoll(run: () => void, everyMs: number, doc: VisibilityDoc | undefined = typeof document === "undefined" ? undefined : document): () => void {
  let timer: ReturnType<typeof setInterval> | null = null;
  const hidden = () => doc?.visibilityState === "hidden";
  const stop = () => {
    if (timer !== null) clearInterval(timer);
    timer = null;
  };
  const start = () => {
    if (timer === null) timer = setInterval(run, everyMs);
  };
  const onChange = () => {
    if (hidden()) stop();
    else if (timer === null) {
      run();
      start();
    }
  };
  doc?.addEventListener("visibilitychange", onChange);
  if (!hidden()) start();
  return () => {
    stop();
    doc?.removeEventListener("visibilitychange", onChange);
  };
}
