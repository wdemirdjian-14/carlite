import "server-only";

export const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};
export const bool = (fd: FormData, k: string) => fd.get(k) === "on";
export const int = (fd: FormData, k: string) => Number.parseInt(String(fd.get(k) ?? "0"), 10) || 0;
export const num = (fd: FormData, k: string) => {
  const n = Number(String(fd.get(k) ?? "").replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};
