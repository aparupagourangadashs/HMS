/** Amounts are handled as integer paise to avoid floating-point drift. */
export type Paise = number;

const AMOUNT_RE = /^\d{1,10}(\.\d{1,2})?$/;

/** Parses user input such as "1200" or "1200.5". Returns null if invalid. */
export function parseAmount(input: unknown): Paise | null {
  if (typeof input !== "string" && typeof input !== "number") return null;
  const text = String(input).trim();
  if (!AMOUNT_RE.test(text)) return null;
  return toPaise(text);
}

/** Converts a decimal string (or Prisma Decimal) such as "12.30" to paise. */
export function toPaise(value: { toString(): string } | string | number): Paise {
  const text = typeof value === "number" ? value.toFixed(2) : value.toString();
  const negative = text.startsWith("-");
  const [whole, frac = ""] = text.replace("-", "").split(".");
  const paise = Number(whole) * 100 + Number((frac + "00").slice(0, 2));
  if (!Number.isSafeInteger(paise)) throw new Error(`Invalid amount: ${text}`);
  return negative ? -paise : paise;
}

/** Decimal string suitable for Prisma Decimal columns. */
export function toDecimalString(paise: Paise): string {
  const negative = paise < 0;
  const abs = Math.abs(paise);
  const text = `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
  return negative ? `-${text}` : text;
}

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
});

export function formatMoney(paise: Paise): string {
  return inr.format(paise / 100);
}

export function sumPaise(values: Paise[]): Paise {
  return values.reduce((total, value) => total + value, 0);
}
