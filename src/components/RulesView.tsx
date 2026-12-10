import { ArrowRight } from 'lucide-react';

interface RulesViewProps {
  onPlayNow: () => void;
}

export function RulesView({ onPlayNow }: RulesViewProps) {
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="mb-8">
        <p className="text-xs font-semibold text-[#02A652] mb-1.5">
          Goimomi Holidays · Official Challenge Rules
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#17251D]">
          How the 10 Second Challenge Works
        </h1>
      </div>

      <div className="bg-white border border-[#D5EBDD] rounded-2xl divide-y divide-[#E9F8EF]">
        <div className="p-6">
          <h2 className="font-display text-lg font-semibold text-[#17251D] mb-2">
            01. Mandatory Registration
          </h2>
          <p className="text-sm text-[#17251D]/75 leading-relaxed">
            Every participant must register with their full name, valid 10-digit Indian mobile
            number, and privacy consent before entering the stopwatch screen. Each registration
            receives a unique Participant ID (e.g. GH-XXXXXX) to track every attempt cleanly.
          </p>
        </div>

        <div className="p-6">
          <h2 className="font-display text-lg font-semibold text-[#17251D] mb-2">
            02. Manual Stop &amp; Continuous Clock
          </h2>
          <p className="text-sm text-[#17251D]/75 leading-relaxed">
            The target is 10.000 seconds, not an automatic stop point. Once you press START, the
            chronometer runs continuously past 10.000 seconds (10.001, 10.002, and beyond) until
            you manually press STOP. There are no auto-pauses, artificial delays, or automatic
            perfect scores.
          </p>
        </div>

        <div className="p-6">
          <h2 className="font-display text-lg font-semibold text-[#17251D] mb-2">
            03. Exact Precision Scoring
          </h2>
          <p className="text-sm text-[#17251D]/75 leading-relaxed">
            Elapsed time is measured using the browser&apos;s monotonic high-resolution clock
            (performance.now()) and displayed to three decimal places without rounding. Difference
            is calculated as |Actual Stopping Time − 10.000 seconds|. A result counts as Exact only
            when the measured elapsed time equals 10,000 milliseconds.
          </p>
        </div>

        <div className="p-6">
          <h2 className="font-display text-lg font-semibold text-[#17251D] mb-2">
            04. Fairness &amp; Timing Disclosure
          </h2>
          <p className="text-sm text-[#17251D]/75 leading-relaxed">
            Stopwatch timing is measured locally in your browser so tap response stays instant and
            free of network latency. Switching tabs during an attempt is flagged on the attempt
            record while keeping monotonic elapsed time intact. All attempts are saved immediately
            and cannot be altered after submission.
          </p>
        </div>
      </div>

      <div className="mt-8 flex justify-end">
        <button
          type="button"
          onClick={onPlayNow}
          className="px-6 py-3 rounded-xl bg-[#02A652] hover:bg-[#028D45] text-white font-display font-semibold text-sm inline-flex items-center gap-2 transition-colors"
        >
          <span>Enter the Challenge</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </main>
  );
}
