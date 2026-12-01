import type { LucideIcon } from 'lucide-react';
import { cn } from '../../utils/formatters';

interface KpiCardProps {
  label: string;
  value: string;
  helperText: string;
  icon: LucideIcon;
  accent?: 'navy' | 'steel' | 'emerald' | 'amber';
  badgeText?: string;
}

const ACCENT_STYLES: Record<NonNullable<KpiCardProps['accent']>, string> = {
  navy: 'bg-[#172B46]/8 text-[#172B46]',
  steel: 'bg-[#315C85]/10 text-[#315C85]',
  emerald: 'bg-[#168568]/10 text-[#168568]',
  amber: 'bg-[#D99035]/12 text-[#A86819]',
};

export function KpiCard({
  label,
  value,
  helperText,
  icon: Icon,
  accent = 'navy',
  badgeText,
}: KpiCardProps) {
  return (
    <div className="flex flex-col justify-between rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:border-[#D0D5DD]">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-[#667085]">{label}</p>
        <div
          className={cn(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
            ACCENT_STYLES[accent],
          )}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </div>
      </div>

      <div className="mt-3">
        <p className="text-2xl font-bold tracking-tight text-[#1D2939] tabular-nums">{value}</p>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#F2F4F7] pt-3">
        <span className="text-xs text-[#667085]">{helperText}</span>
        {badgeText && (
          <span className="rounded bg-[#F3F5F8] px-2 py-0.5 text-[11px] font-medium text-[#315C85]">
            {badgeText}
          </span>
        )}
      </div>
    </div>
  );
}
