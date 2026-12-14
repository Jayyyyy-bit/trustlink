// lib/plural.ts
/** "1 request", "2 requests". Pass `many` for the irregular ones. */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
