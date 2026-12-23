export function pseudoLocalize<T>(value: T): T {
  if (typeof value === 'string') {
    return `⟦${value}⟧` as T;
  }

  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, pseudoLocalize(child)])
    ) as T;
  }

  return value;
}
