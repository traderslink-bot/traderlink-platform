export type ScannerSector = string;

export function scannerSector(value: unknown): ScannerSector | undefined {
  if (typeof value !== "string") return;
  const label = value.trim();
  if (label && label.toUpperCase() !== "N/A" && label.length <= 100 && !/[\p{Cc}\p{Cf}]/u.test(label)) return label;
}
