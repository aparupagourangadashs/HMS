"use client";

import {
  createContext,
  useActionState,
  useContext,
  useEffect,
  useRef,
  startTransition,
  type ReactNode,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
} from "react";
import { toast } from "sonner";
import { Loader2, Printer } from "lucide-react";
import type { ActionState } from "@/lib/actions";

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;

const ErrorsContext = createContext<Record<string, string>>({});
const PendingContext = createContext(false);

/** Form bound to a server action. Shows a toast for the result and inline field errors. */
export function ActionForm({
  action,
  children,
  className = "",
  resetOnSuccess = false,
  onSuccess,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(state.message);
      if (resetOnSuccess) formRef.current?.reset();
      onSuccess?.();
    } else {
      toast.error(state.message);
    }
    // Only react to a new server response.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.at]);

  return (
    <ErrorsContext.Provider value={state?.ok ? {} : (state?.errors ?? {})}>
      <PendingContext.Provider value={pending}>
        <form
          ref={formRef}
          className={className}
          noValidate
          onSubmit={(event) => {
            // Submitting via a transition (not the action prop) keeps typed values when validation fails;
            // React would otherwise reset uncontrolled fields after every action.
            event.preventDefault();
            if (pending) return;
            const submitter = (event.nativeEvent as SubmitEvent).submitter;
            const formData = new FormData(event.currentTarget, submitter);
            startTransition(() => formAction(formData));
          }}
        >
          {children}
        </form>
      </PendingContext.Provider>
    </ErrorsContext.Provider>
  );
}

export function useFieldError(name: string) {
  return useContext(ErrorsContext)[name];
}

function FieldShell({ name, label, hint, children }: { name: string; label: string; hint?: string; children: ReactNode }) {
  const error = useFieldError(name);
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={name}>
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${name}-error`} className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1 text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function Field({
  name,
  label,
  hint,
  ...props
}: { name: string; label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const error = useFieldError(name);
  return (
    <FieldShell name={name} label={label} hint={hint}>
      <input
        id={name}
        name={name}
        className="input"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-error` : undefined}
        {...props}
      />
    </FieldShell>
  );
}

export function SelectField({
  name,
  label,
  hint,
  options,
  placeholder = "Select…",
  ...props
}: {
  name: string;
  label: string;
  hint?: string;
  options: { value: string | number; label: string }[];
  placeholder?: string;
} & SelectHTMLAttributes<HTMLSelectElement>) {
  const error = useFieldError(name);
  return (
    <FieldShell name={name} label={label} hint={hint}>
      <select
        id={name}
        name={name}
        className="input"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-error` : undefined}
        {...props}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function SubmitButton({
  children,
  variant = "primary",
  className = "",
  confirm,
}: {
  children: ReactNode;
  variant?: "primary" | "default" | "danger";
  className?: string;
  confirm?: string;
}) {
  const pending = useContext(PendingContext);
  const variants = { primary: "btn-primary", default: "", danger: "btn-danger" };
  return (
    <button
      type="submit"
      disabled={pending}
      className={`btn ${variants[variant]} ${className}`}
      onClick={(e) => {
        // Let invalid forms through unconfirmed so the server's field errors show first.
        const valid = e.currentTarget.form?.checkValidity() ?? true;
        if (confirm && valid && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

/** Small inline form for row actions such as activate/deactivate. */
export function RowAction({
  action,
  fields,
  label,
  variant = "default",
  confirm,
}: {
  action: Action;
  fields: Record<string, string | number>;
  label: string;
  variant?: "primary" | "default" | "danger";
  confirm?: string;
}) {
  return (
    <ActionForm action={action} className="inline">
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <SubmitButton variant={variant} className="btn-sm" confirm={confirm}>
        {label}
      </SubmitButton>
    </ActionForm>
  );
}

export function PrintButton({ label = "Print" }: { label?: string }) {
  return (
    <button type="button" className="btn" onClick={() => window.print()}>
      <Printer className="size-4" aria-hidden />
      {label}
    </button>
  );
}

/** Shows a one-off toast, e.g. after a redirect from a create action. */
export function FlashToast({ message }: { message?: string }) {
  const shown = useRef(false);
  useEffect(() => {
    if (message && !shown.current) {
      shown.current = true;
      toast.success(message);
    }
  }, [message]);
  return null;
}
