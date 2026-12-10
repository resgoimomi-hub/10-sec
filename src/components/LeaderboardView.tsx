import { useEffect, useState } from 'react';
import { RefreshCw, Trophy } from 'lucide-react';
import { formatSecondsDecimal, formatStopwatch } from '../lib/timing.ts';
import type { LeaderboardEntry } from '../types.ts';

interface LeaderboardViewProps {
  onPlayNow: () => void;
}

export function LeaderboardView({ onPlayNow }: LeaderboardViewProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLeaderboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/leaderboard');
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Could not load standings.');
        return;
      }
      setEntries(data.entries || []);
    } catch {
      setError('Network error while loading leaderboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLeaderboard();
  }, []);

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-semibold text-[#02A652] mb-1.5">
            Goimomi Holidays · Precision Standings
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#17251D]">
            Closest to 10.000 Seconds
          </h1>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => void loadLeaderboard()}
            className="px-3.5 py-2 rounded-lg border border-[#D5EBDD] bg-white hover:bg-[#F5FBF7] text-xs font-semibold text-[#17251D] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={onPlayNow}
            className="px-4 py-2 rounded-lg bg-[#02A652] hover:bg-[#028D45] text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            Try the Challenge
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#D5EBDD] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-10 rounded-lg bg-[#E9F8EF]/70 animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-[#B91C1C] mb-3">{error}</p>
            <button
              type="button"
              onClick={() => void loadLeaderboard()}
              className="px-4 py-2 rounded-lg bg-[#02A652] text-white text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        ) : entries.length === 0 ? (
          <div className="p-10 text-center">
            <Trophy className="w-10 h-10 text-[#02A652]/60 mx-auto mb-3" />
            <h2 className="font-display text-lg font-semibold text-[#17251D] mb-1">
              No Attempts Recorded Yet
            </h2>
            <p className="text-sm text-[#17251D]/70 mb-5">
              Register and be the first participant to set a benchmark near 10.000 seconds.
            </p>
            <button
              type="button"
              onClick={onPlayNow}
              className="px-5 py-2.5 rounded-xl bg-[#02A652] hover:bg-[#028D45] text-white text-sm font-semibold transition-colors"
            >
              Register &amp; Play
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F5FBF7] border-b border-[#D5EBDD] text-xs text-[#17251D]/65">
                  <th className="py-3 px-4 font-semibold">Rank</th>
                  <th className="py-3 px-4 font-semibold">Participant</th>
                  <th className="py-3 px-4 font-semibold text-right">Stopping Time</th>
                  <th className="py-3 px-4 font-semibold text-right">Difference</th>
                  <th className="py-3 px-4 font-semibold text-right">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9F8EF]">
                {entries.map((entry, idx) => (
                  <tr key={entry.attemptCode} className="hover:bg-[#FAFDFB]">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-[#17251D]/70">
                      #{idx + 1}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#17251D]">{entry.fullName}</p>
                      <p className="font-mono text-xs text-[#17251D]/55">
                        {entry.participantCode}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-right text-[#17251D]">
                      {formatStopwatch(entry.actualElapsedMs)}
                    </td>
                    <td className="py-3 px-4 font-mono text-right text-[#17251D]/80">
                      {formatSecondsDecimal(entry.differenceMs)}s
                    </td>
                    <td className="py-3 px-4 text-right text-xs font-semibold">
                      <span
                        className={
                          entry.status === 'EXACT'
                            ? 'text-[#02A652]'
                            : entry.status === 'EARLY'
                              ? 'text-[#B45309]'
                              : 'text-[#B91C1C]'
                        }
                      >
                        {entry.status === 'EXACT'
                          ? 'Exact 10.000'
                          : entry.status === 'EARLY'
                            ? 'Early'
                            : 'Late'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
