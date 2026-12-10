import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { formatStopwatch } from '../lib/timing.ts';
import { GoimomiLogo } from './GoimomiLogo.tsx';
import type { AttemptRecord, ParticipantSession } from '../types.ts';

interface GameScreenProps {
  participant: ParticipantSession;
  participantToken: string;
  onAttemptRecorded: (attempt: AttemptRecord) => void;
  onSessionExpired: () => void;
}

// ~16.7 FPS visual refresh (60ms, within 10-20 FPS) keeps two-digit hundredths
// smooth and comfortable to watch while performance.now() remains exact.
const DISPLAY_INTERVAL_MS = 60;

function playFeedbackTone(type: 'start' | 'stop', muted: boolean) {
  if (muted) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(type === 'start' ? 660 : 520, ctx.currentTime);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.085);
    osc.onended = () => {
      void ctx.close();
    };
  } catch {
    // Ignore audio context errors on restricted browsers
  }
}

export function GameScreen({
  participant,
  participantToken,
  onAttemptRecorded,
  onSessionExpired,
}: GameScreenProps) {
  const [gameState, setGameState] = useState<'READY' | 'RUNNING' | 'SAVING'>('READY');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);

  const runningRef = useRef(false);
  const savingRef = useRef(false);
  const startTimeRef = useRef<number>(0);
  const lastDisplayUpdateRef = useRef<number>(0);
  const rafIdRef = useRef<number | null>(null);
  const wasBackgroundedRef = useRef(false);

  const ssRef = useRef<HTMLSpanElement | null>(null);
  const msRef = useRef<HTMLSpanElement | null>(null);
  const lastSsTextRef = useRef<string>('00');
  const lastMsTextRef = useRef<string>('00');

  const renderMsToDom = useCallback((elapsedMs: number) => {
    const formatted = formatStopwatch(elapsedMs); // SS.MS (e.g. 09.58, 10.00, 10.05)
    const dotIndex = formatted.indexOf('.');
    const ssText = formatted.slice(0, dotIndex);
    const msText = formatted.slice(dotIndex + 1);

    if (ssRef.current && ssText !== lastSsTextRef.current) {
      ssRef.current.textContent = ssText;
      lastSsTextRef.current = ssText;
    }
    if (msRef.current && msText !== lastMsTextRef.current) {
      msRef.current.textContent = msText;
      lastMsTextRef.current = msText;
    }
  }, []);

  const tick = useCallback(() => {
    if (!runningRef.current) return;
    // Always derive elapsed time from monotonic performance.now()
    // NEVER auto-stop, freeze, or pause at 10.000 seconds
    const now = performance.now();
    if (now - lastDisplayUpdateRef.current >= DISPLAY_INTERVAL_MS) {
      lastDisplayUpdateRef.current = now;
      const elapsedMs = Math.max(0, Math.round(now - startTimeRef.current));
      renderMsToDom(elapsedMs);
    }
    rafIdRef.current = requestAnimationFrame(tick);
  }, [renderMsToDom]);

  const handleStart = useCallback(() => {
    if (runningRef.current || savingRef.current) return;
    setErrorMessage(null);
    wasBackgroundedRef.current = document.hidden;
    const now = performance.now();
    startTimeRef.current = now;
    lastDisplayUpdateRef.current = now;
    runningRef.current = true;
    setGameState('RUNNING');
    playFeedbackTone('start', isMuted);
    renderMsToDom(0);
    rafIdRef.current = requestAnimationFrame(tick);
  }, [isMuted, renderMsToDom, tick]);

  const handleStop = useCallback(async () => {
    if (!runningRef.current || savingRef.current) return;

    // Capture exact monotonic stop timestamp immediately on manual press (unthrottled)
    const stopTimestamp = performance.now();
    runningRef.current = false;
    savingRef.current = true;

    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }

    const actualElapsedMs = Math.max(0, Math.round(stopTimestamp - startTimeRef.current));
    // Display the exact measured stopping time so display and recorded result match identically
    renderMsToDom(actualElapsedMs);
    setGameState('SAVING');
    playFeedbackTone('stop', isMuted);

    try {
      const response = await fetch('/api/attempts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${participantToken}`,
        },
        body: JSON.stringify({
          elapsedMs: actualElapsedMs,
          wasBackgrounded: wasBackgroundedRef.current,
        }),
      });

      if (response.status === 401) {
        onSessionExpired();
        return;
      }

      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(data.error || 'Could not save your attempt. Please try again.');
        savingRef.current = false;
        setGameState('READY');
        return;
      }

      savingRef.current = false;
      onAttemptRecorded(data.attempt);
    } catch {
      setErrorMessage('Network error while recording your result. Please try again.');
      savingRef.current = false;
      setGameState('READY');
    }
  }, [isMuted, onAttemptRecorded, onSessionExpired, participantToken, renderMsToDom]);

  // Track tab switches honestly without interfering with monotonic clock
  useEffect(() => {
    const onVisibilityChange = () => {
      if (runningRef.current && document.hidden) {
        wasBackgroundedRef.current = true;
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  // Clean up animation frame on unmount
  useEffect(() => {
    return () => {
      runningRef.current = false;
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  // Desktop keyboard shortcut: Spacebar to Start / Stop (ignoring key repeat)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') {
          return;
        }
        e.preventDefault();
        if (runningRef.current) {
          void handleStop();
        } else if (!savingRef.current) {
          handleStart();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStart, handleStop]);

  return (
    <main className="min-h-[calc(100dvh-4rem)] flex flex-col justify-between max-w-4xl mx-auto px-4 sm:px-6 py-4 sm:py-8">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs sm:text-sm text-[#17251D]/75 truncate">
          <span className="font-semibold text-[#17251D] truncate">{participant.fullName}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-[#02A652] font-medium shrink-0">
            {participant.participantCode}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsMuted((m) => !m)}
          aria-label={isMuted ? 'Unmute timer sound' : 'Mute timer sound'}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D5EBDD] bg-white hover:bg-[#E9F8EF]/60 text-xs font-medium text-[#17251D]/75 transition-colors shrink-0"
        >
          {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{isMuted ? 'Muted' : 'Sound On'}</span>
        </button>
      </div>

      <section className="my-auto py-4 sm:py-6 flex flex-col items-center text-center">
        <GoimomiLogo className="h-10 sm:h-12 w-auto mb-3" />

        <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#02A652] mb-1.5">
          Target 10.00 Seconds
        </p>

        <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#17251D] text-balance mb-2.5">
          THE 10 SECOND CHALLENGE
        </h1>

        <p className="text-sm sm:text-base text-[#17251D]/75 max-w-lg mb-6 sm:mb-9">
          Press START to begin. Press STOP when you think the timer reaches exactly 10 seconds.
        </p>

        <div className="w-full max-w-xl rounded-3xl bg-white border border-[#CBE7D5] shadow-[0_12px_36px_rgba(2,166,82,0.07)] px-6 py-10 sm:px-12 sm:py-14 mb-6 sm:mb-9">
          <div
            className="font-mono font-bold tracking-normal text-[#17251D] text-[clamp(4rem,16vw,7.25rem)] leading-none select-none inline-flex items-baseline justify-center"
            aria-live="off"
          >
            <span ref={ssRef} className="inline-block min-w-[2ch] text-right text-[#17251D]">
              00
            </span>
            <span className="text-[#02A652] mx-1 sm:mx-1.5">.</span>
            <span ref={msRef} className="inline-block min-w-[2ch] text-left text-[#17251D]">
              00
            </span>
          </div>

          <div className="mt-5 flex items-center justify-center gap-6 sm:gap-8 text-xs font-medium text-[#17251D]/55">
            <span>Seconds</span>
            <span aria-hidden="true">·</span>
            <span>Milliseconds</span>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="w-full max-w-md mb-4 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm font-medium text-[#B91C1C]"
          >
            {errorMessage}
          </div>
        )}

        <div className="w-full max-w-md">
          {gameState === 'READY' && (
            <button
              type="button"
              onClick={handleStart}
              className="w-full min-h-[64px] sm:min-h-[72px] rounded-2xl bg-[#02A652] hover:bg-[#028D45] active:scale-[0.99] text-white font-display font-bold text-xl sm:text-2xl tracking-wide shadow-[0_10px_28px_rgba(2,166,82,0.28)] transition-transform duration-100 touch-manipulation select-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#02A652]/40"
            >
              START
            </button>
          )}

          {gameState === 'RUNNING' && (
            <button
              type="button"
              onClick={() => void handleStop()}
              className="w-full min-h-[64px] sm:min-h-[72px] rounded-2xl bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.99] text-white font-display font-bold text-xl sm:text-2xl tracking-wide shadow-[0_10px_28px_rgba(220,38,38,0.28)] transition-transform duration-100 touch-manipulation select-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#DC2626]/40"
            >
              STOP
            </button>
          )}

          {gameState === 'SAVING' && (
            <button
              type="button"
              disabled
              className="w-full min-h-[64px] sm:min-h-[72px] rounded-2xl bg-[#17251D]/80 text-white font-display font-bold text-lg sm:text-xl tracking-wide cursor-wait touch-manipulation select-none"
            >
              RECORDING TIME...
            </button>
          )}
        </div>
      </section>

      <footer className="text-center text-xs text-[#17251D]/55 pb-1">
        The timer continues past 10.00 until you manually press STOP.
      </footer>
    </main>
  );
}
