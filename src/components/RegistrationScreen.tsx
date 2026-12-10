import { useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Check,
  ExternalLink,
  Instagram,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { INSTAGRAM_QR_IMAGE_PATH } from '../lib/cities.ts';
import { isValidIndianMobile, normalizeIndianMobile } from '../lib/timing.ts';
import { CampaignStepsSection } from './CampaignStepsSection.tsx';
import { CitySelect } from './CitySelect.tsx';
import { ExploreToursSection } from './ExploreToursSection.tsx';
import { HeroSection } from './HeroSection.tsx';
import { KashmirPackageSection } from './KashmirPackageSection.tsx';
import type { ParticipantSession } from '../types.ts';

interface RegistrationScreenProps {
  existingSession: ParticipantSession | null;
  preventDuplicate: boolean;
  instagramProfileUrl: string;
  onRegistered: (session: ParticipantSession, token: string) => void;
  onContinueExisting: () => void;
  onClearSession: () => void;
}

export function RegistrationScreen({
  existingSession,
  preventDuplicate,
  instagramProfileUrl,
  onRegistered,
  onContinueExisting,
  onClearSession,
}: RegistrationScreenProps) {
  const [mode, setMode] = useState<'register' | 'resume'>('register');
  const [fullName, setFullName] = useState('');
  const [mobileInput, setMobileInput] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [customCity, setCustomCity] = useState('');
  const [instagramConfirmed, setInstagramConfirmed] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [participantCode, setParticipantCode] = useState('');
  const [showPrivacyDetails, setShowPrivacyDetails] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [qrError, setQrError] = useState(false);

  const registrationSectionRef = useRef<HTMLElement | null>(null);
  const instagramQrSectionRef = useRef<HTMLElement | null>(null);
  const fullNameInputRef = useRef<HTMLInputElement | null>(null);

  const handleScrollToRegistration = () => {
    setMode('register');
    registrationSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => {
      fullNameInputRef.current?.focus({ preventScroll: true });
    }, 450);
  };

  const handleScrollToQr = () => {
    instagramQrSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setErrorMessage('Please enter your full name (at least 2 characters).');
      return;
    }

    const normalizedMobile = normalizeIndianMobile(mobileInput);
    if (!isValidIndianMobile(normalizedMobile)) {
      setErrorMessage(
        'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.',
      );
      return;
    }

    if (!selectedCity) {
      setErrorMessage('Please select your city from the Tamil Nadu city list.');
      return;
    }

    const resolvedCity = selectedCity === 'Other' ? customCity.trim() : selectedCity;

    if (selectedCity === 'Other' && (resolvedCity.length < 2 || resolvedCity.length > 60)) {
      setErrorMessage('Please enter your city name (2 to 60 characters).');
      return;
    }

    if (!instagramConfirmed) {
      setErrorMessage(
        'Please follow Goimomi Holidays on Instagram and confirm the checkbox before registering.',
      );
      return;
    }

    if (!consentAccepted) {
      setErrorMessage('Please confirm consent to store your registration details before playing.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/participants/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: trimmedName,
          mobileNumber: normalizedMobile,
          city: resolvedCity,
          instagramFollowConfirmed: true,
          consentAccepted: true,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        setErrorMessage(data.error || 'Could not complete registration. Please try again.');
        return;
      }

      onRegistered(data.participant, data.participantToken);
    } catch {
      setErrorMessage('Network error while registering. Please check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResumeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const normalizedMobile = normalizeIndianMobile(mobileInput);
    if (!isValidIndianMobile(normalizedMobile)) {
      setErrorMessage('Enter the 10-digit Indian mobile number used at registration.');
      return;
    }

    const cleanedCode = participantCode.trim().toUpperCase();
    if (!/^GH-[A-Z0-9]{6}$/.test(cleanedCode)) {
      setErrorMessage('Enter your Participant ID in the format GH-XXXXXX.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/participants/resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobileNumber: normalizedMobile,
          participantCode: cleanedCode,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        setErrorMessage(data.error || 'Participant ID and mobile number did not match.');
        return;
      }

      onRegistered(data.participant, data.participantToken);
    } catch {
      setErrorMessage('Network error while verifying details. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="bg-white">
      {/* 1, 2, 3: FREE! + KASHMIR PACKAGE FOR FREE! + ₹6,500 WORTH KASHMIR PACKAGE */}
      <HeroSection
        hasSession={Boolean(existingSession)}
        onStartChallengeClick={handleScrollToRegistration}
        onContinueExisting={onContinueExisting}
      />

      {/* 4: KASHMIR 5-DAY PACKAGE DETAILS */}
      <KashmirPackageSection />

      {/* 5: EXPLORE OTHER TOUR PACKAGES – 6 COMPACT DESTINATIONS */}
      <ExploreToursSection />

      {/* 6: REGISTRATION FORM */}
      <section
        id="registration-section"
        ref={registrationSectionRef}
        aria-label="Participant Registration"
        className="scroll-mt-16 bg-white py-10 sm:py-14 px-5 sm:px-8 lg:px-10 border-b border-[#D5EBDD]"
      >
        <div className="max-w-3xl mx-auto">
          <div className="rounded-2xl bg-white border border-[#02A652]/35 shadow-[0_16px_44px_rgba(16,61,41,0.07)] p-6 sm:p-9">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 mb-6 border-b border-[#E9F8EF]">
              <div>
                <p className="text-xs font-semibold text-[#02A652] mb-1">
                  Goimomi Holidays ·{' '}
                  {preventDuplicate ? 'One entry per mobile number' : 'Open challenge entry'}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#17251D]">
                  REGISTER NOW &amp; PLAY THE CHALLENGE!
                </h2>
                <p className="text-sm text-[#17251D]/75 mt-1">
                  Enter your details to participate in the 10 Seconds Challenge.
                </p>
              </div>

              <div
                className="inline-flex p-1 bg-[#E9F8EF] rounded-xl self-start sm:self-auto shrink-0"
                role="tablist"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  onClick={() => {
                    setMode('register');
                    setErrorMessage(null);
                  }}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === 'register'
                      ? 'bg-white text-[#17251D] shadow-sm'
                      : 'text-[#17251D]/70 hover:text-[#17251D]'
                  }`}
                >
                  New Entry
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'resume'}
                  onClick={() => {
                    setMode('resume');
                    setErrorMessage(null);
                  }}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === 'resume'
                      ? 'bg-white text-[#17251D] shadow-sm'
                      : 'text-[#17251D]/70 hover:text-[#17251D]'
                  }`}
                >
                  Resume ID
                </button>
              </div>
            </div>

            {existingSession && (
              <div className="mb-6 p-4 rounded-xl bg-[#E9F8EF] border border-[#02A652]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#02A652]">
                    <UserCheck className="w-4 h-4" />
                    <span>Active Session</span>
                  </div>
                  <p className="font-display font-bold text-base text-[#17251D] mt-0.5">
                    {existingSession.fullName}{' '}
                    <span className="font-mono text-xs text-[#02A652]">
                      ({existingSession.participantCode})
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={onContinueExisting}
                    className="h-11 px-4 rounded-xl bg-[#02A652] hover:bg-[#028D45] text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Continue to Game
                  </button>
                  <button
                    type="button"
                    onClick={onClearSession}
                    className="h-11 px-3.5 rounded-xl bg-white border border-[#D5EBDD] hover:bg-[#FAFDFB] text-[#17251D] text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Switch Player
                  </button>
                </div>
              </div>
            )}

            {mode === 'register' ? (
              <form onSubmit={handleRegisterSubmit} noValidate className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* 1. Full Name */}
                  <div>
                    <label
                      htmlFor="participant-full-name"
                      className="block text-sm font-semibold text-[#17251D] mb-1.5"
                    >
                      Full Name <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      ref={fullNameInputRef}
                      id="participant-full-name"
                      name="fullName"
                      type="text"
                      required
                      maxLength={80}
                      autoComplete="name"
                      placeholder="e.g. Aarav Sharma"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full h-12 px-4 rounded-xl border border-[#CFE7D8] bg-[#FAFDFB] text-[#17251D] placeholder:text-[#17251D]/40 text-base focus:outline-none focus:ring-2 focus:ring-[#02A652]/25 focus:border-[#02A652] focus:bg-white transition-colors"
                    />
                  </div>

                  {/* 2. Mobile Number */}
                  <div>
                    <label
                      htmlFor="participant-mobile"
                      className="block text-sm font-semibold text-[#17251D] mb-1.5"
                    >
                      Mobile Number <span className="text-[#DC2626]">*</span>
                    </label>
                    <div className="flex">
                      <span className="inline-flex items-center px-3.5 h-12 rounded-l-xl border border-r-0 border-[#CFE7D8] bg-[#E9F8EF] text-sm font-mono font-semibold text-[#17251D] select-none">
                        +91
                      </span>
                      <input
                        id="participant-mobile"
                        name="mobileNumber"
                        type="tel"
                        inputMode="numeric"
                        required
                        maxLength={14}
                        autoComplete="tel-national"
                        placeholder="9876543210"
                        value={mobileInput}
                        onChange={(e) => setMobileInput(e.target.value)}
                        className="w-full h-12 px-4 rounded-r-xl border border-[#CFE7D8] bg-[#FAFDFB] text-[#17251D] placeholder:text-[#17251D]/40 text-base font-mono focus:outline-none focus:ring-2 focus:ring-[#02A652]/25 focus:border-[#02A652] focus:bg-white transition-colors"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Select Your City */}
                <CitySelect
                  selectedCity={selectedCity}
                  customCity={customCity}
                  onSelectCity={setSelectedCity}
                  onCustomCityChange={setCustomCity}
                />

                {/* 4. Instagram Follow Confirmation & 5. Privacy Consent */}
                <div className="pt-4 border-t border-[#E9F8EF] space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label className="min-h-[44px] flex items-center gap-3 cursor-pointer select-none">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={instagramConfirmed}
                        onClick={() => setInstagramConfirmed((prev) => !prev)}
                        className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#02A652] ${
                          instagramConfirmed
                            ? 'bg-[#02A652] border-[#02A652] text-white'
                            : 'bg-white border-[#B9DEC8] hover:border-[#02A652]'
                        }`}
                      >
                        {instagramConfirmed && <Check className="w-4 h-4 stroke-[2.5]" />}
                      </button>
                      <span className="text-sm sm:text-base font-semibold text-[#17251D]">
                        I have followed Goimomi Holidays on Instagram.{' '}
                        <span className="text-[#DC2626]">*</span>
                      </span>
                    </label>

                    <button
                      type="button"
                      onClick={handleScrollToQr}
                      className="text-xs font-semibold text-[#02A652] hover:underline self-start sm:self-auto whitespace-nowrap cursor-pointer"
                    >
                      Scan QR Code Below ↓
                    </button>
                  </div>

                  <div>
                    <label className="min-h-[44px] flex items-start gap-3 cursor-pointer select-none py-1">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={consentAccepted}
                        onClick={() => setConsentAccepted((prev) => !prev)}
                        className={`mt-0.5 w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#02A652] ${
                          consentAccepted
                            ? 'bg-[#02A652] border-[#02A652] text-white'
                            : 'bg-white border-[#B9DEC8] hover:border-[#02A652]'
                        }`}
                      >
                        {consentAccepted && <Check className="w-4 h-4 stroke-[2.5]" />}
                      </button>
                      <span className="text-xs sm:text-sm leading-relaxed text-[#17251D]/80">
                        I accept the privacy &amp; data consent for Goimomi Holidays to store my
                        registration, Instagram follow confirmation, and stopwatch attempt records.{' '}
                        <button
                          type="button"
                          onClick={() => setShowPrivacyDetails((prev) => !prev)}
                          className="text-[#02A652] font-semibold underline underline-offset-2 hover:text-[#17251D] cursor-pointer"
                        >
                          {showPrivacyDetails ? 'Hide details' : 'Privacy Notice'}
                        </button>
                      </span>
                    </label>

                    {showPrivacyDetails && (
                      <div className="mt-2 p-3.5 rounded-xl bg-[#E9F8EF]/70 border border-[#D5EBDD] text-xs text-[#17251D]/80 leading-relaxed flex items-start gap-2.5">
                        <ShieldCheck className="w-4 h-4 text-[#02A652] shrink-0 mt-0.5" />
                        <span>
                          Your mobile number is stored securely and never shown on the public
                          leaderboard. Instagram follow confirmation records your self-confirmation
                          and timestamp for event verification.
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm font-medium text-[#B91C1C]"
                  >
                    {errorMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-14 rounded-xl bg-[#02A652] hover:bg-[#028D45] disabled:opacity-60 text-white font-display font-extrabold text-base md:text-lg tracking-wide flex items-center justify-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{isSubmitting ? 'Registering...' : 'REGISTER & PLAY'}</span>
                  {!isSubmitting && <ArrowRight className="w-5 h-5" />}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResumeSubmit} noValidate className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="resume-mobile"
                      className="block text-sm font-semibold text-[#17251D] mb-1.5"
                    >
                      Registered Mobile Number <span className="text-[#DC2626]">*</span>
                    </label>
                    <div className="flex">
                      <span className="inline-flex items-center px-3.5 h-12 rounded-l-xl border border-r-0 border-[#CFE7D8] bg-[#E9F8EF] text-sm font-mono font-semibold text-[#17251D] select-none">
                        +91
                      </span>
                      <input
                        id="resume-mobile"
                        type="tel"
                        inputMode="numeric"
                        required
                        maxLength={14}
                        placeholder="9876543210"
                        value={mobileInput}
                        onChange={(e) => setMobileInput(e.target.value)}
                        className="w-full h-12 px-4 rounded-r-xl border border-[#CFE7D8] bg-[#FAFDFB] text-[#17251D] placeholder:text-[#17251D]/40 text-base font-mono focus:outline-none focus:ring-2 focus:ring-[#02A652]/25 focus:border-[#02A652] focus:bg-white transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="resume-code"
                      className="block text-sm font-semibold text-[#17251D] mb-1.5"
                    >
                      Unique Participant ID <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="resume-code"
                      type="text"
                      required
                      placeholder="GH-XXXXXX"
                      value={participantCode}
                      onChange={(e) => setParticipantCode(e.target.value.toUpperCase())}
                      className="w-full h-12 px-4 rounded-xl border border-[#CFE7D8] bg-[#FAFDFB] text-[#17251D] placeholder:text-[#17251D]/40 text-base font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#02A652]/25 focus:border-[#02A652] focus:bg-white transition-colors"
                    />
                  </div>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm font-medium text-[#B91C1C]"
                  >
                    {errorMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-14 rounded-xl bg-[#02A652] hover:bg-[#028D45] disabled:opacity-60 text-white font-display font-extrabold text-base md:text-lg tracking-wide flex items-center justify-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{isSubmitting ? 'Verifying...' : 'CONTINUE & PLAY'}</span>
                  {!isSubmitting && <ArrowRight className="w-5 h-5" />}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* 7: INSTAGRAM FOLLOW QR CODE (directly below Registration Form, before Participation Steps) */}
      <section
        id="instagram-qr-section"
        ref={instagramQrSectionRef}
        aria-label="Follow Goimomi on Instagram"
        className="scroll-mt-16 bg-[#E9F8EF]/65 py-10 sm:py-12 px-5 sm:px-8 lg:px-10"
      >
        <div className="max-w-3xl mx-auto rounded-2xl bg-white border border-[#D5EBDD] p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6 sm:gap-8">
          <div className="bg-white rounded-2xl border border-[#D5EBDD] p-3.5 shrink-0">
            {!qrError ? (
              <img
                src={INSTAGRAM_QR_IMAGE_PATH}
                alt="Official Goimomi Holidays Instagram QR Code"
                referrerPolicy="no-referrer"
                onError={() => setQrError(true)}
                className="w-44 h-44 sm:w-48 sm:h-48 object-contain rounded-xl bg-white"
              />
            ) : (
              <div className="w-44 h-44 rounded-xl bg-[#E9F8EF] flex flex-col items-center justify-center p-4 text-center">
                <Instagram className="w-8 h-8 text-[#02A652] mb-2" />
                <p className="text-xs font-semibold text-[#17251D]">@goimomiholidays</p>
              </div>
            )}
          </div>

          <div className="flex-1 text-center sm:text-left space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-[#02A652]">
              <Instagram className="w-4 h-4 shrink-0" />
              <span>Mandatory Step</span>
            </div>

            <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#17251D]">
              FOLLOW GOIMOMI ON INSTAGRAM
            </h2>

            <p className="text-sm sm:text-base text-[#17251D]/80 leading-relaxed">
              &ldquo;Scan the QR code, follow our Instagram page and confirm below.&rdquo;
            </p>

            <div className="pt-1 flex flex-col sm:flex-row items-center gap-3">
              <a
                href={instagramProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#02A652] hover:bg-[#028D45] text-white text-xs sm:text-sm font-display font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Instagram className="w-4 h-4 shrink-0" />
                <span>FOLLOW GOIMOMI ON INSTAGRAM</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-85" />
              </a>

              <button
                type="button"
                onClick={() => {
                  setInstagramConfirmed(true);
                  handleScrollToRegistration();
                }}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl border border-[#02A652] bg-[#E9F8EF] hover:bg-[#D5F2E1] text-[#17251D] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Check className="w-4 h-4 text-[#02A652]" />
                <span>I&apos;ve Followed · Back to Form</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 8: SIMPLE FOUR-STEP PARTICIPATION INSTRUCTIONS */}
      <CampaignStepsSection />
    </main>
  );
}
