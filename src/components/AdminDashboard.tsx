import { Fragment, useCallback, useEffect, useState, type FormEvent } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Filter,
  Globe2,
  Instagram,
  Lock,
  LogOut,
  MapPin,
  Plane,
  RefreshCw,
  Save,
  Search,
  Share2,
  ShieldCheck,
  Timer,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from '../lib/firebase.ts';
import { formatSecondsDecimal, formatStopwatch } from '../lib/timing.ts';
import type { AdminDashboardPayload, AdminParticipant, TourPackage } from '../types.ts';

const EXCEL_REPORT_FILENAME = 'GOIMOMI_10_SECOND_CHALLENGE_REPORT.xlsx';
const EXCEL_MIME_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function buildWhatsappReportMessage(generatedAt: string): string {
  return [
    'GOIMOMI HOLIDAYS',
    '10 SECONDS CHALLENGE – ADMIN REPORT',
    '',
    'Please find the latest participant registration and game performance report attached.',
    '',
    'The report includes:',
    '- Participant Details',
    '- City-wise Registrations',
    '- Game Attempts',
    '- Early / Late Results',
    '- Perfect Attempts',
    '',
    `Report Generated: ${generatedAt}`,
  ].join('\n');
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface TourPackageDraft {
  name: string;
  startingPrice: string;
  imageUrl: string;
  summary: string;
  packageUrl: string;
}

function buildPackageDrafts(packages: TourPackage[]): Record<number, TourPackageDraft> {
  const drafts: Record<number, TourPackageDraft> = {};
  for (const pkg of packages) {
    drafts[pkg.id] = {
      name: pkg.name,
      startingPrice: String(pkg.startingPrice),
      imageUrl: pkg.imageUrl,
      summary: pkg.summary,
      packageUrl: pkg.packageUrl,
    };
  }
  return drafts;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function AdminDashboard() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [canClaim, setCanClaim] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(false);

  const [payload, setPayload] = useState<AdminDashboardPayload | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('ALL');
  const [igFilter, setIgFilter] = useState<'ALL' | 'CONFIRMED' | 'NOT_CONFIRMED'>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [attemptStatusFilter, setAttemptStatusFilter] = useState<
    'ALL' | 'EXACT' | 'EARLY_LATE' | 'EARLY' | 'LATE'
  >('ALL');
  const [exportScope, setExportScope] = useState<'ALL' | 'FILTERED'>('ALL');
  const [expandedParticipantId, setExpandedParticipantId] = useState<number | null>(null);

  const [exportingExcel, setExportingExcel] = useState(false);
  const [sharingWhatsapp, setSharingWhatsapp] = useState(false);
  const [whatsappFallbackPrompt, setWhatsappFallbackPrompt] = useState<{
    message: string;
    generatedAt: string;
  } | null>(null);

  const [instagramUrlInput, setInstagramUrlInput] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [packageDrafts, setPackageDrafts] = useState<Record<number, TourPackageDraft>>({});
  const [savingPackageId, setSavingPackageId] = useState<number | null>(null);
  const [adminActionMessage, setAdminActionMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadDashboard = useCallback(
    async (
      query = searchQuery,
      city = cityFilter,
      ig: 'ALL' | 'CONFIRMED' | 'NOT_CONFIRMED' = igFilter,
    ) => {
      setLoadingData(true);
      setErrorMessage(null);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set('q', query.trim());
        if (city && city !== 'ALL') params.set('city', city);
        if (ig && ig !== 'ALL') params.set('ig', ig);
        const qs = params.toString() ? `?${params.toString()}` : '';

        const response = await authFetch(`/api/admin/dashboard${qs}`);
        const data = await response.json();
        if (!response.ok) {
          setErrorMessage(data.error || 'Failed to load dashboard data.');
          return;
        }
        const nextPayload = data as AdminDashboardPayload;
        setPayload(nextPayload);
        setInstagramUrlInput(nextPayload.settings.instagramProfileUrl);
        setPackageDrafts(buildPackageDrafts(nextPayload.tourPackages ?? []));
      } catch {
        setErrorMessage('Network error while loading admin dashboard.');
      } finally {
        setLoadingData(false);
      }
    },
    [cityFilter, igFilter, searchQuery],
  );

  const checkAdminAccess = useCallback(async () => {
    setCheckingAccess(true);
    setErrorMessage(null);
    try {
      const response = await authFetch('/api/admin/status');
      const data = await response.json();
      if (!response.ok) {
        setIsAdmin(false);
        setCanClaim(false);
        setErrorMessage(data.error || 'Unable to verify administrator status.');
        return;
      }
      setIsAdmin(data.isAdmin === true);
      setCanClaim(data.canClaim === true);
      if (data.isAdmin === true) {
        await loadDashboard('', 'ALL', 'ALL');
      }
    } catch {
      setErrorMessage('Network error while verifying administrator permissions.');
    } finally {
      setCheckingAccess(false);
    }
  }, [loadDashboard]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        void checkAdminAccess();
      } else {
        setIsAdmin(false);
        setCanClaim(false);
        setPayload(null);
      }
    });
    return () => unsubscribe();
  }, [checkAdminAccess]);

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.';
      setErrorMessage(message);
    }
  };

  const handleClaimAdmin = async () => {
    setErrorMessage(null);
    setCheckingAccess(true);
    try {
      const response = await authFetch('/api/admin/claim', { method: 'POST' });
      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(data.error || 'Could not claim admin access.');
        return;
      }
      setIsAdmin(true);
      setCanClaim(false);
      await loadDashboard(searchQuery, cityFilter, igFilter);
    } catch {
      setErrorMessage('Network error while claiming admin access.');
    } finally {
      setCheckingAccess(false);
    }
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    void loadDashboard(searchQuery, cityFilter, igFilter);
  };

  const handleCityFilterChange = (nextCity: string) => {
    setCityFilter(nextCity);
    void loadDashboard(searchQuery, nextCity, igFilter);
  };

  const handleIgFilterChange = (nextIg: 'ALL' | 'CONFIRMED' | 'NOT_CONFIRMED') => {
    setIgFilter(nextIg);
    void loadDashboard(searchQuery, cityFilter, nextIg);
  };

  const handleToggleDuplicateRule = async () => {
    if (!payload) return;
    setAdminActionMessage(null);
    setErrorMessage(null);
    const nextValue = !payload.settings.preventDuplicateRegistration;
    try {
      const response = await authFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ preventDuplicateRegistration: nextValue }),
      });
      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(data.error || 'Could not update setting.');
        return;
      }
      setPayload((prev) =>
        prev
          ? {
              ...prev,
              settings: {
                ...prev.settings,
                preventDuplicateRegistration: data.settings.preventDuplicateRegistration,
              },
            }
          : prev,
      );
      setAdminActionMessage(
        nextValue
          ? 'Duplicate mobile registration prevention enabled.'
          : 'Duplicate mobile registration prevention disabled.',
      );
    } catch {
      setErrorMessage('Network error while updating settings.');
    }
  };

  const handleSaveInstagramUrl = async (e: FormEvent) => {
    e.preventDefault();
    setAdminActionMessage(null);
    setErrorMessage(null);

    try {
      const response = await authFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ instagramProfileUrl: instagramUrlInput.trim() }),
      });
      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(data.error || 'Could not update Instagram profile URL.');
        return;
      }
      setPayload((prev) =>
        prev
          ? {
              ...prev,
              settings: {
                ...prev.settings,
                instagramProfileUrl: data.settings.instagramProfileUrl,
              },
            }
          : prev,
      );
      setInstagramUrlInput(data.settings.instagramProfileUrl);
      setAdminActionMessage('Official Instagram profile URL updated.');
    } catch {
      setErrorMessage('Network error while saving Instagram URL.');
    }
  };

  const handleAddAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setAdminActionMessage(null);
    setErrorMessage(null);
    const trimmed = newAdminEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setErrorMessage('Enter a valid email address for the administrator.');
      return;
    }

    try {
      const response = await authFetch('/api/admin/admins', {
        method: 'POST',
        body: JSON.stringify({ email: trimmed }),
      });
      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(data.error || 'Could not add administrator.');
        return;
      }
      setNewAdminEmail('');
      setPayload((prev) => (prev ? { ...prev, admins: data.admins } : prev));
      setAdminActionMessage(`Authorized ${trimmed} as an administrator.`);
    } catch {
      setErrorMessage('Network error while adding administrator.');
    }
  };

  const handlePackageDraftChange = (
    pkgId: number,
    field: keyof TourPackageDraft,
    value: string,
  ) => {
    setPackageDrafts((prev) => {
      const current = prev[pkgId] ?? {
        name: '',
        startingPrice: '',
        imageUrl: '',
        summary: '',
        packageUrl: '',
      };
      return {
        ...prev,
        [pkgId]: {
          ...current,
          [field]: value,
        },
      };
    });
  };

  const handleSavePackage = async (pkgId: number) => {
    const draft = packageDrafts[pkgId];
    if (!draft) return;

    setAdminActionMessage(null);
    setErrorMessage(null);
    setSavingPackageId(pkgId);

    const parsedPrice = Number(draft.startingPrice.replace(/[^0-9]/g, ''));

    try {
      const response = await authFetch(`/api/admin/tours/${pkgId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: draft.name.trim(),
          startingPrice: parsedPrice,
          imageUrl: draft.imageUrl.trim(),
          summary: draft.summary.trim(),
          packageUrl: draft.packageUrl.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(data.error || 'Could not update destination package.');
        return;
      }
      const updatedPkg = data.package as TourPackage;
      setPayload((prev) =>
        prev
          ? {
              ...prev,
              tourPackages: prev.tourPackages.map((item) =>
                item.id === updatedPkg.id ? updatedPkg : item,
              ),
            }
          : prev,
      );
      setPackageDrafts((prev) => ({
        ...prev,
        [updatedPkg.id]: {
          name: updatedPkg.name,
          startingPrice: String(updatedPkg.startingPrice),
          imageUrl: updatedPkg.imageUrl,
          summary: updatedPkg.summary,
          packageUrl: updatedPkg.packageUrl,
        },
      }));
      setAdminActionMessage(`Updated "${updatedPkg.name}" package details.`);
    } catch {
      setErrorMessage('Network error while saving destination package.');
    } finally {
      setSavingPackageId(null);
    }
  };

  const handleExportCsv = async (type: 'participants' | 'attempts') => {
    setErrorMessage(null);
    try {
      const params = new URLSearchParams({ type });
      if (type === 'participants') {
        if (searchQuery.trim()) params.set('q', searchQuery.trim());
        if (cityFilter !== 'ALL') params.set('city', cityFilter);
        if (igFilter !== 'ALL') params.set('ig', igFilter);
      }

      const response = await authFetch(`/api/admin/export?${params.toString()}`);
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setErrorMessage(data.error || 'Export failed.');
        return;
      }
      const blob = await response.blob();
      triggerBlobDownload(
        blob,
        type === 'attempts'
          ? 'goimomi-10s-challenge-attempts.csv'
          : 'goimomi-10s-challenge-participants.csv',
      );
    } catch {
      setErrorMessage('Failed to download CSV export.');
    }
  };

  const fetchExcelReportBlob = async (): Promise<Blob> => {
    const params = new URLSearchParams({ scope: exportScope });
    if (exportScope === 'FILTERED') {
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (cityFilter !== 'ALL') params.set('city', cityFilter);
      if (igFilter !== 'ALL') params.set('ig', igFilter);
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      if (attemptStatusFilter !== 'ALL') params.set('attemptStatus', attemptStatusFilter);
    }

    const response = await authFetch(`/api/admin/export-excel?${params.toString()}`);
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || 'Could not generate Excel report.');
    }
    return await response.blob();
  };

  const handleDownloadExcel = async () => {
    setErrorMessage(null);
    setAdminActionMessage(null);
    setExportingExcel(true);
    try {
      const blob = await fetchExcelReportBlob();
      triggerBlobDownload(blob, EXCEL_REPORT_FILENAME);
      setAdminActionMessage(
        exportScope === 'ALL'
          ? `Downloaded ${EXCEL_REPORT_FILENAME} with all challenge records.`
          : `Downloaded ${EXCEL_REPORT_FILENAME} using your selected filters.`,
      );
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to download Excel report.',
      );
    } finally {
      setExportingExcel(false);
    }
  };

  const handleShareWhatsapp = async () => {
    setErrorMessage(null);
    setAdminActionMessage(null);
    setWhatsappFallbackPrompt(null);
    setSharingWhatsapp(true);

    try {
      const blob = await fetchExcelReportBlob();
      const generatedAt = new Date().toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
      const message = buildWhatsappReportMessage(generatedAt);
      const reportFile = new File([blob], EXCEL_REPORT_FILENAME, { type: EXCEL_MIME_TYPE });

      const navWithShare = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };

      if (
        typeof navWithShare.share === 'function' &&
        typeof navWithShare.canShare === 'function' &&
        navWithShare.canShare({ files: [reportFile] })
      ) {
        try {
          await navWithShare.share({
            title: 'Goimomi Holidays – 10 Seconds Challenge Report',
            text: message,
            files: [reportFile],
          });
          setAdminActionMessage(
            'Share sheet opened with GOIMOMI_10_SECOND_CHALLENGE_REPORT.xlsx attached.',
          );
          return;
        } catch (shareErr: unknown) {
          if (shareErr instanceof Error && shareErr.name === 'AbortError') {
            setAdminActionMessage('Sharing was cancelled before completion.');
            return;
          }
          // Fall through cleanly to downloadable file + WhatsApp prefilled link
        }
      }

      triggerBlobDownload(blob, EXCEL_REPORT_FILENAME);
      setWhatsappFallbackPrompt({ message, generatedAt });
      setAdminActionMessage(
        `Excel file downloaded (${EXCEL_REPORT_FILENAME}). Use the WhatsApp action below to share the message and attach the downloaded Excel file.`,
      );
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to prepare WhatsApp Excel report.',
      );
    } finally {
      setSharingWhatsapp(false);
    }
  };

  const handleCopyWhatsappMessage = async () => {
    if (!whatsappFallbackPrompt) return;
    try {
      await navigator.clipboard.writeText(whatsappFallbackPrompt.message);
      setAdminActionMessage('WhatsApp report message copied to clipboard.');
    } catch {
      setErrorMessage('Could not copy message automatically. Please use Open WhatsApp below.');
    }
  };

  if (!authReady || checkingAccess) {
    return (
      <main className="max-w-md mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-[#D5EBDD] rounded-2xl p-8">
          <div className="w-10 h-10 rounded-full border-2 border-[#02A652] border-t-transparent animate-spin mx-auto mb-4" />
          <p className="text-sm font-medium text-[#17251D]/75">
            Verifying Goimomi Holidays Admin Session...
          </p>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="max-w-md mx-auto px-4 py-12 sm:py-16">
        <div className="bg-white border border-[#D5EBDD] rounded-2xl p-6 sm:p-8 shadow-[0_8px_30px_rgba(2,166,82,0.06)]">
          <div className="w-11 h-11 rounded-xl bg-[#E9F8EF] text-[#02A652] flex items-center justify-center mb-4">
            <Lock className="w-5 h-5" />
          </div>
          <p className="text-xs font-semibold text-[#02A652] mb-1">
            Goimomi Holidays · Restricted Portal
          </p>
          <h1 className="font-display text-2xl font-bold text-[#17251D] mb-2">
            Admin Dashboard Sign-In
          </h1>
          <p className="text-sm text-[#17251D]/70 leading-relaxed mb-6">
            Sign in with an authorized Goimomi Holidays Google account to view participant
            registrations, city breakdown, Instagram confirmations, attempt histories, and CSV
            exports.
          </p>

          {errorMessage && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#B91C1C]"
            >
              {errorMessage}
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleGoogleSignIn()}
            className="w-full h-11 rounded-xl bg-[#02A652] hover:bg-[#028D45] text-white font-display font-semibold text-sm transition-colors"
          >
            Sign in with Google
          </button>
        </div>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="max-w-md mx-auto px-4 py-12 sm:py-16">
        <div className="bg-white border border-[#D5EBDD] rounded-2xl p-6 sm:p-8">
          <div className="w-11 h-11 rounded-xl bg-[#E9F8EF] text-[#02A652] flex items-center justify-center mb-4">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h1 className="font-display text-xl font-bold text-[#17251D] mb-2">
            {canClaim ? 'Initial Administrator Setup' : 'Administrator Access Required'}
          </h1>
          <p className="text-sm text-[#17251D]/75 leading-relaxed mb-4">
            Signed in as <span className="font-semibold text-[#17251D]">{user.email}</span>.
          </p>

          {canClaim ? (
            <p className="text-sm text-[#17251D]/70 leading-relaxed mb-6">
              No administrator has been assigned yet. Claim initial administrator ownership for this
              account to manage the 10 Second Challenge dashboard.
            </p>
          ) : (
            <p className="text-sm text-[#B91C1C] leading-relaxed mb-6">
              This Google account is not on the authorized administrator list. Ask an existing
              administrator to add your email address.
            </p>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#B91C1C]"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            {canClaim && (
              <button
                type="button"
                onClick={() => void handleClaimAdmin()}
                className="w-full h-11 rounded-xl bg-[#02A652] hover:bg-[#028D45] text-white font-display font-semibold text-sm transition-colors"
              >
                Claim Admin Access
              </button>
            )}
            <button
              type="button"
              onClick={() => void logOut()}
              className="w-full h-11 rounded-xl border border-[#D5EBDD] bg-white hover:bg-[#F5FBF7] text-[#17251D] font-medium text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </main>
    );
  }

  const stats = payload?.stats ?? {
    totalParticipants: 0,
    totalAttempts: 0,
    exactAttempts: 0,
    earlyStops: 0,
    lateStops: 0,
  };

  const maxCityCount =
    payload && payload.cityStats.length > 0
      ? Math.max(...payload.cityStats.map((c) => c.count))
      : 1;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-semibold text-[#02A652] mb-1">
            Goimomi Holidays · Challenge Operations
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#17251D]">
            Admin Dashboard
          </h1>
          <p className="text-xs text-[#17251D]/65 mt-1">Signed in as {user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exportingExcel}
            onClick={() => void handleDownloadExcel()}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#02A652] hover:bg-[#028D45] disabled:opacity-60 text-white text-xs sm:text-sm font-display font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
            <span>{exportingExcel ? 'GENERATING EXCEL...' : 'DOWNLOAD EXCEL'}</span>
          </button>

          <button
            type="button"
            disabled={sharingWhatsapp}
            onClick={() => void handleShareWhatsapp()}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#128C7E] hover:bg-[#075E54] disabled:opacity-60 text-white text-xs sm:text-sm font-display font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Share2 className="w-4 h-4 shrink-0" />
            <span>{sharingWhatsapp ? 'PREPARING SHARE...' : 'SHARE ON WHATSAPP'}</span>
          </button>

          <button
            type="button"
            onClick={() => void loadDashboard(searchQuery, cityFilter, igFilter)}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D5EBDD] bg-white hover:bg-[#F5FBF7] text-xs font-semibold text-[#17251D] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => void handleExportCsv('participants')}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D5EBDD] bg-white hover:bg-[#E9F8EF] text-[#17251D] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#02A652]" />
            <span>CSV (Participants)</span>
          </button>

          <button
            type="button"
            onClick={() => void handleExportCsv('attempts')}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D5EBDD] bg-white hover:bg-[#E9F8EF] text-[#17251D] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#02A652]" />
            <span>CSV (Attempts)</span>
          </button>

          <button
            type="button"
            onClick={() => void logOut()}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D5EBDD] bg-white hover:bg-[#FEF2F2] hover:border-[#FECACA] text-xs font-semibold text-[#17251D]/80 hover:text-[#B91C1C] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {whatsappFallbackPrompt && (
        <div className="mb-5 rounded-2xl bg-[#E9F8EF] border border-[#02A652]/35 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-[#02A652]">
              WhatsApp Report Ready ({whatsappFallbackPrompt.generatedAt})
            </p>
            <p className="text-sm font-medium text-[#17251D]">
              Direct browser file sharing is not supported on this device, so{' '}
              <span className="font-mono font-semibold">{EXCEL_REPORT_FILENAME}</span> has been
              downloaded. Open WhatsApp with the message below and attach the downloaded file.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(whatsappFallbackPrompt.message)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#128C7E] hover:bg-[#075E54] text-white text-xs sm:text-sm font-display font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4 shrink-0" />
              <span>OPEN WHATSAPP</span>
            </a>
            <button
              type="button"
              onClick={() => void handleCopyWhatsappMessage()}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#02A652] bg-white hover:bg-[#F5FBF7] text-[#17251D] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-[#02A652]" />
              <span>Copy Message</span>
            </button>
            <button
              type="button"
              aria-label="Dismiss WhatsApp share prompt"
              onClick={() => setWhatsappFallbackPrompt(null)}
              className="w-9 h-9 rounded-lg border border-[#D5EBDD] bg-white text-[#17251D]/70 hover:text-[#17251D] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mb-5 p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm font-medium text-[#B91C1C]"
        >
          {errorMessage}
        </div>
      )}

      {adminActionMessage && (
        <div
          role="status"
          className="mb-5 p-3 rounded-xl bg-[#E9F8EF] border border-[#02A652]/30 text-xs sm:text-sm font-medium text-[#17251D]"
        >
          {adminActionMessage}
        </div>
      )}

      {/* 5 Core KPI Summary Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
        <div className="bg-white border border-[#D5EBDD] rounded-xl p-4">
          <p className="text-xs font-medium text-[#17251D]/65">Registered Participants</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#17251D] mt-1">
            {stats.totalParticipants}
          </p>
        </div>
        <div className="bg-white border border-[#D5EBDD] rounded-xl p-4">
          <p className="text-xs font-medium text-[#17251D]/65">Total Game Attempts</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#17251D] mt-1">
            {stats.totalAttempts}
          </p>
        </div>
        <div className="bg-[#E9F8EF]/70 border border-[#02A652]/30 rounded-xl p-4">
          <p className="text-xs font-medium text-[#02A652]">Perfect 10.000s</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#02A652] mt-1">
            {stats.exactAttempts}
          </p>
        </div>
        <div className="bg-white border border-[#D5EBDD] rounded-xl p-4">
          <p className="text-xs font-medium text-[#17251D]/65">Early Stops</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#B45309] mt-1">
            {stats.earlyStops}
          </p>
        </div>
        <div className="bg-white border border-[#D5EBDD] rounded-xl p-4 col-span-2 sm:col-span-1">
          <p className="text-xs font-medium text-[#17251D]/65">Late Stops</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#B91C1C] mt-1">
            {stats.lateStops}
          </p>
        </div>
      </section>

      {/* City-wise Participant Statistics */}
      <section className="bg-white border border-[#D5EBDD] rounded-2xl p-5 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#02A652]" />
            <h2 className="font-display text-base font-semibold text-[#17251D]">
              City-Wise Participant Statistics
            </h2>
          </div>
          <span className="text-xs text-[#17251D]/60">
            Click a city to filter the participant list
          </span>
        </div>

        {!payload || payload.cityStats.length === 0 ? (
          <p className="text-xs text-[#17251D]/60">
            City registration distribution will appear here once participants register.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {payload.cityStats.map((stat) => {
              const isSelected = cityFilter === stat.city;
              const pct = Math.max(8, Math.round((stat.count / maxCityCount) * 100));
              return (
                <button
                  key={stat.city}
                  type="button"
                  onClick={() => handleCityFilterChange(isSelected ? 'ALL' : stat.city)}
                  className={`text-left p-3 rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-[#E9F8EF] border-[#02A652]'
                      : 'bg-[#FAFDFB] border-[#D5EBDD] hover:border-[#02A652]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-semibold text-[#17251D] truncate">
                      {stat.city}
                    </span>
                    <span className="font-mono text-xs font-bold text-[#02A652] shrink-0">
                      {stat.count}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#E9F8EF] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#02A652]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Search & Filters */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-4">
        <form
          onSubmit={handleSearchSubmit}
          className="lg:col-span-6 bg-white border border-[#D5EBDD] rounded-xl p-3.5 flex items-center gap-2.5"
        >
          <Search className="w-4 h-4 text-[#17251D]/50 shrink-0" />
          <input
            type="search"
            placeholder="Search by name, mobile number, or ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-sm text-[#17251D] placeholder:text-[#17251D]/45 focus:outline-none"
          />
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-lg bg-[#02A652] hover:bg-[#028D45] text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Search
          </button>
          {(searchQuery || cityFilter !== 'ALL' || igFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCityFilter('ALL');
                setIgFilter('ALL');
                void loadDashboard('', 'ALL', 'ALL');
              }}
              className="px-2.5 py-1.5 rounded-lg border border-[#D5EBDD] text-xs font-medium text-[#17251D]/70 hover:text-[#17251D] whitespace-nowrap shrink-0"
            >
              Reset
            </button>
          )}
        </form>

        <div className="lg:col-span-3 bg-white border border-[#D5EBDD] rounded-xl p-3.5 flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#02A652] shrink-0" />
          <label htmlFor="admin-city-filter" className="sr-only">
            Filter by city
          </label>
          <select
            id="admin-city-filter"
            value={cityFilter}
            onChange={(e) => {
              const next = e.target.value;
              handleCityFilterChange(next);
              if (next !== 'ALL') setExportScope('FILTERED');
            }}
            className="w-full text-sm text-[#17251D] bg-transparent focus:outline-none"
          >
            <option value="ALL">All Cities</option>
            {(payload?.availableCities ?? []).map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3 bg-white border border-[#D5EBDD] rounded-xl p-3.5 flex items-center gap-2">
          <Instagram className="w-4 h-4 text-[#02A652] shrink-0" />
          <label htmlFor="admin-ig-filter" className="sr-only">
            Filter by Instagram confirmation
          </label>
          <select
            id="admin-ig-filter"
            value={igFilter}
            onChange={(e) => {
              const next = e.target.value as 'ALL' | 'CONFIRMED' | 'NOT_CONFIRMED';
              handleIgFilterChange(next);
              if (next !== 'ALL') setExportScope('FILTERED');
            }}
            className="w-full text-sm text-[#17251D] bg-transparent focus:outline-none"
          >
            <option value="ALL">All Instagram Statuses</option>
            <option value="CONFIRMED">Instagram Confirmed</option>
            <option value="NOT_CONFIRMED">Instagram Not Confirmed</option>
          </select>
        </div>
      </section>

      {/* Excel & WhatsApp Export Filtering Options */}
      <section className="bg-[#FAFDFB] border border-[#D5EBDD] rounded-xl p-4 mb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-[#02A652]" />
            <h2 className="text-xs sm:text-sm font-display font-bold text-[#17251D]">
              Excel &amp; WhatsApp Export Filters
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 bg-[#E9F8EF] rounded-lg" role="group">
              <button
                type="button"
                onClick={() => setExportScope('ALL')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  exportScope === 'ALL'
                    ? 'bg-white text-[#17251D] shadow-sm'
                    : 'text-[#17251D]/70 hover:text-[#17251D]'
                }`}
              >
                Export All Records
              </button>
              <button
                type="button"
                onClick={() => setExportScope('FILTERED')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  exportScope === 'FILTERED'
                    ? 'bg-white text-[#17251D] shadow-sm'
                    : 'text-[#17251D]/70 hover:text-[#17251D]'
                }`}
              >
                Export Filtered Only
              </button>
            </div>

            {(dateFrom || dateTo || attemptStatusFilter !== 'ALL' || cityFilter !== 'ALL' || igFilter !== 'ALL' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCityFilter('ALL');
                  setIgFilter('ALL');
                  setDateFrom('');
                  setDateTo('');
                  setAttemptStatusFilter('ALL');
                  setExportScope('ALL');
                  void loadDashboard('', 'ALL', 'ALL');
                }}
                className="px-2.5 py-1.5 rounded-lg border border-[#D5EBDD] bg-white text-xs font-medium text-[#17251D]/75 hover:text-[#17251D] whitespace-nowrap cursor-pointer"
              >
                Clear All Filters
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white border border-[#D5EBDD] rounded-xl px-3.5 py-2.5 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#02A652] shrink-0" />
            <div className="flex-1 min-w-0">
              <label
                htmlFor="export-date-from"
                className="block text-[10px] font-semibold uppercase text-[#17251D]/60"
              >
                Date From
              </label>
              <input
                id="export-date-from"
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setExportScope('FILTERED');
                }}
                className="w-full text-xs sm:text-sm text-[#17251D] bg-transparent focus:outline-none"
              />
            </div>
          </div>

          <div className="bg-white border border-[#D5EBDD] rounded-xl px-3.5 py-2.5 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#02A652] shrink-0" />
            <div className="flex-1 min-w-0">
              <label
                htmlFor="export-date-to"
                className="block text-[10px] font-semibold uppercase text-[#17251D]/60"
              >
                Date To
              </label>
              <input
                id="export-date-to"
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setExportScope('FILTERED');
                }}
                className="w-full text-xs sm:text-sm text-[#17251D] bg-transparent focus:outline-none"
              />
            </div>
          </div>

          <div className="bg-white border border-[#D5EBDD] rounded-xl px-3.5 py-2.5 flex items-center gap-2">
            <Timer className="w-4 h-4 text-[#02A652] shrink-0" />
            <div className="flex-1 min-w-0">
              <label
                htmlFor="export-attempt-status"
                className="block text-[10px] font-semibold uppercase text-[#17251D]/60"
              >
                Game Attempts Filter
              </label>
              <select
                id="export-attempt-status"
                value={attemptStatusFilter}
                onChange={(e) => {
                  setAttemptStatusFilter(
                    e.target.value as 'ALL' | 'EXACT' | 'EARLY_LATE' | 'EARLY' | 'LATE',
                  );
                  setExportScope('FILTERED');
                }}
                className="w-full text-xs sm:text-sm text-[#17251D] bg-transparent focus:outline-none"
              >
                <option value="ALL">All Game Attempts</option>
                <option value="EXACT">Perfect Attempts Only (10.000s)</option>
                <option value="EARLY_LATE">Early / Late Attempts</option>
                <option value="EARLY">Early Stops Only</option>
                <option value="LATE">Late Stops Only</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Challenge Configuration Controls */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-6">
        <div className="lg:col-span-4 bg-white border border-[#D5EBDD] rounded-xl p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#17251D]">Duplicate Mobile Guard</p>
            <p className="text-[11px] text-[#17251D]/60">
              {payload?.settings.preventDuplicateRegistration
                ? 'Blocks repeat mobile numbers'
                : 'Allows repeat registrations'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={payload?.settings.preventDuplicateRegistration ?? true}
            onClick={() => void handleToggleDuplicateRule()}
            className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
              payload?.settings.preventDuplicateRegistration ? 'bg-[#02A652]' : 'bg-[#CBD5E1]'
            }`}
          >
            <span
              className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                payload?.settings.preventDuplicateRegistration ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <form
          onSubmit={handleSaveInstagramUrl}
          className="lg:col-span-4 bg-white border border-[#D5EBDD] rounded-xl p-4 flex items-center gap-2"
        >
          <Instagram className="w-4 h-4 text-[#02A652] shrink-0" />
          <input
            type="url"
            placeholder="https://www.instagram.com/..."
            value={instagramUrlInput}
            onChange={(e) => setInstagramUrlInput(e.target.value)}
            className="w-full text-xs sm:text-sm text-[#17251D] placeholder:text-[#17251D]/45 focus:outline-none"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg border border-[#02A652] bg-[#E9F8EF] hover:bg-[#D5F2E1] text-[#17251D] text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Save IG URL
          </button>
        </form>

        <form
          onSubmit={handleAddAdmin}
          className="lg:col-span-4 bg-white border border-[#D5EBDD] rounded-xl p-4 flex items-center gap-2"
        >
          <UserPlus className="w-4 h-4 text-[#02A652] shrink-0" />
          <input
            type="email"
            placeholder="Authorize co-admin Google email..."
            value={newAdminEmail}
            onChange={(e) => setNewAdminEmail(e.target.value)}
            className="w-full text-xs sm:text-sm text-[#17251D] placeholder:text-[#17251D]/45 focus:outline-none"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg border border-[#02A652] bg-[#E9F8EF] hover:bg-[#D5F2E1] text-[#17251D] text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Add Admin
          </button>
        </form>
      </section>

      {/* Participant Management Table */}
      <section className="bg-white border border-[#D5EBDD] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#D5EBDD] flex items-center justify-between gap-4">
          <h2 className="font-display text-base sm:text-lg font-semibold text-[#17251D]">
            Registered Participants &amp; Attempt Records
          </h2>
          <span className="text-xs font-mono text-[#17251D]/65">
            {payload?.participants.length ?? 0} shown
          </span>
        </div>

        {loadingData && !payload ? (
          <div className="p-8 space-y-3">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="h-11 rounded-lg bg-[#E9F8EF]/70 animate-pulse" />
            ))}
          </div>
        ) : !payload || payload.participants.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-display text-base font-semibold text-[#17251D] mb-1">
              No Participants Found
            </p>
            <p className="text-sm text-[#17251D]/65">
              {searchQuery || cityFilter !== 'ALL' || igFilter !== 'ALL'
                ? 'Try clearing or adjusting your active search and filters.'
                : 'Participants will appear here as soon as players register and compete.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F5FBF7] border-b border-[#D5EBDD] text-xs text-[#17251D]/65">
                  <th className="py-3 px-4 font-semibold">Participant</th>
                  <th className="py-3 px-4 font-semibold">Mobile Number</th>
                  <th className="py-3 px-4 font-semibold">City</th>
                  <th className="py-3 px-4 font-semibold">Instagram</th>
                  <th className="py-3 px-4 font-semibold">Registered On</th>
                  <th className="py-3 px-4 font-semibold text-right">Attempts</th>
                  <th className="py-3 px-4 font-semibold text-right">Best Time</th>
                  <th className="py-3 px-4 font-semibold text-right">Best Diff</th>
                  <th className="py-3 px-4 font-semibold text-right">History</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9F8EF]">
                {payload.participants.map((p: AdminParticipant) => {
                  const isExpanded = expandedParticipantId === p.id;
                  return (
                    <Fragment key={p.id}>
                      <tr className="hover:bg-[#FAFDFB]">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#17251D]">{p.fullName}</p>
                          <p className="font-mono text-xs text-[#02A652]">{p.participantCode}</p>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs sm:text-sm text-[#17251D] whitespace-nowrap">
                          +91 {p.mobileNumber}
                        </td>
                        <td className="py-3 px-4 text-xs sm:text-sm text-[#17251D] whitespace-nowrap">
                          {p.city}
                        </td>
                        <td className="py-3 px-4 text-xs whitespace-nowrap">
                          {p.instagramFollowConfirmed ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#02A652]">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Confirmed</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-medium text-[#17251D]/55">
                              <XCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>Not Confirmed</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#17251D]/70 whitespace-nowrap">
                          {formatDateTime(p.createdAt)}
                        </td>
                        <td className="py-3 px-4 font-mono text-right font-semibold text-[#17251D]">
                          {p.attemptCount}
                        </td>
                        <td className="py-3 px-4 font-mono text-right font-semibold text-[#17251D]">
                          {p.bestAttempt ? formatStopwatch(p.bestAttempt.actualElapsedMs) : '—'}
                        </td>
                        <td className="py-3 px-4 font-mono text-right text-xs whitespace-nowrap">
                          {p.bestAttempt ? (
                            <span
                              className={
                                p.bestAttempt.status === 'EXACT'
                                  ? 'text-[#02A652] font-bold'
                                  : p.bestAttempt.status === 'EARLY'
                                    ? 'text-[#B45309] font-semibold'
                                    : 'text-[#B91C1C] font-semibold'
                              }
                            >
                              {formatSecondsDecimal(p.bestAttempt.differenceMs)}s (
                              {p.bestAttempt.status})
                            </span>
                          ) : (
                            <span className="text-[#17251D]/45">No plays</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedParticipantId(isExpanded ? null : p.id)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#D5EBDD] bg-white hover:bg-[#E9F8EF] text-xs font-medium text-[#17251D] whitespace-nowrap"
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5" />
                            )}
                            <span>{isExpanded ? 'Hide' : 'View'}</span>
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-[#FAFDFB]">
                          <td colSpan={9} className="px-4 sm:px-6 py-4 border-b border-[#D5EBDD]">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                              <div className="text-xs font-semibold text-[#17251D]">
                                Individual Attempt History for {p.fullName} ({p.participantCode})
                              </div>
                              <div className="text-[11px] text-[#17251D]/65">
                                City: {p.city} · Instagram:{' '}
                                {p.instagramFollowConfirmed && p.instagramFollowConfirmedAt
                                  ? `Confirmed on ${formatDateTime(p.instagramFollowConfirmedAt)}`
                                  : 'Not Confirmed'}
                              </div>
                            </div>
                            {p.attempts.length === 0 ? (
                              <p className="text-xs text-[#17251D]/60">
                                Participant has registered but not completed any stopwatch runs yet.
                              </p>
                            ) : (
                              <div className="overflow-x-auto bg-white border border-[#D5EBDD] rounded-xl">
                                <table className="w-full text-left border-collapse text-xs">
                                  <thead>
                                    <tr className="bg-[#F5FBF7] border-b border-[#D5EBDD] text-[#17251D]/65">
                                      <th className="py-2 px-3 font-semibold">Attempt ID</th>
                                      <th className="py-2 px-3 font-semibold">Stopping Time</th>
                                      <th className="py-2 px-3 font-semibold">Exact ms</th>
                                      <th className="py-2 px-3 font-semibold">Difference</th>
                                      <th className="py-2 px-3 font-semibold">Status</th>
                                      <th className="py-2 px-3 font-semibold">Tab Switch</th>
                                      <th className="py-2 px-3 font-semibold">Timestamp</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[#E9F8EF]">
                                    {p.attempts.map((att) => (
                                      <tr key={att.attemptCode}>
                                        <td className="py-2 px-3 font-mono text-[#17251D]/75">
                                          {att.attemptCode}
                                        </td>
                                        <td className="py-2 px-3 font-mono font-semibold text-[#17251D]">
                                          {formatStopwatch(att.actualElapsedMs)}
                                        </td>
                                        <td className="py-2 px-3 font-mono text-[#17251D]/80">
                                          {att.actualElapsedMs} ms
                                        </td>
                                        <td className="py-2 px-3 font-mono text-[#17251D]/80">
                                          {formatSecondsDecimal(att.differenceMs)}s
                                        </td>
                                        <td className="py-2 px-3 font-semibold">
                                          <span
                                            className={
                                              att.status === 'EXACT'
                                                ? 'text-[#02A652]'
                                                : att.status === 'EARLY'
                                                  ? 'text-[#B45309]'
                                                  : 'text-[#B91C1C]'
                                            }
                                          >
                                            {att.status}
                                          </span>
                                        </td>
                                        <td className="py-2 px-3 text-[#17251D]/65">
                                          {att.wasBackgrounded ? 'Yes' : 'No'}
                                        </td>
                                        <td className="py-2 px-3 text-[#17251D]/70 whitespace-nowrap">
                                          {formatDateTime(att.createdAt)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Explore Goimomi — Destination Packages Editor */}
      {payload && payload.tourPackages && payload.tourPackages.length > 0 && (
        <section className="mt-6 bg-white border border-[#D5EBDD] rounded-2xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#02A652]" />
              <h2 className="font-display text-base sm:text-lg font-semibold text-[#17251D]">
                Other Tour Packages — Editable Destinations &amp; Pricing
              </h2>
            </div>
            <span className="text-xs text-[#17251D]/60">
              Changes update the live 6-destination showcase immediately
            </span>
          </div>

          {(['DOMESTIC', 'INTERNATIONAL'] as const).map((category) => {
            const categoryPackages = payload.tourPackages.filter((p) => p.category === category);
            if (categoryPackages.length === 0) return null;

            return (
              <div key={category} className={category === 'DOMESTIC' ? 'mb-6' : ''}>
                <div className="flex items-center gap-2 mb-3">
                  {category === 'DOMESTIC' ? (
                    <Plane className="w-4 h-4 text-[#02A652]" />
                  ) : (
                    <Globe2 className="w-4 h-4 text-[#02A652]" />
                  )}
                  <h3 className="text-xs font-bold tracking-[0.12em] uppercase text-[#02A652]">
                    {category === 'DOMESTIC'
                      ? 'Domestic Tours – Explore India'
                      : 'International Tours – Explore the World'}
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {categoryPackages.map((pkg) => {
                    const draft = packageDrafts[pkg.id] ?? {
                      name: pkg.name,
                      startingPrice: String(pkg.startingPrice),
                      imageUrl: pkg.imageUrl,
                      summary: pkg.summary,
                      packageUrl: pkg.packageUrl,
                    };
                    const isSaving = savingPackageId === pkg.id;

                    return (
                      <div
                        key={pkg.id}
                        className="rounded-xl border border-[#D5EBDD] bg-[#FAFDFB] p-4 flex flex-col gap-3"
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={draft.imageUrl || pkg.imageUrl}
                            alt={draft.name || pkg.name}
                            className="w-16 h-12 rounded-lg object-cover border border-[#D5EBDD] shrink-0 bg-white"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#02A652]">
                              {pkg.slug}
                            </p>
                            <p className="font-display font-bold text-sm text-[#17251D] truncate">
                              {pkg.name}
                            </p>
                            <p className="font-mono text-xs text-[#17251D]/70">
                              ₹{pkg.startingPrice.toLocaleString('en-IN')}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label
                              htmlFor={`pkg-name-${pkg.id}`}
                              className="block text-[11px] font-semibold text-[#17251D]/75 mb-1"
                            >
                              Destination Name
                            </label>
                            <input
                              id={`pkg-name-${pkg.id}`}
                              type="text"
                              value={draft.name}
                              onChange={(e) =>
                                handlePackageDraftChange(pkg.id, 'name', e.target.value)
                              }
                              className="w-full h-9 px-2.5 rounded-lg border border-[#D5EBDD] bg-white text-xs font-medium text-[#17251D] focus:outline-none focus:border-[#02A652]"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`pkg-price-${pkg.id}`}
                              className="block text-[11px] font-semibold text-[#17251D]/75 mb-1"
                            >
                              Starting Price (₹)
                            </label>
                            <input
                              id={`pkg-price-${pkg.id}`}
                              type="text"
                              inputMode="numeric"
                              value={draft.startingPrice}
                              onChange={(e) =>
                                handlePackageDraftChange(
                                  pkg.id,
                                  'startingPrice',
                                  e.target.value.replace(/[^0-9]/g, ''),
                                )
                              }
                              className="w-full h-9 px-2.5 rounded-lg border border-[#D5EBDD] bg-white text-xs font-mono font-semibold text-[#17251D] focus:outline-none focus:border-[#02A652]"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor={`pkg-image-${pkg.id}`}
                            className="block text-[11px] font-semibold text-[#17251D]/75 mb-1"
                          >
                            Image URL (/assets/tours/... or https://...)
                          </label>
                          <input
                            id={`pkg-image-${pkg.id}`}
                            type="text"
                            value={draft.imageUrl}
                            onChange={(e) =>
                              handlePackageDraftChange(pkg.id, 'imageUrl', e.target.value)
                            }
                            className="w-full h-9 px-2.5 rounded-lg border border-[#D5EBDD] bg-white text-xs text-[#17251D] focus:outline-none focus:border-[#02A652]"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`pkg-summary-${pkg.id}`}
                            className="block text-[11px] font-semibold text-[#17251D]/75 mb-1"
                          >
                            Package Highlights
                          </label>
                          <textarea
                            id={`pkg-summary-${pkg.id}`}
                            rows={2}
                            maxLength={280}
                            value={draft.summary}
                            onChange={(e) =>
                              handlePackageDraftChange(pkg.id, 'summary', e.target.value)
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#D5EBDD] bg-white text-xs text-[#17251D] focus:outline-none focus:border-[#02A652] resize-none"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`pkg-url-${pkg.id}`}
                            className="block text-[11px] font-semibold text-[#17251D]/75 mb-1"
                          >
                            Optional External Package Link (https://...)
                          </label>
                          <input
                            id={`pkg-url-${pkg.id}`}
                            type="text"
                            placeholder="Leave blank to open enquiry modal"
                            value={draft.packageUrl}
                            onChange={(e) =>
                              handlePackageDraftChange(pkg.id, 'packageUrl', e.target.value)
                            }
                            className="w-full h-9 px-2.5 rounded-lg border border-[#D5EBDD] bg-white text-xs text-[#17251D] placeholder:text-[#17251D]/40 focus:outline-none focus:border-[#02A652]"
                          />
                        </div>

                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => void handleSavePackage(pkg.id)}
                          className="mt-auto h-9 px-3.5 rounded-lg bg-[#02A652] hover:bg-[#028D45] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{isSaving ? 'Saving...' : 'Save Package'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Tour Package Enquiries */}
      {payload && (
        <section className="mt-6 bg-white border border-[#D5EBDD] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#D5EBDD] flex items-center justify-between gap-4">
            <h2 className="font-display text-base sm:text-lg font-semibold text-[#17251D]">
              Tour Package Enquiries
            </h2>
            <span className="text-xs font-mono text-[#17251D]/65">
              {payload.tourEnquiries?.length ?? 0} total
            </span>
          </div>

          {!payload.tourEnquiries || payload.tourEnquiries.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-[#17251D]/65">
                Customer enquiries submitted from Explore Goimomi package cards will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F5FBF7] border-b border-[#D5EBDD] text-xs text-[#17251D]/65">
                    <th className="py-3 px-4 font-semibold">Enquiry ID</th>
                    <th className="py-3 px-4 font-semibold">Destination</th>
                    <th className="py-3 px-4 font-semibold">Customer</th>
                    <th className="py-3 px-4 font-semibold">Mobile Number</th>
                    <th className="py-3 px-4 font-semibold">City</th>
                    <th className="py-3 px-4 font-semibold text-right">Travelers</th>
                    <th className="py-3 px-4 font-semibold">Preferred Month</th>
                    <th className="py-3 px-4 font-semibold">Notes</th>
                    <th className="py-3 px-4 font-semibold">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9F8EF]">
                  {payload.tourEnquiries.map((enq) => (
                    <tr key={enq.id} className="hover:bg-[#FAFDFB]">
                      <td className="py-3 px-4 font-mono text-xs text-[#02A652] whitespace-nowrap">
                        {enq.enquiryCode}
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#17251D] whitespace-nowrap">
                        {enq.packageName}
                      </td>
                      <td className="py-3 px-4 text-[#17251D] whitespace-nowrap">
                        {enq.fullName}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs sm:text-sm text-[#17251D] whitespace-nowrap">
                        +91 {enq.mobileNumber}
                      </td>
                      <td className="py-3 px-4 text-xs sm:text-sm text-[#17251D] whitespace-nowrap">
                        {enq.city}
                      </td>
                      <td className="py-3 px-4 font-mono text-right font-semibold text-[#17251D]">
                        {enq.travelers}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#17251D]/80 whitespace-nowrap">
                        {enq.preferredMonth || 'Flexible'}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#17251D]/70 max-w-xs truncate">
                        {enq.notes || '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#17251D]/70 whitespace-nowrap">
                        {formatDateTime(enq.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {payload && payload.admins.length > 0 && (
        <section className="mt-6 text-xs text-[#17251D]/65 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-semibold text-[#17251D]">Authorized Admins:</span>
          {payload.admins.map((a, idx) => (
            <span key={a.id}>
              {idx > 0 && <span className="mr-3">·</span>}
              {a.email}
            </span>
          ))}
        </section>
      )}
    </main>
  );
}
