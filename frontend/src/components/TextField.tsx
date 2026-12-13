import type { InputHTMLAttributes } from "react";
import { useId } from "react";

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
}

export function TextField({ label, hint, className = "", ...props }: TextFieldProps) {
  const id = useId();

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium tracking-label text-muted uppercase">
        {label}
      </label>
      <input
        id={id}
        {...props}
        className={`h-[var(--size-button)] rounded-sm border border-line bg-surface px-3 text-sm text-ink placeholder:text-muted ${className}`}
      />
      {hint ? <span className="text-xs text-muted">{hint}</span> : null}
    </div>
  );
}
