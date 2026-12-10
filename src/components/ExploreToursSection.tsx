import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, ExternalLink, Mountain, X } from 'lucide-react';
import { isValidIndianMobile, normalizeIndianMobile } from '../lib/timing.ts';
import type { TourPackage } from '../types.ts';

const FALLBACK_PACKAGES: TourPackage[] = [
  {
    id: 1,
    slug: 'kerala',
    category: 'DOMESTIC',
    sortOrder: 1,
    name: 'Kerala',
    startingPrice: 5999,
    imageUrl: '/assets/tours/kerala.jpg',
    summary:
      'Alleppey backwater houseboats, lush Munnar tea estates, and tranquil coastal escapes.',
    packageUrl: '',
    updatedAt: '',
  },
  {
    id: 2,
    slug: 'andaman',
    category: 'DOMESTIC',
    sortOrder: 2,
    name: 'Andaman',
    startingPrice: 12999,
    imageUrl: '/assets/tours/andaman.jpg',
    summary:
      'Turquoise Havelock lagoons, Radhanagar white-sand beaches, and Cellular Jail island heritage.',
    packageUrl: '',
    updatedAt: '',
  },
  {
    id: 3,
    slug: 'manali',
    category: 'DOMESTIC',
    sortOrder: 3,
    name: 'Manali',
    startingPrice: 8999,
    imageUrl: '/assets/tours/manali.jpg',
    summary:
      'Solang Valley snow peaks, pine forest riverside stays, and scenic Atal Tunnel mountain passes.',
    packageUrl: '',
    updatedAt: '',
  },
  {
    id: 4,
    slug: 'thailand',
    category: 'INTERNATIONAL',
    sortOrder: 1,
    name: 'Thailand',
    startingPrice: 19999,
    imageUrl: '/assets/tours/thailand.jpg',
    summary:
      'Krabi and Phi Phi limestone bays, turquoise island hopping, and vibrant Bangkok cultural experiences.',
    packageUrl: '',
    updatedAt: '',
  },
  {
    id: 5,
    slug: 'dubai',
    category: 'INTERNATIONAL',
    sortOrder: 2,
    name: 'Dubai',
    startingPrice: 24999,
    imageUrl: '/assets/tours/dubai.jpg',
    summary:
      'Dubai Marina twilight cruises, Burj Khalifa skyline vistas, desert safari adventures, and luxury stays.',
    packageUrl: '',
    updatedAt: '',
  },
  {
    id: 6,
    slug: 'singapore',
    category: 'INTERNATIONAL',
    sortOrder: 3,
    name: 'Singapore',
    startingPrice: 29999,
    imageUrl: '/assets/tours/singapore.jpg',
    summary:
      'Marina Bay waterfront, Gardens by the Bay Supertrees, Sentosa Island, and curated family attractions.',
    packageUrl: '',
    updatedAt: '',
  },
];

