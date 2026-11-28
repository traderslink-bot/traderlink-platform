export const SCANNER_SECURITY_TYPES = {
  COMMON: "Common stock",
  ORDINARY: "Ordinary shares",
  DEPOSITARY: "American depositary shares or receipts",
  PREFERRED: "Preferred shares",
  WARRANT: "Warrants",
  RIGHT: "Rights",
  UNIT: "Units",
  BENEFICIAL_INTEREST: "Shares of beneficial interest",
  SUBORDINATE_VOTING: "Subordinate voting shares",
  DEPOSITARY_UNIT: "Depositary receipts for partnership units",
  NOTE: "Notes",
  CLOSED_END_FUND: "Closed-end funds",
  ETF: "ETF",
} as const;

export type ScannerSecurityType = keyof typeof SCANNER_SECURITY_TYPES;

export function scannerSecurityType(value: unknown): ScannerSecurityType | undefined {
  if (typeof value === "string" && Object.hasOwn(SCANNER_SECURITY_TYPES, value)) return value as ScannerSecurityType;
}
