import type { LucideIcon } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';

type ButtonVariant = 'primary' | 'dark' | 'secondary' | 'quiet';
type ButtonSize = 'sm' | 'md';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  // Lime is the primary action; charcoal text keeps contrast above 12:1.
  primary: 'bg-marker text-ink hover:bg-marker-strong shadow-[inset_0_-2px_0_rgb(29_32_37/0.14)]',
  dark: 'bg-ink text-white hover:bg-ink-soft',
  secondary: 'border border-rule-strong bg-paper text-ink hover:border-ink',
  quiet: 'text-ink-soft hover:bg-ink/5 hover:text-ink',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 gap-1.5 px-3 text-sm',
  md: 'h-11 gap-2 px-4 text-[0.9375rem]',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly icon?: LucideIcon;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  className = '',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex shrink-0 items-center justify-center rounded-[10px] font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {Icon !== undefined && <Icon className="size-4 shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}
