export function pageNumber(input: unknown): number {
  const page = typeof input === "string" || typeof input === "number" ? Number(input) : 0;
  return Number.isSafeInteger(page) && page >= 0 ? page : 0;
}
