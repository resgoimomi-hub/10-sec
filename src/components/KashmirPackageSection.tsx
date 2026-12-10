const KASHMIR_ITINERARY = [
  {
    day: 'DAY 01',
    location: 'SRINAGAR',
    summary: 'Arrival, check-in & leisure.',
  },
  {
    day: 'DAY 02',
    location: 'SONMARG',
    summary: 'Meadows & mountain views.',
  },
  {
    day: 'DAY 03',
    location: 'GULMARG',
    summary: 'Scenic views. Gondola extra.',
  },
  {
    day: 'DAY 04',
    location: 'PAHALGAM',
    summary: 'Valleys & riverside scenery.',
  },
  {
    day: 'DAY 05',
    location: 'DEPARTURE',
    summary: 'Breakfast, checkout & departure.',
  },
] as const;

export function KashmirPackageSection() {
  return (
    <section
      id="kashmir-package-section"
      aria-label="Your 5-Day Kashmir Experience"
      className="bg-white py-10 sm:py-12 px-5 sm:px-8 lg:px-10 border-b border-[#D5EBDD]"
    >
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-6">
          <div>
            <p className="text-xs font-bold tracking-[0.14em] uppercase text-[#02A652] mb-1">
              Grand Prize Itinerary
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#17251D]">
              YOUR 5-DAY KASHMIR EXPERIENCE
            </h2>
          </div>
          <p className="text-xs sm:text-sm font-medium text-[#17251D]/70">
            Complete 5-day curated valley tour across Kashmir
          </p>
        </div>

        {/* Compact 5-Day Itinerary Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 md:landscape:grid-cols-5 lg:grid-cols-5 gap-3.5 sm:gap-4">
          {KASHMIR_ITINERARY.map((item) => (
            <div
              key={item.day}
              className="rounded-xl border border-[#D5EBDD] bg-[#FAFDFB] p-4 flex flex-col justify-between"
            >
              <div>
                <p className="font-mono text-xs font-bold text-[#02A652] tracking-wide">
                  {item.day} – {item.location}
                </p>
                <p className="text-sm font-medium text-[#17251D] leading-snug mt-2">
                  {item.summary}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Compact Prize Highlight Banner */}
        <div className="mt-5 rounded-xl bg-[#E9F8EF] border border-[#02A652]/30 px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <p className="font-display text-base sm:text-lg font-extrabold text-[#103D29] tabular-nums">
            ₹6,500 WORTH PACKAGE
          </p>
          <p className="font-display text-sm sm:text-base font-extrabold tracking-wide text-[#02A652]">
            ONE LUCKY WINNER GETS IT FREE!
          </p>
        </div>
      </div>
    </section>
  );
}
