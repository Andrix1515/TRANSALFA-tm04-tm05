import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../utils/formatters';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#172B46] text-white border-[#172B46] hover:bg-[#1E3759] focus-visible:ring-[#315C85]/40',
  secondary:
    'bg-[#315C85] text-white border-[#315C85] hover:bg-[#284D70] focus-visible:ring-[#315C85]/40',
  outline:
    'bg-white text-[#1D2939] border-[#E4E7EC] hover:bg-[#F8FAFC] hover:border-[#D0D5DD] focus-visible:ring-[#315C85]/30',
  ghost:
    'bg-transparent text-[#475467] border-transparent hover:bg-[#F3F5F8] hover:text-[#1D2939] focus-visible:ring-[#315C85]/30',
};

export function Button({
  variant = 'outline',
  className,
  disabled,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2',
        VARIANT_CLASSES[variant],
        disabled && 'cursor-not-allowed opacity-55 hover:bg-inherit',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
