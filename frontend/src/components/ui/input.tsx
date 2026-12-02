"use client";

import { ChangeEvent, Children, InputHTMLAttributes, isValidElement, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes, forwardRef, useState } from "react";
import { ChevronDown, Eye, EyeOff } from "lucide-react";
import { resolveFormFieldIndicator, sanitizeFormLabel } from "@/forms/form-field-meta";
import { cn } from "@/lib/utils";

const field = "w-full rounded-lg border border-slate-300/90 bg-white px-3 text-sm text-slate-900 outline-none transition-[box-shadow,border-color,background-color] hover:border-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 disabled:opacity-100 placeholder:font-normal placeholder:text-slate-500/75";

function nodeText(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return nodeText(node.props.children);
  return "";
}

function collectOptions(node: ReactNode, out: { value: string; label: string }[] = []) {
  Children.forEach(node, (child) => {
    if (!isValidElement<{ value?: string | number; children?: ReactNode }>(child)) return;
    if (child.type === "option") {
      const label = nodeText(child.props.children).trim();
      out.push({ value: child.props.value !== undefined ? String(child.props.value) : label, label });
    } else if (child.props.children) {
      collectOptions(child.props.children, out);
    }
  });
  return out;
}

const DEFAULT_MAX_LENGTH_BY_TYPE: Record<string, number> = {
  text: 500,
  search: 200,
  email: 320,
  tel: 32,
  url: 1000,
  password: 128,
};

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, maxLength, type, ...props }, ref) {
  const effectiveMaxLength = maxLength ?? DEFAULT_MAX_LENGTH_BY_TYPE[type ?? "text"];
  return <input ref={ref} type={type} maxLength={effectiveMaxLength} className={cn(field, "h-9", className)} {...props} />;
});

export const PasswordInput = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, "type">>(function PasswordInput({ className, maxLength = 128, ...props }, ref) {
  const [visible, setVisible] = useState(false);
  return (
    <span className="relative block">
      <Input
        ref={ref}
        type={visible ? "text" : "password"}
        maxLength={maxLength}
        className={cn("vju-password-input", className, "pr-10")}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
      >
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </span>
  );
});

export function Select({ className, children, value, defaultValue, onChange, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  const [uncontrolledValue, setUncontrolledValue] = useState(() => (defaultValue !== undefined ? String(defaultValue) : undefined));
  if (props.multiple) {
    return <select className={cn(field, className)} value={value} defaultValue={defaultValue} onChange={onChange} {...props}>{children}</select>;
  }
  const options = collectOptions(children);
  const currentValue = value !== undefined ? String(value) : uncontrolledValue;
  const matched = currentValue !== undefined ? options.find((o) => o.value === currentValue) : undefined;
  const selectedLabel = (matched ?? options[0])?.label ?? "";

  const handleChange = (e: ChangeEvent<HTMLSelectElement>) => {
    if (value === undefined) setUncontrolledValue(e.target.value);
    onChange?.(e);
  };

  return (
    <span
      className={cn(
        "group relative inline-flex h-9 w-full min-w-0 items-center justify-between gap-2 overflow-hidden rounded-lg border border-slate-300/90 bg-white px-3 text-sm font-normal text-slate-900 transition-[box-shadow,border-color,background-color] hover:border-slate-400 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 has-[:disabled]:pointer-events-none has-[:disabled]:border-slate-200 has-[:disabled]:bg-slate-100 has-[:disabled]:text-slate-400 has-[:disabled]:opacity-100",
        className
      )}
    >
      <span aria-hidden="true" className="min-w-0 flex-1 truncate text-left leading-normal">
        {selectedLabel}
      </span>
      <ChevronDown aria-hidden="true" className="size-3.5 shrink-0 text-slate-500 transition-colors group-hover:text-slate-700" />
      <select
        {...props}
        value={value}
        defaultValue={defaultValue}
        onChange={handleChange}
        title={props.title ?? selectedLabel}
        className="absolute inset-0 z-10 size-full cursor-pointer appearance-none opacity-0"
      >
        {children}
      </select>
    </span>
  );
}

export function Textarea({ className, maxLength = 4000, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea maxLength={maxLength} className={cn(field, "min-h-28 py-2.5", className)} {...props} />;
}

export function RequiredMark({ className }: { className?: string }) {
  return (
    <span className={cn("ml-1 font-bold text-destructive", className)} aria-hidden="true">
      *
    </span>
  );
}

export function OptionalMark({ className }: { className?: string }) {
  return (
    <span className={cn("ml-1 text-[11px] font-normal normal-case tracking-normal text-muted-foreground", className)}>
      (Tuỳ chọn)
    </span>
  );
}

export function CharacterCounter({
  value,
  max,
  className,
}: {
  value: string;
  max: number;
  className?: string;
}) {
  const count = value.length;
  const remaining = Math.max(0, max - count);
  const ratio = max > 0 ? count / max : 0;
  const toneClass =
    count >= max
      ? "font-bold text-destructive"
      : ratio >= 0.85
        ? "font-semibold text-primary"
        : "font-normal text-muted-foreground";

  return (
    <span
      data-ui="char-counter"
      aria-live="polite"
      title={`Còn lại ${remaining} ký tự`}
      className={cn("shrink-0 text-[11px] tabular-nums leading-4", toneClass, className)}
    >
      {count}/{max}
    </span>
  );
}

export function FormField({
  label,
  required,
  optional,
  hideIndicator,
  error,
  counter,
  children,
}: {
  label: string;
  required?: boolean;
  optional?: boolean;
  hideIndicator?: boolean;
  hint?: string;
  error?: string;
  counter?: { value: string; max: number };
  children: ReactNode;
}) {
  const cleanLabel = sanitizeFormLabel(label);
  const singleChild = Children.count(children) === 1 ? Children.only(children) : null;
  const isReadOnlyChild =
    isValidElement<{ disabled?: boolean; readOnly?: boolean }>(singleChild) &&
    Boolean(singleChild.props.disabled || singleChild.props.readOnly);
  const indicator = resolveFormFieldIndicator({ required, optional, hideIndicator, isReadOnlyChild });

  return (
    <label
      className={cn(
        "flex min-w-0 flex-col justify-start gap-1.5 self-start text-xs font-semibold text-foreground",
        error && "[&_input]:border-destructive/60 [&_input]:bg-rose-50/50 [&_textarea]:border-destructive/60 [&_textarea]:bg-rose-50/50"
      )}
    >
      <span className="flex h-5 min-w-0 items-center justify-between gap-x-2 leading-5">
        <span className="flex min-w-0 items-baseline gap-x-1">
          <span className="truncate">{cleanLabel}</span>
          {indicator === "required" && (
            <span className="shrink-0 font-bold text-destructive" aria-hidden="true">
              *
            </span>
          )}
          {indicator === "optional" && (
            <span className="shrink-0 text-[11px] font-normal normal-case tracking-normal text-muted-foreground">(Tuỳ chọn)</span>
          )}
        </span>
        {counter && <CharacterCounter value={counter.value} max={counter.max} />}
      </span>
      {children}
      {error && (
        <span role="alert" className="text-[11px] font-medium leading-4 text-destructive">
          {error}
        </span>
      )}
    </label>
  );
}
