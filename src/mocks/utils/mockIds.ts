export const id = (entity: string, n: number) => entity + "-" + String(n).padStart(3, "0");

export function byId<T extends { id: string }>(rows: readonly T[], key: string): T {
  const row = rows.find(item => item.id === key);
  if (!row) throw new Error("Missing mock reference: " + key);
  return row;
}
