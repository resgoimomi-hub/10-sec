import { useState } from 'react';
import { ArrowDown, ArrowRight, Mountain } from 'lucide-react';
import kashmirHeroImg from '../assets/images/kashmir_dal_lake_hero_1796923438027.jpg';

interface HeroSectionProps {
  hasSession: boolean;
  onStartChallengeClick: () => void;
  onContinueExisting: () => void;
}

export function HeroSection({
  hasSession,
  onStartChallengeClick,
  onContinueExisting,
}: HeroSectionProps) {
  const [heroImageError, setHeroImageError] = useState(false);

  return (
    <section
      aria-label="Kashmir Package Free 10 Seconds Challenge"
      className="relative bg-[#103D29] text-white overflow-hidden border-b border-[#02A652]/30"
    >
      {/* Full-bleed Kashmir Dal Lake & Himalayas Photography Backdrop */}
      {!heroImageError ? (
        <img
          src={kashmirHeroImg}
          alt="Dal Lake and snow-capped Himalayan mountains in Kashmir"
          referrerPolicy="no-referrer"
          onError={() => setHeroImageError(true)}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-45"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center opacity-15"
        >
          <Mountain className="w-40 h-40 text-[#E9F8EF]" />
        </div>
      )}

      {/* Measured Contrast Scrim for WCAG AA Legibility Across All Tablet Screens */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#103D29]/85 via-[#103D29]/70 to-[#103D29]/95"
      />

      {/* Centered Campaign Focal Composition */}
      <div className="relative z-10 max-w-5xl mx-auto px-5 sm:px-8 lg:px-10 py-10 sm:py-14 md:py-16 lg:py-20 text-center flex flex-col items-center">
        <p className="text-xs sm:text-sm font-semibold tracking-[0.14em] uppercase text-[#E9F8EF] mb-2 sm:mb-3">
          Goimomi Holidays · 10 Seconds Challenge
        </p>

        {/* 1. HUGE FREE! HEADLINE — Flat solid yellow #FFD700 */}
        <h1 className="w-full">
          <span className="block font-display font-black uppercase text-[5.25rem] sm:text-[7.25rem] md:text-[9.25rem] lg:text-[10.5rem] leading-[0.86] tracking-[-0.04em] text-[#FFD700] select-none">
            FREE!
          </span>

          {/* 2. KASHMIR PACKAGE FOR FREE! */}
          <span className="block font-display font-extrabold uppercase text-2xl sm:text-4xl md:text-[2.75rem] lg:text-[3.25rem] tracking-tight text-white leading-tight mt-3 sm:mt-4">
            KASHMIR PACKAGE FOR FREE!
          </span>
        </h1>

        {/* 3. ₹6,500 WORTH KASHMIR PACKAGE – ABSOLUTELY FREE! */}
        <div className="mt-5 sm:mt-6 w-full max-w-2xl rounded-2xl bg-[#02A652] border border-white/25 px-5 py-3.5 sm:px-8 sm:py-4">
          <p className="font-display font-extrabold text-base sm:text-xl md:text-2xl tracking-tight text-white">
            <span className="text-[#FFD700] tabular-nums">₹6,500 WORTH</span> KASHMIR PACKAGE –{' '}
            <span className="text-[#FFD700]">ABSOLUTELY FREE!</span>
          </p>
        </div>

        {/* Supporting Line */}
        <p className="mt-4 sm:mt-5 text-base sm:text-lg md:text-xl font-medium text-[#E9F8EF] max-w-2xl leading-relaxed">
          &ldquo;Unga timing correct-ah irundha, Kashmir pogura chance unga kaiyil!&rdquo;
        </p>

        {/* Clear Primary Action */}
        <div className="mt-7 sm:mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={onStartChallengeClick}
            className="w-full sm:w-auto min-h-[52px] px-8 py-3.5 rounded-xl bg-white hover:bg-[#E9F8EF] text-[#103D29] font-display font-extrabold text-sm sm:text-base tracking-wide inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]"
          >
            <span>REGISTER &amp; PLAY CHALLENGE</span>
            <ArrowDown className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 text-[#02A652]" />
          </button>

          {hasSession && (
            <button
              type="button"
              onClick={onContinueExisting}
              className="w-full sm:w-auto min-h-[52px] px-6 py-3 rounded-xl border border-white/35 bg-[#103D29]/70 hover:bg-[#103D29] text-[#FFD700] font-display font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Continue Active Session</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
