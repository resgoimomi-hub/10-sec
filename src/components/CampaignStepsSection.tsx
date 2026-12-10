import { ClipboardEdit, Instagram, Timer, Trophy } from 'lucide-react';

const PARTICIPATION_STEPS = [
  {
    label: 'STEP 01 – REGISTER',
    description: 'Fill in your name, mobile number and city.',
    icon: ClipboardEdit,
  },
  {
    label: 'STEP 02 – FOLLOW US',
    description: 'Scan the Instagram QR code and follow Goimomi Holidays.',
    icon: Instagram,
  },
  {
    label: 'STEP 03 – PLAY',
    description: 'Start the stopwatch and manually stop it as close as possible to 10.000 seconds.',
    icon: Timer,
  },
  {
    label: 'STEP 04 – WIN',
    description: 'Get a chance to win the ₹6,500 worth Kashmir package FREE!',
    icon: Trophy,
  },
] as const;

export function CampaignStepsSection() {
  return (
    <section
      id="how-to-participate-section"
      aria-label="How to Participate"
      className="bg-[#FAFDFB] py-10 sm:py-14 px-5 sm:px-8 lg:px-10 border-t border-[#D5EBDD]"
    >
      <div className="max-w-5xl mx-auto">
        <div className="mb-6">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#17251D]">
            HOW TO PARTICIPATE?
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:landscape:grid-cols-4 lg:grid-cols-4 gap-4">
          {PARTICIPATION_STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.label}
                className="rounded-xl bg-white border border-[#D5EBDD] p-5 flex flex-col gap-3"
              >
                <div className="w-9 h-9 rounded-lg bg-[#E9F8EF] text-[#02A652] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-extrabold tracking-wide text-[#02A652]">
                    {step.label}
                  </h3>
                  <p className="text-sm text-[#17251D]/80 leading-relaxed mt-1.5">
                    {step.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
