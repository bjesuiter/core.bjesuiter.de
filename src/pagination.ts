export const itemsPerPage = 100;

export function pageCount(total: number): number {
  return Math.max(1, Math.ceil(total / itemsPerPage));
}

export function pageNumber(input: unknown): number {
  const page = typeof input === "string" || typeof input === "number" ? Number(input) : 0;
  return Number.isSafeInteger(page) && page >= 0 ? page : 0;
}
