import { Clock } from 'lucide-react';
import { cn } from '../../utils/formatters';

interface PendingNoticeProps {
  title: string;
  description: string;
  className?: string;
}

export function PendingNotice({ title, description, className }: PendingNoticeProps) {
  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-4 py-3 text-xs text-[#475467]',
        className,
      )}
    >
      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#D99035]" aria-hidden="true" />
      <div className="min-w-0">
        <p className="font-semibold text-[#1D2939]">{title}</p>
        <p className="mt-0.5 leading-relaxed text-[#667085]">{description}</p>
      </div>
    </div>
  );
}
