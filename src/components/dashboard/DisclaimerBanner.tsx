import { Info } from 'lucide-react';
import { STUDY_METADATA } from '../../data/baseData';
import { cn } from '../../utils/formatters';

interface DisclaimerBannerProps {
  className?: string;
}

export function DisclaimerBanner({ className }: DisclaimerBannerProps) {
  return (
    <aside
      aria-label="Aviso metodológico del estudio"
      className={cn(
        'flex items-start gap-3 rounded-xl border border-[#E4E7EC] bg-white px-4 py-3.5 text-xs text-[#667085] shadow-[0_1px_2px_rgba(16,24,40,0.03)]',
        className,
      )}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#315C85]" aria-hidden="true" />
      <p className="leading-relaxed">{STUDY_METADATA.disclaimerText}</p>
    </aside>
  );
}
