export const COMPANY_LOGO_PATH =
  '/assets/aistudio/Ismail_Sir_Business_Card__20261210_234248_0000_3881fdf3.png';

interface GoimomiLogoProps {
  className?: string;
}

export function GoimomiLogo({ className = 'h-9 w-auto' }: GoimomiLogoProps) {
  return (
    <img
      src={COMPANY_LOGO_PATH}
      alt="Goimomi Holidays"
      referrerPolicy="no-referrer"
      className={`object-contain select-none ${className}`}
    />
  );
}
