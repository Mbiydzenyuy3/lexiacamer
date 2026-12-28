/**
 * syncLoop: when to talk to the server.
 *
 * Sends what is waiting, one request at a time, then checks again every 30
 * seconds. After a failure it waits longer each time, up to 10 minutes, with
 * randomness: when a server or a mobile network comes back, thousands of
 * phones must not all retry in the same second and knock it over again.
 */
export const IDLE_MS = 30_000;
export const MAX_BACKOFF_MS = 10 * 60_000;
const NEXT_BATCH_MS = 1_000;

export function nextDelay({ status, hasMore, failures }, random = Math.random) {
  if (status === 'failed') {
    const ceiling = Math.min(IDLE_MS * 2 ** (failures - 1), MAX_BACKOFF_MS);
    return ceiling / 2 + random() * (ceiling / 2);
  }
  if (status === 'ok' && hasMore) return NEXT_BATCH_MS;   // a long offline spell
  return IDLE_MS * (0.8 + random() * 0.4);
}

/**
 * getState: the latest state. push: sends and reports. apply: folds the report
 * into the latest state. Returns a function that stops the loop.
 *
 * A push already under way when the loop stops is still applied: the server
 * has those events, so forgetting that would only send them again.
 */
export function startSyncLoop({ getState, push, apply }) {
  let stopped = false;
  let timer = null;
  let failures = 0;

  const tick = async () => {
    const result = await push(getState());
    if (result.status !== 'idle') apply(result);
    failures = result.status === 'failed' ? failures + 1 : 0;
    if (stopped) return;
    const sent = new Set(result.done);
    const hasMore = getState().outbox.some((e) => !sent.has(e.id));
    timer = setTimeout(tick, nextDelay({ status: result.status, hasMore, failures }));
  };
  tick();

  return () => { stopped = true; clearTimeout(timer); };
}
