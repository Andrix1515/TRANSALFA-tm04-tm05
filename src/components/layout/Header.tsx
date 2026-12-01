import { Activity, Database, Menu, RefreshCw } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useApiStatus } from '../../context/apiStatusStore';
import { STUDY_METADATA } from '../../data/baseData';
import { Badge } from '../ui/Badge';
import { ROUTE_TITLES } from './navigation';

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export function Header({ onOpenMobileMenu }: HeaderProps) {
  const { pathname } = useLocation();
  const { status, engineLabel, refreshStatus } = useApiStatus();
  const routeMeta = ROUTE_TITLES[pathname] ?? {
    title: 'TRANS ALFA OPTIMIZER',
    group: 'Plataforma',
  };

  const badgeVariant =
    status === 'online' ? 'success' : status === 'checking' ? 'info' : 'pending';

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-[#E4E7EC] bg-white px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menú lateral"
          className="inline-flex items-center justify-center rounded-lg border border-[#E4E7EC] bg-white p-2 text-[#1D2939] transition-colors hover:bg-[#F3F5F8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#315C85]/40 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-medium text-[#667085]">
            <span className="hidden sm:inline">TRANS ALFA OPTIMIZER</span>
            <span className="hidden sm:inline" aria-hidden="true">
              /
            </span>
            <span>{routeMeta.group}</span>
          </div>
          <h1 className="truncate text-sm font-semibold text-[#1D2939] sm:text-base">
            {routeMeta.title}
          </h1>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <Badge variant="navy" className="hidden md:inline-flex">
          <Database className="h-3 w-3" aria-hidden="true" />
          Escenario: {STUDY_METADATA.scenarioLabel}
        </Badge>

        <button
          type="button"
          onClick={() => void refreshStatus()}
          title="Comprobar conexión con el servidor FastAPI"
          className="inline-flex items-center gap-1 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#315C85]/40"
        >
          <Badge variant={badgeVariant}>
            {status === 'checking' ? (
              <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
            ) : (
              <Activity className="h-3 w-3" aria-hidden="true" />
            )}
            <span>{engineLabel}</span>
          </Badge>
        </button>
      </div>
    </header>
  );
}
