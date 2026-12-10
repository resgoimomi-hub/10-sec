import { GoimomiLogo } from './GoimomiLogo.tsx';

export type ActiveView = 'welcome' | 'game' | 'result' | 'leaderboard' | 'rules' | 'admin';

interface BrandHeaderProps {
  activeView: ActiveView;
  hasSession: boolean;
  onNavigate: (view: ActiveView) => void;
  onPrimaryAction: () => void;
}

export function BrandHeader({
  activeView,
  hasSession,
  onNavigate,
  onPrimaryAction,
}: BrandHeaderProps) {
  const navLinkClass = (isActive: boolean) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
      isActive
        ? 'text-[#02A652] border-[#02A652]'
        : 'text-[#17251D]/70 border-transparent hover:text-[#17251D] hover:border-[#02A652]/30'
    }`;

  const primaryLabel =
    activeView === 'admin'
      ? 'Back to Challenge'
      : hasSession && activeView !== 'game'
        ? 'Open Timer'
        : activeView === 'game'
          ? 'Switch Player'
          : 'Play Now';

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-[#D5EBDD]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => onNavigate('welcome')}
          aria-label="Goimomi Holidays Home"
          className="flex items-center text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#02A652] rounded-lg py-1"
        >
          <GoimomiLogo className="h-9 sm:h-10 w-auto shrink-0" />
        </button>

        <nav className="hidden md:flex items-center gap-6" aria-label="Primary navigation">
          <button
            type="button"
            onClick={() => onNavigate(hasSession ? 'game' : 'welcome')}
            className={navLinkClass(activeView === 'welcome' || activeView === 'game' || activeView === 'result')}
          >
            Challenge
          </button>
          <button
            type="button"
            onClick={() => onNavigate('leaderboard')}
            className={navLinkClass(activeView === 'leaderboard')}
          >
            Leaderboard
          </button>
          <button
            type="button"
            onClick={() => onNavigate('rules')}
            className={navLinkClass(activeView === 'rules')}
          >
            Rules
          </button>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className={navLinkClass(activeView === 'admin')}
          >
            Admin
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="md:hidden text-xs font-medium text-[#17251D]/75 hover:text-[#17251D] whitespace-nowrap shrink-0 px-2 py-1.5"
          >
            Admin
          </button>
          <button
            type="button"
            onClick={onPrimaryAction}
            className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#02A652] hover:bg-[#028D45] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#02A652] focus-visible:ring-offset-2"
          >
            {primaryLabel}
          </button>
        </div>
      </div>
    </header>
  );
}
