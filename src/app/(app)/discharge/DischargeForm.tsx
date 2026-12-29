"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { ActionForm, Field, SelectField, SubmitButton, useFieldError } from "@/components/form";
import { CHARGE_HEADS, billableDays } from "@/lib/billing";
import { formatMoney, parseAmount, toDecimalString, type Paise } from "@/lib/money";
import { PAYMENT_MODE_LABELS, options } from "@/lib/labels";
import type { ActionState } from "@/lib/actions";

type DoctorRow = { key: number; doctorId: string; amount: string };

export type DischargeFormProps = {
  action: (state: ActionState, data: FormData) => Promise<ActionState>;
  hidden: Record<string, string | number>;
  admittedAt: string;
  roomRate: Paise;
  advance: Paise;
  doctors: { value: number; label: string }[];
  initial: {
    dischargeAt: string;
    paidAt: string;
    mode: string;
    discount: string;
    charges: Record<string, string>;
    doctors: { doctorId: string; amount: string }[];
  };
  /** When true the bed charge follows the discharge time until staff edit it. */
  autoBed: boolean;
  submitLabel: string;
  confirm: string;
  withReason?: boolean;
};

let nextKey = 1;

export function DischargeForm(props: DischargeFormProps) {
  return (
    <ActionForm action={props.action} className="space-y-6">
      {Object.entries(props.hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <DischargeFields {...props} />
    </ActionForm>
  );
}

function DischargeFields({ admittedAt, roomRate, advance, doctors, initial, autoBed, submitLabel, confirm, withReason }: DischargeFormProps) {
  const [dischargeAt, setDischargeAt] = useState(initial.dischargeAt);
  const [charges, setCharges] = useState(initial.charges);
  const [bedTouched, setBedTouched] = useState(!autoBed);
  const [discount, setDiscount] = useState(initial.discount);
  const [rows, setRows] = useState<DoctorRow[]>(() =>
    (initial.doctors.length ? initial.doctors : [{ doctorId: "", amount: "" }]).map((d) => ({ key: nextKey++, ...d })),
  );
  const doctorsError = useFieldError("doctors");

  const admitted = new Date(admittedAt);
  const discharge = new Date(dischargeAt);
  const days = Number.isNaN(discharge.getTime()) ? 1 : billableDays(admitted, discharge);
  const bedAuto = toDecimalString(days * roomRate);
  const values: Record<string, string> = { ...charges, BED: bedTouched ? (charges.BED ?? "") : bedAuto };

  const amount = (text: string | undefined) => parseAmount((text ?? "").trim() || "0") ?? 0;
  const chargesTotal = CHARGE_HEADS.reduce((t, h) => t + amount(values[h.key]), 0);
  const doctorTotal = rows.reduce((t, r) => t + (r.doctorId ? amount(r.amount) : 0), 0);
  const gross = chargesTotal + doctorTotal;
  const net = gross - amount(discount);
  const balance = net - advance;

  return (
    <>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          <section className="card">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
              <h2 className="text-base font-semibold">Hospital charges</h2>
              <p className="text-xs text-muted">
                {days} billable day(s) × {formatMoney(roomRate)} bed rate
              </p>
            </header>
            <div className="grid grid-cols-1 gap-x-5 gap-y-3 p-5 min-[400px]:grid-cols-2 xl:grid-cols-3">
              {CHARGE_HEADS.map((h) => (
                <ChargeInput
                  key={h.key}
                  name={`charge_${h.key}`}
                  label={h.label}
                  value={values[h.key] ?? ""}
                  hint={h.key === "BED" && !bedTouched ? "Auto: days × bed rate" : undefined}
                  onChange={(v) => {
                    if (h.key === "BED") setBedTouched(true);
                    setCharges((c) => ({ ...c, [h.key]: v }));
                  }}
                />
              ))}
            </div>
          </section>

          <section className="card">
            <header className="border-b border-border px-5 py-3">
              <h2 className="text-base font-semibold">Doctor fees</h2>
            </header>
            <input
              type="hidden"
              name="doctors"
              value={JSON.stringify(rows.filter((r) => r.doctorId).map((r) => ({ doctorId: Number(r.doctorId), amount: r.amount })))}
            />
            <div className="space-y-2 p-5">
              {rows.map((r, index) => (
                <div key={r.key} className="grid grid-cols-[minmax(0,1fr)_40px] gap-3 sm:grid-cols-[minmax(0,1fr)_180px_40px]">
                  <select
                    className="input col-span-2 sm:col-span-1"
                    aria-label={`Doctor ${index + 1}`}
                    value={r.doctorId}
                    onChange={(e) => setRows((all) => all.map((x) => (x.key === r.key ? { ...x, doctorId: e.target.value } : x)))}
                  >
                    <option value="">Select doctor…</option>
                    {doctors.map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                  <input
                    className="input"
                    inputMode="decimal"
                    placeholder="Fee (₹)"
                    aria-label={`Doctor ${index + 1} fee`}
                    value={r.amount}
                    onChange={(e) => setRows((all) => all.map((x) => (x.key === r.key ? { ...x, amount: e.target.value } : x)))}
                  />
                  <button
                    type="button"
                    className="btn"
                    aria-label={`Remove doctor ${index + 1}`}
                    disabled={rows.length === 1}
                    onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </div>
              ))}
              <button type="button" className="btn btn-sm" onClick={() => setRows((all) => [...all, { key: nextKey++, doctorId: "", amount: "" }])}>
                <Plus className="size-4" aria-hidden />
                Add doctor
              </button>
              {doctorsError && <p className="text-xs text-danger">{doctorsError}</p>}
            </div>
          </section>
        </div>

        <section className="card lg:sticky lg:top-4">
          <header className="border-b border-border px-5 py-3">
            <h2 className="text-base font-semibold">Settlement</h2>
          </header>
          <div className="space-y-4 p-5">
            <Field
              name="dischargeAt"
              label="Discharge date and time"
              type="datetime-local"
              value={dischargeAt}
              onChange={(e) => setDischargeAt(e.target.value)}
              required
            />
            <dl className="space-y-1 text-sm">
              <Row label="Hospital charges" value={formatMoney(chargesTotal)} />
              <Row label="Doctor fees" value={formatMoney(doctorTotal)} />
              <Row label="Gross total" value={formatMoney(gross)} strong />
            </dl>
            <Field name="discount" label="Discount (₹)" inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} />
            <dl className="space-y-1 text-sm">
              <Row label="Net bill" value={formatMoney(Math.max(net, 0))} />
              <Row label="Advance received" value={`−${formatMoney(advance)}`} />
              {balance >= 0 ? (
                <Row label="Amount payable" value={formatMoney(balance)} strong />
              ) : (
                <Row label="Refund to patient" value={formatMoney(-balance)} strong />
              )}
            </dl>
            <SelectField name="mode" label="Payment / refund mode" options={options(PAYMENT_MODE_LABELS)} defaultValue={initial.mode} required />
            <Field name="paidAt" label="Payment date and time" type="datetime-local" defaultValue={initial.paidAt} required />
            {withReason && <Field name="reason" label="Reason for change" required />}
            <SubmitButton className="w-full" confirm={confirm}>
              {submitLabel}
            </SubmitButton>
          </div>
        </section>
      </div>
    </>
  );
}

function ChargeInput({ name, label, value, hint, onChange }: { name: string; label: string; value: string; hint?: string; onChange: (v: string) => void }) {
  const error = useFieldError(name);
  return (
    <div>
      <label className="label text-xs" htmlFor={name}>
        {label}
      </label>
      <input
        id={name}
        name={name}
        className="input"
        inputMode="decimal"
        placeholder="0.00"
        value={value}
        aria-invalid={error ? true : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? <p className="mt-1 text-xs text-danger">{error}</p> : hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between ${strong ? "border-t border-border pt-1 text-base font-semibold" : ""}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
