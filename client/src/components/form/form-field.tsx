"use client";

import { useField } from "formik";
import { useState, type ComponentProps, type ReactNode } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils/cn";

type ShellProps = {
  name: string;
  label: string;
  error?: string;
  /** Shown on the right of the label, e.g. a "forgot password" link. */
  labelAction?: ReactNode;
  hint?: string;
  children: ReactNode;
};

/** Label, hint and error around a single control; ids follow `name` so the control can reference them. */
export function FormFieldShell({ name, label, error, labelAction, hint, children }: ShellProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex min-h-4 items-center justify-between gap-2">
        <Label htmlFor={name}>{label}</Label>
        {labelAction}
      </div>

      {children}

      {hint && !error && (
        <p id={`${name}-hint`} className="text-xs leading-5 text-zinc-500">
          {hint}
        </p>
      )}

      {error && (
        <p id={`${name}-error`} className="text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

/** Formik binding plus the id/aria props a control inside `FormFieldShell` needs. */
function useFieldControl(name: string, hint?: string) {
  const [field, meta] = useField<string>(name);
  const error = meta.touched ? meta.error : undefined;

  return {
    error,
    control: {
      ...field,
      id: name,
      "aria-invalid": !!error,
      "aria-describedby": error ? `${name}-error` : hint ? `${name}-hint` : undefined,
    },
  };
}

export type FormTextFieldProps = Omit<ComponentProps<"input">, "name"> & {
  name: string;
  label: string;
  labelAction?: ReactNode;
  hint?: string;
  /** Rendered inside the input on the right, e.g. a show/hide button. */
  suffix?: ReactNode;
};

export function FormTextField({ name, label, labelAction, hint, suffix, className, ...props }: FormTextFieldProps) {
  const { error, control } = useFieldControl(name, hint);

  return (
    <FormFieldShell name={name} label={label} error={error} labelAction={labelAction} hint={hint}>
      <div className="relative">
        <Input {...control} {...props} className={cn(suffix && "pr-14", className)} />
        {suffix && <div className="absolute inset-y-0 right-3 flex items-center">{suffix}</div>}
      </div>
    </FormFieldShell>
  );
}

type FormPasswordFieldProps = Omit<FormTextFieldProps, "type" | "suffix"> & {
  showLabel: string;
  hideLabel: string;
};

export function FormPasswordField({ showLabel, hideLabel, ...props }: FormPasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <FormTextField
      {...props}
      type={visible ? "text" : "password"}
      suffix={
        <button
          type="button"
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
          className="text-xs font-semibold text-zinc-300 hover:text-white"
        >
          {visible ? hideLabel : showLabel}
        </button>
      }
    />
  );
}

export type FormCheckboxFieldProps = Omit<ComponentProps<"input">, "name" | "type"> & {
  name: string;
  label: string;
};

export function FormCheckboxField({ name, label, className, ...props }: FormCheckboxFieldProps) {
  const [field] = useField<boolean>({ name, type: "checkbox" });

  return (
    <label htmlFor={name} className="flex items-center gap-2 text-xs text-zinc-200">
      <input
        {...props}
        name={field.name}
        checked={field.checked}
        onChange={field.onChange}
        onBlur={field.onBlur}
        id={name}
        type="checkbox"
        className={cn("size-4 accent-[#F5B82E]", className)}
      />
      {label}
    </label>
  );
}
