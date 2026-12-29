import { sumPaise, type Paise } from "./money";

export const CHARGE_HEADS = [
  { key: "BED", label: "Bed charges" },
  { key: "REGISTRATION", label: "Registration" },
  { key: "NURSING", label: "Nursing" },
  { key: "NURSERY", label: "Nursery" },
  { key: "DIET", label: "Diet" },
  { key: "OXYGEN", label: "Oxygen inhalation" },
  { key: "BT_CROSS_MATCH", label: "Blood transfusion / cross matching" },
  { key: "OT_LR", label: "OT / LR / surgical appliances" },
  { key: "DRESSING", label: "Dressing" },
  { key: "BIOPSY", label: "Biopsy" },
  { key: "LAB", label: "Laboratory investigation" },
  { key: "XRAY_ECG", label: "X-ray and ECG" },
  { key: "ULTRASOUND", label: "Ultrasound" },
  { key: "ENDOSCOPY", label: "Endoscopy" },
  { key: "CT_SCAN", label: "CT scan" },
  { key: "DIALYSIS", label: "Dialysis" },
  { key: "MEDICINE", label: "Medicine and drugs" },
  { key: "AMBULANCE", label: "Ambulance" },
  { key: "MISC", label: "Miscellaneous" },
] as const;

export type ChargeHeadKey = (typeof CHARGE_HEADS)[number]["key"];

const DAY_MS = 24 * 60 * 60 * 1000;

/** Billable days: any started 24-hour period counts, with a minimum of one day. */
export function billableDays(admittedAt: Date, dischargeAt: Date): number {
  const ms = dischargeAt.getTime() - admittedAt.getTime();
  if (ms <= 0) return 1;
  return Math.max(1, Math.ceil(ms / DAY_MS));
}

export type FinalBillInput = {
  charges: Paise[];
  doctorCharges: Paise[];
  discount: Paise;
  advance: Paise;
};

export type FinalBillTotals = {
  chargesTotal: Paise;
  doctorTotal: Paise;
  gross: Paise;
  discount: Paise;
  net: Paise;
  advance: Paise;
  payable: Paise;
  refund: Paise;
};

export function computeFinalBill(input: FinalBillInput): FinalBillTotals {
  const all = [...input.charges, ...input.doctorCharges, input.discount, input.advance];
  if (all.some((value) => !Number.isInteger(value) || value < 0)) {
    throw new Error("Amounts must be zero or more.");
  }
  const chargesTotal = sumPaise(input.charges);
  const doctorTotal = sumPaise(input.doctorCharges);
  const gross = chargesTotal + doctorTotal;
  if (input.discount > gross) throw new Error("Discount can't be more than the bill total.");
  const net = gross - input.discount;
  const balance = net - input.advance;
  return {
    chargesTotal,
    doctorTotal,
    gross,
    discount: input.discount,
    net,
    advance: input.advance,
    payable: Math.max(balance, 0),
    refund: Math.max(-balance, 0),
  };
}

export function lineNet(amount: Paise, discount: Paise): Paise {
  if (discount < 0 || amount < 0) throw new Error("Amounts must be zero or more.");
  if (discount > amount) throw new Error("Discount can't be more than the amount.");
  return amount - discount;
}
