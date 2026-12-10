import { GoimomiLogo } from './GoimomiLogo.tsx';
import type { ActiveView } from './BrandHeader.tsx';

interface BottomFloatingBarProps {
  activeView: ActiveView;
  hasSession: boolean;
  onNavigate: (view: ActiveView) => void;
  onPrimaryAction: () => void;
}

export function BottomFloatingBar({
  activeView,
  hasSession,
  onNavigate,
  onPrimaryAction,
}: BottomFloatingBarProps) {
  const linkClass = (isActive: boolean) =>
    `text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer px-1.5 py-1 rounded-md ${
      isActive ? 'text-[#02A652]' : 'text-[#17251D]/70 hover:text-[#17251D]'
    }`;

  return (
    <div
      aria-label="Quick navigation bar"
      className="pointer-events-none fixed bottom-3 inset-x-0 z-20 px-4 flex justify-center"
    >
      <div className="pointer-events-auto h-12 px-3.5 sm:px-5 rounded-2xl bg-white border border-[#D5EBDD] shadow-[0_10px_28px_rgba(16,61,41,0.11)] flex items-center justify-between gap-3 sm:gap-5 max-w-2xl w-full sm:w-auto">
        <button
          type="button"
          onClick={() => onNavigate('welcome')}
          aria-label="Goimomi Holidays Home"
          className="flex items-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#02A652] rounded-md"
        >
          <GoimomiLogo className="h-6 sm:h-7 w-auto" />
        </button>

        <nav className="flex items-center gap-2 sm:gap-4" aria-label="Bottom quick navigation">
          <button
            type="button"
            onClick={() => onNavigate('welcome')}
            className={linkClass(activeView === 'welcome')}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => onNavigate('leaderboard')}
            className={linkClass(activeView === 'leaderboard')}
          >
            Leaderboard
          </button>
          <button
            type="button"
            onClick={() => onNavigate('rules')}
            className={`hidden sm:inline-block ${linkClass(activeView === 'rules')}`}
          >
            Rules
          </button>
          <button
            type="button"
            onClick={onPrimaryAction}
            className="px-3 py-1.5 rounded-lg bg-[#02A652] hover:bg-[#028D45] text-white text-xs font-display font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {hasSession ? 'Open Timer' : 'Register'}
          </button>
        </nav>
      </div>
    </div>
  );
}
