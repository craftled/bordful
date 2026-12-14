// Sync writes must not race. Avoid copying and retaining the remaining array on every step.
export async function eachSerial<T>(
  items: readonly T[],
  visit: (item: T) => Promise<void>
): Promise<void> {
  for (const item of items) {
    // biome-ignore lint/performance/noAwaitInLoops: Ordered writes.
    await visit(item);
  }
}
