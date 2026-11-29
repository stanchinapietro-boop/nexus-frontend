export type FreeSize = `grid:${number}:${number}`;
export function parseFreeSize(value: unknown) {
  if (typeof value !== "string") return null;
  const match = /^grid:([1-9]|1[0-2]):([1-9][0-9]{2,3})$/.exec(value);
  if (!match) return null;
  const height = Number(match[2]);
  return height >= 112 && height <= 1200 ? { columns: Number(match[1]), height } : null;
}
export function freeSize(columns:number, height:number):FreeSize {
  return `grid:${Math.max(1, Math.min(12, Math.round(columns)))}:${Math.max(112, Math.min(1200, Math.round(height)))}`;
}
