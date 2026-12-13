import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-accent text-white hover:opacity-90",
  secondary: "border border-line bg-surface text-ink hover:bg-soft",
  ghost: "text-ink hover:bg-soft",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

export function buttonClasses(variant: Variant = "primary", className = ""): string {
  return `inline-flex h-[var(--size-button)] items-center justify-center gap-2 rounded-pill px-5 text-sm font-medium transition-colors duration-[var(--duration-base)] disabled:cursor-not-allowed disabled:opacity-45 ${VARIANTS[variant]} ${className}`;
}

export function Button({ variant = "primary", className = "", ...props }: ButtonProps) {
  return <button {...props} className={buttonClasses(variant, className)} />;
}
