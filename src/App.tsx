import { useCallback, useEffect, useState } from 'react';
import { BrandHeader, type ActiveView } from './components/BrandHeader.tsx';
import { BottomFloatingBar } from './components/BottomFloatingBar.tsx';
import { RegistrationScreen } from './components/RegistrationScreen.tsx';
import { GameScreen } from './components/GameScreen.tsx';
import { ResultScreen } from './components/ResultScreen.tsx';
import { LeaderboardView } from './components/LeaderboardView.tsx';
import { RulesView } from './components/RulesView.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { DEFAULT_INSTAGRAM_PROFILE_URL } from './lib/cities.ts';
import type { AttemptRecord, ParticipantSession } from './types.ts';

function getInitialViewFromPath(): ActiveView {
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
    return 'admin';
  }
  return 'welcome';
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>(getInitialViewFromPath);
  const [preventDuplicate, setPreventDuplicate] = useState(true);
  const [instagramProfileUrl, setInstagramProfileUrl] = useState(DEFAULT_INSTAGRAM_PROFILE_URL);

  const [participant, setParticipant] = useState<ParticipantSession | null>(null);
  const [participantToken, setParticipantToken] = useState<string | null>(null);
  const [latestAttempt, setLatestAttempt] = useState<AttemptRecord | null>(null);
  const [sessionAttempts, setSessionAttempts] = useState<AttemptRecord[]>([]);

  useEffect(() => {
    fetch('/api/config')
      .then((res) => res.json())
      .then((data) => {
        if (typeof data?.preventDuplicateRegistration === 'boolean') {
          setPreventDuplicate(data.preventDuplicateRegistration);
        }
        if (typeof data?.instagramProfileUrl === 'string' && data.instagramProfileUrl.trim()) {
          setInstagramProfileUrl(data.instagramProfileUrl);
        }
      })
      .catch(() => {
        // Use defaults
      });
  }, []);

  // Sync browser back/forward navigation cleanly for /admin vs /
  useEffect(() => {
    const onPopState = () => {
      if (window.location.pathname.startsWith('/admin')) {
        setActiveView('admin');
      } else {
        setActiveView((prev) => (prev === 'admin' ? 'welcome' : prev));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = useCallback(
    (view: ActiveView) => {
      // Strictly prevent accessing game/result without active registration
      if ((view === 'game' || view === 'result') && (!participant || !participantToken)) {
        setActiveView('welcome');
        return;
      }

      if (view === 'admin') {
        if (window.location.pathname !== '/admin') {
          window.history.pushState({}, '', '/admin');
        }
      } else if (window.location.pathname.startsWith('/admin')) {
        window.history.pushState({}, '', '/');
      }
      setActiveView(view);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [participant, participantToken],
  );

  const handleRegistered = useCallback((session: ParticipantSession, token: string) => {
    setParticipant(session);
    setParticipantToken(token);
    setLatestAttempt(null);

    // Fetch any prior attempts if resuming an existing Participant ID
    fetch('/api/attempts/mine', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : { attempts: [] }))
      .then((data) => {
        setSessionAttempts(Array.isArray(data.attempts) ? data.attempts : []);
      })
      .catch(() => setSessionAttempts([]));

    setActiveView('game');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleAttemptRecorded = useCallback((attempt: AttemptRecord) => {
    setLatestAttempt(attempt);
    setSessionAttempts((prev) => [attempt, ...prev]);
    setActiveView('result');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleClearSession = useCallback(() => {
    setParticipant(null);
    setParticipantToken(null);
    setLatestAttempt(null);
    setSessionAttempts([]);
    navigateTo('welcome');
  }, [navigateTo]);

  const handlePrimaryHeaderAction = useCallback(() => {
    if (activeView === 'admin') {
      navigateTo(participant ? 'game' : 'welcome');
      return;
    }
    if (activeView === 'game') {
      handleClearSession();
      return;
    }
    if (participant && participantToken) {
      navigateTo('game');
    } else if (activeView === 'welcome') {
      document
        .getElementById('registration-section')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      navigateTo('welcome');
    }
  }, [activeView, handleClearSession, navigateTo, participant, participantToken]);

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#17251D]">
      <BrandHeader
        activeView={activeView}
        hasSession={Boolean(participant && participantToken)}
        onNavigate={navigateTo}
        onPrimaryAction={handlePrimaryHeaderAction}
      />

      <div className="flex-1">
        {activeView === 'welcome' && (
          <RegistrationScreen
            existingSession={participant}
            preventDuplicate={preventDuplicate}
            instagramProfileUrl={instagramProfileUrl}
            onRegistered={handleRegistered}
            onContinueExisting={() => navigateTo('game')}
            onClearSession={handleClearSession}
          />
        )}

        {activeView === 'game' && participant && participantToken && (
          <GameScreen
            participant={participant}
            participantToken={participantToken}
            onAttemptRecorded={handleAttemptRecorded}
            onSessionExpired={handleClearSession}
          />
        )}

        {activeView === 'result' && participant && latestAttempt && (
          <ResultScreen
            participant={participant}
            latestAttempt={latestAttempt}
            sessionAttempts={sessionAttempts}
            onPlayAgain={() => navigateTo('game')}
            onBackHome={() => navigateTo('welcome')}
          />
        )}

        {activeView === 'leaderboard' && (
          <LeaderboardView
            onPlayNow={() => navigateTo(participant && participantToken ? 'game' : 'welcome')}
          />
        )}

        {activeView === 'rules' && (
          <RulesView
            onPlayNow={() => navigateTo(participant && participantToken ? 'game' : 'welcome')}
          />
        )}

        {activeView === 'admin' && <AdminDashboard />}
      </div>

      {activeView !== 'game' && (
        <footer
          className={`border-t border-[#E9F8EF] bg-[#FAFDFB] py-5 px-4 sm:px-6 mt-auto ${
            activeView !== 'admin' ? 'pb-20' : ''
          }`}
        >
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#17251D]/60">
            <p>© {new Date().getFullYear()} Goimomi Holidays. All rights reserved.</p>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => navigateTo('rules')}
                className="hover:text-[#02A652] transition-colors cursor-pointer"
              >
                Challenge Rules
              </button>
              <button
                type="button"
                onClick={() => navigateTo('leaderboard')}
                className="hover:text-[#02A652] transition-colors cursor-pointer"
              >
                Leaderboard
              </button>
              <button
                type="button"
                onClick={() => navigateTo('admin')}
                className="hover:text-[#02A652] transition-colors cursor-pointer"
              >
                Admin Portal
              </button>
            </div>
          </div>
        </footer>
      )}

      {activeView !== 'game' && activeView !== 'admin' && (
        <BottomFloatingBar
          activeView={activeView}
          hasSession={Boolean(participant && participantToken)}
          onNavigate={navigateTo}
          onPrimaryAction={handlePrimaryHeaderAction}
        />
      )}
    </div>
  );
}
