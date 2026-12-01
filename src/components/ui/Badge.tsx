import type { ReactNode } from 'react';
import { cn } from '../../utils/formatters';

type BadgeVariant = 'neutral' | 'navy' | 'info' | 'success' | 'warning' | 'pending';

interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'border-[#E4E7EC] bg-[#F8FAFC] text-[#475467]',
  navy: 'border-[#172B46]/20 bg-[#172B46]/8 text-[#172B46]',
  info: 'border-[#315C85]/25 bg-[#315C85]/10 text-[#315C85]',
  success: 'border-[#168568]/25 bg-[#168568]/10 text-[#168568]',
  warning: 'border-[#D99035]/30 bg-[#D99035]/12 text-[#A86819]',
  pending: 'border-[#D99035]/30 bg-[#FEF6EB] text-[#9A5D12]',
};

export function Badge({ children, variant = 'neutral', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
