"use client";

import { useReducer, useRef, type KeyboardEvent } from "react";
import { Calculator as CalculatorIcon, Delete, X } from "lucide-react";
import { calculatorReducer, initialCalculatorState, type CalculatorAction, type Operator } from "@/lib/calculator";

const keys: { label: string; aria: string; action: CalculatorAction; style?: "utility" | "operator" | "equals"; wide?: boolean }[] = [
  { label: "AC", aria: "Clear all", action: { type: "clear" }, style: "utility" },
  { label: "+/−", aria: "Change sign", action: { type: "sign" }, style: "utility" },
  { label: "⌫", aria: "Backspace", action: { type: "backspace" }, style: "utility" },
  { label: "÷", aria: "Divide", action: { type: "operator", value: "/" }, style: "operator" },
  ...["7", "8", "9"].map((value) => ({ label: value, aria: value, action: { type: "digit" as const, value } })),
  { label: "×", aria: "Multiply", action: { type: "operator", value: "*" }, style: "operator" },
  ...["4", "5", "6"].map((value) => ({ label: value, aria: value, action: { type: "digit" as const, value } })),
  { label: "−", aria: "Subtract", action: { type: "operator", value: "-" }, style: "operator" },
  ...["1", "2", "3"].map((value) => ({ label: value, aria: value, action: { type: "digit" as const, value } })),
  { label: "+", aria: "Add", action: { type: "operator", value: "+" }, style: "operator" },
  { label: "0", aria: "0", action: { type: "digit", value: "0" }, wide: true },
  { label: ".", aria: "Decimal point", action: { type: "decimal" } },
  { label: "=", aria: "Equals", action: { type: "equals" }, style: "equals" },
];

export function Calculator() {
  const [state, dispatch] = useReducer(calculatorReducer, initialCalculatorState);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const displayRef = useRef<HTMLDivElement>(null);

  function onKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      dialogRef.current?.close();
      return;
    }
    let action: CalculatorAction | null = null;
    if (/^\d$/.test(event.key)) action = { type: "digit", value: event.key };
    else if (event.key === ".") action = { type: "decimal" };
    else if (["+", "-", "*", "/"].includes(event.key)) action = { type: "operator", value: event.key as Operator };
    else if (event.key === "=" || (event.key === "Enter" && !(event.target instanceof HTMLButtonElement))) action = { type: "equals" };
    else if (event.key === "Backspace") action = { type: "backspace" };
    else if (event.key === "Delete") action = { type: "clear" };
    if (action) {
      event.preventDefault();
      dispatch(action);
    }
  }

  return (
    <>
      <button
        type="button"
        className="btn btn-sm min-h-11 min-w-11 sm:min-h-0 sm:min-w-0"
        title="Open calculator"
        aria-label="Open calculator"
        aria-haspopup="dialog"
        onClick={() => {
          dialogRef.current?.showModal();
          displayRef.current?.focus();
        }}
      >
        <CalculatorIcon className="size-4" aria-hidden />
        <span className="sr-only">Calculator</span>
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby="calculator-title"
        className="no-print fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-3xl border border-white/60 bg-surface p-0 text-foreground shadow-[0_24px_80px_rgba(16,52,86,0.3)] backdrop:bg-slate-950/60"
        onKeyDown={onKeyDown}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialogRef.current?.close();
        }}
      >
        <div className="h-1 bg-gradient-to-r from-[#d62978] via-[#8c55a6] to-[#4b8cb5]" />
        <div className="p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-xl bg-accent-soft text-accent-strong">
                <CalculatorIcon className="size-5" aria-hidden />
              </span>
              <div>
                <h2 id="calculator-title" className="text-base font-semibold">Calculator</h2>
                <p className="text-xs text-muted">Quick calculation check</p>
              </div>
            </div>
            <button type="button" className="btn size-10 p-0" aria-label="Close calculator" onClick={() => dialogRef.current?.close()}>
              <X className="size-4" aria-hidden />
            </button>
          </div>

          <div
            ref={displayRef}
            tabIndex={-1}
            aria-label="Calculator display"
            className="rounded-2xl bg-gradient-to-br from-[#103456] to-[#1d5278] px-4 py-4 text-right text-white shadow-inner outline-none"
          >
            <div className="min-h-5 break-all text-sm text-white/70">{state.expression || "\u00a0"}</div>
            <output aria-live="polite" aria-atomic="true" className="mt-2 block min-h-10 break-all text-3xl font-semibold tracking-tight tabular-nums">
              {state.error ?? state.display}
            </output>
          </div>
          <p className="mb-4 mt-2 text-right text-[11px] text-muted">Entry order · Up to 10 decimal places</p>

          <div className="grid grid-cols-4 gap-2">
            {keys.map((key) => (
              <button
                key={key.aria}
                type="button"
                aria-label={key.aria}
                onClick={() => dispatch(key.action)}
                className={`flex h-12 items-center justify-center rounded-xl text-lg font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  key.wide ? "col-span-2" : ""
                } ${
                  key.style === "equals"
                    ? "bg-accent text-white shadow-sm hover:bg-accent-strong"
                    : key.style === "operator"
                      ? "bg-accent-soft text-accent-strong hover:bg-[#f8d7e7]"
                      : key.style === "utility"
                        ? "bg-[#eaf1f8] text-brand hover:bg-[#dce9f5]"
                        : "border border-border bg-surface-muted text-foreground hover:bg-[#eaf1f8]"
                }`}
              >
                {key.action.type === "backspace" ? <Delete className="size-5" aria-hidden /> : key.label}
              </button>
            ))}
          </div>
          <p className="mt-4 text-center text-xs text-muted">Use your keyboard or the buttons above</p>
        </div>
      </dialog>
    </>
  );
}
