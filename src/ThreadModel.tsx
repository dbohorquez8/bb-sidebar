import { useEffect, useState } from "react";
import { useRpc } from "@get-bb/plugin-sdk/app";
import type { bbSidebarRpcContract } from "./server";
import { shortModelName } from "./attention";

type RpcClient = ReturnType<typeof useRpc<typeof bbSidebarRpcContract>>;

interface CacheEntry {
  model: string | null;
  promise: Promise<string | null> | null;
}

const cache = new Map<string, CacheEntry>();

/**
 * The cache key names the thread and the revision of what the card shows. The
 * revision must change whenever the thread's model may have changed (a new
 * turn changes the thread's `updatedAt`); a key that stays the same for the
 * session pins the first answer, even after the model changed (WS-464).
 */
function cacheKey(threadId: string, revision: string): string {
  return `${threadId}:${revision}`;
}

/** Test hook: forget every cached model. */
export function clearThreadModelCache(): void {
  cache.clear();
}

/**
 * Fetch one thread's own model once per `(threadId, revision)`. Only a model
 * is cached: a failed or empty answer is asked again on the next render.
 */
export function fetchThreadModel(
  rpc: Pick<RpcClient, "call">,
  threadId: string,
  revision: string,
): Promise<string | null> {
  const key = cacheKey(threadId, revision);
  const existing = cache.get(key);
  if (existing?.promise) return existing.promise;
  if (existing?.model) return Promise.resolve(existing.model);

  const promise = rpc
    .call("getThreadExecutionDetails", { threadId })
    .then((details) => details?.model ?? null)
    .catch(() => null);

  cache.set(key, { model: null, promise });
  void promise.then((model) => {
    if (model) {
      // Keep one revision per thread, so a long session holds no stale entries.
      for (const other of cache.keys()) {
        if (other !== key && other.startsWith(`${threadId}:`)) cache.delete(other);
      }
      cache.set(key, { model, promise: null });
    } else cache.delete(key);
  });
  return promise;
}

/**
 * A thread's current model name, fetched once per `(threadId, revision)` with
 * a module-level cache and in-flight dedupe. `enabled` is the card's own
 * visibility flag, so an off-screen card makes no call.
 */
export function useThreadModel(
  threadId: string,
  enabled: boolean,
  revision: string,
): string | null {
  const rpc = useRpc<typeof bbSidebarRpcContract>();
  const key = cacheKey(threadId, revision);
  const [model, setModel] = useState<string | null>(() => cache.get(key)?.model ?? null);

  useEffect(() => {
    setModel(cache.get(key)?.model ?? null);
    if (!enabled) return;
    let cancelled = false;
    void fetchThreadModel(rpc, threadId, revision).then((result) => {
      if (!cancelled) setModel(result);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);

  return model;
}

/** Renders `shortModelName(useThreadModel(...))` as the last line's model text, or nothing. */
export function ThreadModelText({
  threadId,
  enabled,
  revision,
}: {
  threadId: string;
  enabled: boolean;
  revision: string;
}): React.ReactElement | null {
  const model = useThreadModel(threadId, enabled, revision);
  const short = shortModelName(model);
  if (short === null) return null;
  return <span className="shrink-0 font-mono">{short}</span>;
}
