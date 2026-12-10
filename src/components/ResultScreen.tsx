import { useState } from 'react';
import { Award, CheckCircle2, Clock, Home, RotateCcw, Share2, Timer } from 'lucide-react';
import { formatSecondsDecimal, formatStopwatch } from '../lib/timing.ts';
import type { AttemptRecord, ParticipantSession } from '../types.ts';

interface ResultScreenProps {
  participant: ParticipantSession;
  latestAttempt: AttemptRecord;
  sessionAttempts: AttemptRecord[];
  onPlayAgain: () => void;
  onBackHome: () => void;
}

const CONFETTI_COLORS = ['#02A652', '#10B981', '#F59E0B', '#17251D', '#34D399'];

export function ResultScreen({
  participant,
  latestAttempt,
  sessionAttempts,
  onPlayAgain,
  onBackHome,
}: ResultScreenProps) {
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const isExact = latestAttempt.status === 'EXACT';
  const isEarly = latestAttempt.status === 'EARLY';

  const headline = isExact
    ? 'INCREDIBLE! PERFECT 10.000!'
    : isEarly
      ? 'TOO EARLY! TRY AGAIN!'
      : 'TOO LATE! TRY AGAIN!';

  const statusLabel = isExact
    ? 'Exact Match'
    : isEarly
      ? 'Early Stop'
      : 'Late Stop';

  const differenceText = isExact
    ? '0.000 seconds difference'
    : `${formatSecondsDecimal(latestAttempt.differenceMs)} seconds ${isEarly ? 'early' : 'late'}`;

  const handleShare = async () => {
    const shareText = isExact
      ? `I hit an exact 10.000 seconds on Goimomi Holidays – The 10 Second Challenge!`
      : `I stopped at ${formatSecondsDecimal(latestAttempt.actualElapsedMs)}s (${differenceText}) in Goimomi Holidays – The 10 Second Challenge! Can you hit 10.000s?`;

    const shareUrl = window.location.origin;

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Goimomi Holidays – The 10 Second Challenge',
          text: shareText,
          url: shareUrl,
        });
        setShareFeedback('Result shared.');
        return;
      } catch {
        // Fall through to clipboard if cancelled or unsupported
      }
    }

    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      setShareFeedback('Result copied to clipboard.');
      setTimeout(() => setShareFeedback(null), 3000);
    } catch {
      setShareFeedback('Share text ready: ' + shareText);
    }
  };

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="relative overflow-hidden rounded-3xl bg-white border border-[#D5EBDD] shadow-[0_14px_42px_rgba(2,166,82,0.08)] p-6 sm:p-10 text-center">
        {isExact && (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-56 overflow-hidden" aria-hidden="true">
            {Array.from({ length: 18 }).map((_, idx) => (
              <span
                key={idx}
                className="animate-confetti absolute top-0 w-2.5 h-3.5 rounded-sm"
                style={{
                  left: `${((idx * 19 + 7) % 92) + 4}%`,
                  backgroundColor: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
                  animationDelay: `${(idx % 6) * 110}ms`,
                }}
              />
            ))}
          </div>
        )}

        <div className="relative z-10">
          <div
            className={`mx-auto w-14 h-14 rounded-2xl flex items-center justify-center mb-4 ${
              isExact
                ? 'bg-[#02A652] text-white'
                : isEarly
                  ? 'bg-[#FEF3C7] text-[#B45309]'
                  : 'bg-[#FEE2E2] text-[#B91C1C]'
            }`}
          >
            {isExact ? (
              <Award className="w-7 h-7" />
            ) : (
              <Clock className="w-7 h-7" />
            )}
          </div>

          <div className="flex items-center justify-center gap-2 text-xs font-medium text-[#17251D]/70 mb-2">
            <span>{participant.fullName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{participant.participantCode}</span>
            <span aria-hidden="true">·</span>
            <span>{statusLabel}</span>
          </div>

          <h1
            className={`font-display text-2xl sm:text-4xl font-bold tracking-tight text-balance mb-6 ${
              isExact ? 'text-[#02A652]' : 'text-[#17251D]'
            }`}
          >
            {headline}
          </h1>

          <div className="rounded-2xl bg-[#F5FBF7] border border-[#D5EBDD] p-6 sm:p-8 mb-6">
            <p className="text-xs font-semibold text-[#17251D]/60 mb-1.5">
              Your Actual Stopping Time
            </p>
            <p className="font-mono text-5xl sm:text-6xl font-bold tracking-tight text-[#17251D]">
              {formatStopwatch(latestAttempt.actualElapsedMs)}
            </p>
            <p className="font-mono text-xs sm:text-sm font-medium text-[#02A652] mt-2">
              Measured precision: {formatSecondsDecimal(latestAttempt.actualElapsedMs)}s ({latestAttempt.actualElapsedMs} ms)
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 pt-6 border-t border-[#D5EBDD] text-left sm:text-center">
              <div>
                <p className="text-xs text-[#17251D]/60">Target Time</p>
                <p className="font-mono text-base font-semibold text-[#17251D] mt-0.5">
                  10.000 seconds
                </p>
              </div>
              <div>
                <p className="text-xs text-[#17251D]/60">Difference from Target</p>
                <p className="font-mono text-base font-semibold text-[#17251D] mt-0.5">
                  {differenceText}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#17251D]/60">Recorded Status</p>
                <p
                  className={`text-base font-semibold mt-0.5 inline-flex items-center gap-1.5 ${
                    isExact
                      ? 'text-[#02A652]'
                      : isEarly
                        ? 'text-[#B45309]'
                        : 'text-[#B91C1C]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{statusLabel}</span>
                </p>
              </div>
            </div>
          </div>

          {latestAttempt.wasBackgrounded && (
            <p className="text-xs text-[#B45309] mb-4">
              Note: Browser tab switched during this run; monotonic elapsed time was preserved.
            </p>
          )}

          {shareFeedback && (
            <div
              role="status"
              className="mb-4 p-2.5 rounded-lg bg-[#E9F8EF] border border-[#02A652]/25 text-xs font-medium text-[#17251D]"
            >
              {shareFeedback}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <button
              type="button"
              onClick={onPlayAgain}
              className="px-6 py-3.5 rounded-xl bg-[#02A652] hover:bg-[#028D45] text-white font-display font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors shadow-[0_6px_18px_rgba(2,166,82,0.22)] whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>PLAY AGAIN</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="px-6 py-3.5 rounded-xl bg-white hover:bg-[#F5FBF7] border border-[#CBE7D5] text-[#17251D] font-display font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Share2 className="w-4 h-4 text-[#02A652]" />
              <span>SHARE RESULT</span>
            </button>

            <button
              type="button"
              onClick={onBackHome}
              className="px-5 py-3.5 rounded-xl bg-white hover:bg-[#F5FBF7] border border-transparent hover:border-[#D5EBDD] text-[#17251D]/75 hover:text-[#17251D] font-display font-medium text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Home className="w-4 h-4" />
              <span>BACK TO HOME</span>
            </button>
          </div>

          <p className="text-[11px] text-[#17251D]/50 mt-5">
            Measured via client high-resolution monotonic timing (performance.now()) without rounding.
          </p>
        </div>
      </div>

      {sessionAttempts.length > 0 && (
        <section className="mt-8 bg-white border border-[#D5EBDD] rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="font-display text-base sm:text-lg font-semibold text-[#17251D] flex items-center gap-2">
              <Timer className="w-4 h-4 text-[#02A652]" />
              <span>Your Recorded Attempts</span>
            </h2>
            <span className="text-xs font-mono text-[#17251D]/60">
              {sessionAttempts.length} {sessionAttempts.length === 1 ? 'attempt' : 'attempts'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#D5EBDD] text-xs text-[#17251D]/60">
                  <th className="py-2.5 pr-4 font-semibold">Attempt ID</th>
                  <th className="py-2.5 px-4 font-semibold">Stopping Time</th>
                  <th className="py-2.5 px-4 font-semibold">Difference</th>
                  <th className="py-2.5 pl-4 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9F8EF]">
                {sessionAttempts.map((att) => (
                  <tr key={att.attemptCode} className="hover:bg-[#FAFDFB]">
                    <td className="py-2.5 pr-4 font-mono text-xs text-[#17251D]/75">
                      {att.attemptCode}
                    </td>
                    <td className="py-2.5 px-4 font-mono font-semibold text-[#17251D]">
                      {formatStopwatch(att.actualElapsedMs)}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[#17251D]/80">
                      {formatSecondsDecimal(att.differenceMs)}s
                    </td>
                    <td className="py-2.5 pl-4 text-right font-medium text-xs">
                      <span
                        className={
                          att.status === 'EXACT'
                            ? 'text-[#02A652] font-semibold'
                            : att.status === 'EARLY'
                              ? 'text-[#B45309]'
                              : 'text-[#B91C1C]'
                        }
                      >
                        {att.status === 'EXACT'
                          ? 'Exact Match'
                          : att.status === 'EARLY'
                            ? 'Early'
                            : 'Late'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