function formatInr(amount: number): string {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

interface CompactTourTileProps {
  pkg: TourPackage;
  onExplore: (pkg: TourPackage) => void;
}

function CompactTourTile({ pkg, onExplore }: CompactTourTileProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [pkg.imageUrl]);

  return (
    <button
      type="button"
      onClick={() => onExplore(pkg)}
      className="group text-left rounded-xl bg-white border border-[#D5EBDD] hover:border-[#02A652] p-2.5 flex items-center gap-3.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#02A652]"
    >
      <div className="w-24 h-[72px] rounded-lg overflow-hidden bg-[#E9F8EF] shrink-0">
        {!imgError ? (
          <img
            src={pkg.imageUrl}
            alt={`${pkg.name} tour package`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-[#E9F8EF]">
            <Mountain className="w-5 h-5 text-[#02A652]" />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <h4 className="font-display text-base font-bold text-[#17251D] truncate">{pkg.name}</h4>
        <p className="text-[11px] font-medium text-[#17251D]/60 mt-0.5">Starting from</p>
        <p className="font-display text-base sm:text-lg font-extrabold text-[#02A652] tabular-nums leading-tight">
          {formatInr(pkg.startingPrice)}*
        </p>
      </div>
    </button>
  );
}

export function ExploreToursSection() {
  const [packages, setPackages] = useState<TourPackage[]>(FALLBACK_PACKAGES);
  const [selectedPackage, setSelectedPackage] = useState<TourPackage | null>(null);

  const [fullName, setFullName] = useState('');
  const [mobileInput, setMobileInput] = useState('');
  const [city, setCity] = useState('');
  const [travelers, setTravelers] = useState(2);
  const [preferredMonth, setPreferredMonth] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/tours')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.packages) && data.packages.length > 0) {
          setPackages(data.packages as TourPackage[]);
        }
      })
      .catch(() => {
        // Keep defaults on transient network issue
      });
  }, []);

  const domesticPackages = packages
    .filter((p) => p.category === 'DOMESTIC' && p.slug !== 'kashmir')
    .slice(0, 3);

  const internationalPackages = packages
    .filter((p) => p.category === 'INTERNATIONAL')
    .slice(0, 3);

  const openExploreModal = (pkg: TourPackage) => {
    setSelectedPackage(pkg);
    setSubmitError(null);
    setSubmittedCode(null);
  };

  const closeExploreModal = () => {
    setSelectedPackage(null);
    setSubmitError(null);
    setSubmittedCode(null);
  };

  const handleEnquirySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedPackage) return;
    setSubmitError(null);

    if (fullName.trim().length < 2) {
      setSubmitError('Please enter your full name (at least 2 characters).');
      return;
    }
    const normalizedMobile = normalizeIndianMobile(mobileInput);
    if (!isValidIndianMobile(normalizedMobile)) {
      setSubmitError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/tours/enquire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          packageId: selectedPackage.id,
          fullName: fullName.trim(),
          mobileNumber: normalizedMobile,
          city: city.trim(),
          travelers,
          preferredMonth: preferredMonth.trim(),
          notes: notes.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setSubmitError(data.error || 'Could not submit enquiry. Please try again.');
        return;
      }
      setSubmittedCode(data.enquiry?.enquiryCode ?? 'CONFIRMED');
      setFullName('');
      setMobileInput('');
      setCity('');
      setTravelers(2);
      setPreferredMonth('');
      setNotes('');
    } catch {
      setSubmitError('Network error while submitting enquiry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="explore-tours-section"
      aria-label="Explore Our Other Tour Packages"
      className="bg-[#FAFDFB] py-10 sm:py-12 px-5 sm:px-8 lg:px-10 border-b border-[#D5EBDD]"
    >
      <div className="max-w-6xl mx-auto">
        <div className="max-w-3xl mb-6">
          <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#17251D]">
            EXPLORE OUR OTHER TOUR PACKAGES
          </h2>
          <p className="text-sm text-[#17251D]/75 mt-1.5 leading-relaxed">
            &ldquo;From beautiful domestic destinations to exciting international holidays, explore
            our travel packages with Goimomi Holidays.&rdquo;
          </p>
        </div>

        <div className="space-y-6">
          {/* DOMESTIC: Kerala, Andaman, Manali */}
          <div>
            <h3 className="text-xs font-bold tracking-[0.14em] uppercase text-[#02A652] mb-2.5">
              DOMESTIC
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {domesticPackages.map((pkg) => (
                <CompactTourTile key={pkg.slug} pkg={pkg} onExplore={openExploreModal} />
              ))}
            </div>
          </div>

          {/* INTERNATIONAL: Thailand, Dubai, Singapore */}
          <div>
            <h3 className="text-xs font-bold tracking-[0.14em] uppercase text-[#02A652] mb-2.5">
              INTERNATIONAL
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {internationalPackages.map((pkg) => (
                <CompactTourTile key={pkg.slug} pkg={pkg} onExplore={openExploreModal} />
              ))}
            </div>
          </div>
        </div>

        <p className="text-[11px] text-[#17251D]/55 mt-4">
          *Starting prices per person. Click any destination to view package highlights or request a
          quote.
        </p>
      </div>

      {/* Package Overview & Enquiry Modal */}
      {selectedPackage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="package-modal-title"
          className="fixed inset-0 z-50 bg-[#17251D]/60 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
        >
          <div className="relative w-full max-w-xl rounded-2xl bg-white border border-[#D5EBDD] shadow-2xl overflow-hidden my-auto">
            <div className="relative h-44 sm:h-48 bg-[#E9F8EF]">
              <img
                src={selectedPackage.imageUrl}
                alt={selectedPackage.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
              <button
                type="button"
                aria-label="Close package details"
                onClick={closeExploreModal}
                className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-white text-[#17251D] hover:bg-[#E9F8EF] flex items-center justify-center shadow-md cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-4 mb-4 border-b border-[#E9F8EF]">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#02A652]">
                    {selectedPackage.category === 'DOMESTIC' ? 'Domestic Tour' : 'International Tour'}
                  </p>
                  <h3
                    id="package-modal-title"
                    className="font-display text-2xl font-extrabold text-[#17251D]"
                  >
                    {selectedPackage.name} Package
                  </h3>
                </div>
                <div className="sm:text-right">
                  <p className="text-[11px] font-semibold uppercase text-[#17251D]/60">
                    Starting from
                  </p>
                  <p className="font-display text-2xl font-black text-[#02A652] tabular-nums">
                    {formatInr(selectedPackage.startingPrice)}*
                  </p>
                </div>
              </div>

              {selectedPackage.summary && (
                <p className="text-sm text-[#17251D]/80 leading-relaxed mb-4">
                  {selectedPackage.summary}
                </p>
              )}

              {selectedPackage.packageUrl && (
                <div className="mb-4">
                  <a
                    href={selectedPackage.packageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#02A652] bg-[#E9F8EF] hover:bg-[#D5F2E1] text-sm font-bold text-[#17251D] transition-colors"
                  >
                    <span>View Package Details</span>
                    <ExternalLink className="w-4 h-4 text-[#02A652]" />
                  </a>
                </div>
              )}

              {submittedCode ? (
                <div className="rounded-xl bg-[#E9F8EF] border border-[#02A652]/30 p-5 text-center space-y-2.5">
                  <CheckCircle2 className="w-9 h-9 text-[#02A652] mx-auto" />
                  <h4 className="font-display text-lg font-bold text-[#17251D]">
                    Enquiry Received!
                  </h4>
                  <p className="text-sm text-[#17251D]/80">
                    Our Goimomi Holidays team will reach out regarding your{' '}
                    <span className="font-semibold">{selectedPackage.name}</span> trip. Ref:{' '}
                    <span className="font-mono font-bold text-[#02A652]">{submittedCode}</span>
                  </p>
                  <button
                    type="button"
                    onClick={closeExploreModal}
                    className="mt-1 h-10 px-5 rounded-xl bg-white border border-[#D5EBDD] text-[#17251D] text-sm font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              ) : (
                <form onSubmit={handleEnquirySubmit} noValidate className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="enquiry-name"
                        className="block text-xs font-semibold text-[#17251D] mb-1"
                      >
                        Full Name <span className="text-[#DC2626]">*</span>
                      </label>
                      <input
                        id="enquiry-name"
                        type="text"
                        required
                        maxLength={80}
                        placeholder="Your full name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-[#CFE7D8] bg-[#FAFDFB] text-sm text-[#17251D] focus:outline-none focus:border-[#02A652] focus:bg-white"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="enquiry-mobile"
                        className="block text-xs font-semibold text-[#17251D] mb-1"
                      >
                        Mobile Number <span className="text-[#DC2626]">*</span>
                      </label>
                      <input
                        id="enquiry-mobile"
                        type="tel"
                        inputMode="numeric"
                        required
                        maxLength={14}
                        placeholder="9876543210"
                        value={mobileInput}
                        onChange={(e) => setMobileInput(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-[#CFE7D8] bg-[#FAFDFB] text-sm font-mono text-[#17251D] focus:outline-none focus:border-[#02A652] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label
                        htmlFor="enquiry-city"
                        className="block text-xs font-semibold text-[#17251D] mb-1"
                      >
                        Your City
                      </label>
                      <input
                        id="enquiry-city"
                        type="text"
                        maxLength={60}
                        placeholder="e.g. Chennai"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-[#CFE7D8] bg-[#FAFDFB] text-sm text-[#17251D] focus:outline-none focus:border-[#02A652] focus:bg-white"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="enquiry-travelers"
                        className="block text-xs font-semibold text-[#17251D] mb-1"
                      >
                        Travelers
                      </label>
                      <input
                        id="enquiry-travelers"
                        type="number"
                        min={1}
                        max={50}
                        value={travelers}
                        onChange={(e) => setTravelers(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full h-10 px-3 rounded-lg border border-[#CFE7D8] bg-[#FAFDFB] text-sm font-mono text-[#17251D] focus:outline-none focus:border-[#02A652] focus:bg-white"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="enquiry-month"
                        className="block text-xs font-semibold text-[#17251D] mb-1"
                      >
                        Preferred Month
                      </label>
                      <input
                        id="enquiry-month"
                        type="text"
                        maxLength={40}
                        placeholder="e.g. May 2026"
                        value={preferredMonth}
                        onChange={(e) => setPreferredMonth(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-[#CFE7D8] bg-[#FAFDFB] text-sm text-[#17251D] focus:outline-none focus:border-[#02A652] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="enquiry-notes"
                      className="block text-xs font-semibold text-[#17251D] mb-1"
                    >
                      Notes (Optional)
                    </label>
                    <input
                      id="enquiry-notes"
                      type="text"
                      maxLength={300}
                      placeholder="Family trip, group tour, preferred dates..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-[#CFE7D8] bg-[#FAFDFB] text-sm text-[#17251D] focus:outline-none focus:border-[#02A652] focus:bg-white"
                    />
                  </div>

                  {submitError && (
                    <div
                      role="alert"
                      className="p-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#B91C1C]"
                    >
                      {submitError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-11 rounded-xl bg-[#02A652] hover:bg-[#028D45] disabled:opacity-60 text-white font-display font-bold text-sm tracking-wide cursor-pointer transition-colors"
                  >
                    {submitting
                      ? 'Submitting Enquiry...'
                      : `REQUEST ${selectedPackage.name.toUpperCase()} QUOTE`}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
