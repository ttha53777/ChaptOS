// Ticking a task and undoing it a moment later are two writes to one row. Sent
// side by side they can land out of order, and the first reply can repaint over
// the second click. So writes to one key go one at a time, only the latest
// reply is painted, and a failure falls back to the last thing the server said.

type Lane<T> = { n: number; tail: Promise<void>; known: T };

export function createWriteQueue<T>() {
  const lanes = new Map<string | number, Lane<T>>();
  /** `before` is the row as it stood ahead of this change. Resolves true when this write saved. */
  return function write(key: string | number, before: T, send: () => Promise<T>, paint: (row: T) => void): Promise<boolean> {
    const lane = lanes.get(key) ?? { n: 0, tail: Promise.resolve(), known: before };
    lanes.set(key, lane);
    const n = ++lane.n;
    const settle = (row: T) => { if (lane.n === n) { lanes.delete(key); paint(row); } };
    const mine = lane.tail.then(send).then(
      row => { lane.known = row; settle(row); return true; },
      () => { settle(lane.known); return false; },
    );
    lane.tail = mine.then(() => undefined);
    return mine;
  };
}
