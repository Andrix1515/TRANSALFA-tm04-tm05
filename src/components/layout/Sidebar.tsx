import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useApiStatus } from '../../context/apiStatusStore';
import { cn } from '../../utils/formatters';
import { NAVIGATION_GROUPS } from './navigation';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { status } = useApiStatus();
  const sidebarContent = (isMobile: boolean) => {
    const isCompact = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col bg-[#172B46] text-white select-none">
        {/* Brand header */}
        <div
          className={cn(
            'flex h-16 shrink-0 items-center border-b border-white/10 px-4',
            isCompact ? 'justify-center' : 'justify-between',
          )}
        >
          <div className="flex items-center gap-3 overflow-hidden">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-[#315C85] text-xs font-bold tracking-wider text-white"
              aria-hidden="true"
            >
              TA
            </div>
            {!isCompact && (
              <div className="min-w-0">
                <p className="truncate text-xs font-bold tracking-[0.08em] text-white">
                  TRANS ALFA
                </p>
                <p className="truncate text-[10px] font-medium tracking-[0.14em] text-[#A9BED6]">
                  OPTIMIZER
                </p>
              </div>
            )}
          </div>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Cerrar menú de navegación"
              className="rounded-md p-1.5 text-white/75 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            !isCompact && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Contraer barra lateral"
                title="Contraer barra lateral"
                className="rounded-md p-1.5 text-white/70 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {/* Navigation groups */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5" aria-label="Menú principal">
          {NAVIGATION_GROUPS.map((group) => (
            <div key={group.section}>
              {!isCompact ? (
                <p className="mb-2 px-2.5 text-[10px] font-semibold tracking-[0.12em] text-[#8FA8C4] uppercase">
                  {group.section}
                </p>
              ) : (
                <div className="mx-2 mb-2 border-t border-white/10" aria-hidden="true" />
              )}

              <ul className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.path}>
                      <NavLink
                        to={item.path}
                        end={item.path === '/'}
                        onClick={isMobile ? onCloseMobile : undefined}
                        title={isCompact ? item.label : undefined}
                        className={({ isActive }) =>
                          cn(
                            'group flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40',
                            isCompact && 'justify-center px-2',
                            isActive
                              ? 'bg-[#315C85] text-white shadow-xs'
                              : 'text-[#CBD7E6] hover:bg-white/8 hover:text-white',
                          )
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {!isCompact && <span className="truncate">{item.label}</span>}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Footer / Collapse control */}
        <div className="shrink-0 border-t border-white/10 p-3">
          {!isMobile && isCompact ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expandir barra lateral"
              title="Expandir barra lateral"
              className="flex w-full items-center justify-center rounded-lg p-2 text-white/75 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <div className="rounded-lg bg-white/6 px-3 py-2.5">
              <p className="text-[11px] font-medium text-white/90">Etapa 2 · Motor LP / MILP</p>
              <p className="mt-0.5 text-[11px] text-[#9BB2CA]">
                {status === 'online'
                  ? 'FastAPI + HiGHS en línea'
                  : 'Modo referencia offline'}
              </p>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-[#172B46] transition-[width] duration-200 lg:block',
          collapsed ? 'w-[72px]' : 'w-64',
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-[#172B46]/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
