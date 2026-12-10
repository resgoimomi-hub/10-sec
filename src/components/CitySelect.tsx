import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown, MapPin, Search } from 'lucide-react';
import { TAMIL_NADU_CITIES } from '../lib/cities.ts';

interface CitySelectProps {
  selectedCity: string;
  customCity: string;
  onSelectCity: (city: string) => void;
  onCustomCityChange: (value: string) => void;
}

export function CitySelect({
  selectedCity,
  customCity,
  onSelectCity,
  onCustomCityChange,
}: CitySelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const filteredCities = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [...TAMIL_NADU_CITIES];
    return TAMIL_NADU_CITIES.filter((city) => city.toLowerCase().includes(q));
  }, [searchTerm]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setHighlightedIndex(0);
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 10);
    } else {
      setSearchTerm('');
    }
  }, [isOpen]);

  const handleSelect = (city: string) => {
    onSelectCity(city);
    if (city !== 'Other') {
      onCustomCityChange('');
    }
    setIsOpen(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.min(prev + 1, Math.max(0, filteredCities.length - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.max(0, prev - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredCities[highlightedIndex];
      if (target) {
        handleSelect(target);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="space-y-2.5">
      <label
        htmlFor="participant-city-trigger"
        className="block text-sm font-semibold text-[#17251D]"
      >
        SELECT YOUR CITY <span className="text-[#DC2626]">*</span>
      </label>

      <div className="relative">
        <button
          id="participant-city-trigger"
          type="button"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((prev) => !prev)}
          className={`w-full h-12 px-4 rounded-xl border text-left text-sm sm:text-base flex items-center justify-between gap-2 transition-colors focus:outline-none focus:ring-2 focus:ring-[#02A652]/25 ${
            isOpen
              ? 'border-[#02A652] bg-white'
              : 'border-[#CFE7D8] bg-[#FAFDFB] hover:border-[#02A652] hover:bg-white'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0 truncate">
            <MapPin className="w-4 h-4 text-[#02A652] shrink-0" />
            <span className={selectedCity ? 'text-[#17251D] font-medium truncate' : 'text-[#17251D]/45'}>
              {selectedCity || 'Search and select your Tamil Nadu city...'}
            </span>
          </span>
          <ChevronDown
            className={`w-4 h-4 text-[#17251D]/55 shrink-0 transition-transform ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {isOpen && (
          <div className="absolute z-40 mt-1.5 w-full rounded-xl bg-white border border-[#D5EBDD] shadow-[0_12px_32px_rgba(23,37,29,0.12)] overflow-hidden">
            <div className="p-2 border-b border-[#E9F8EF] bg-[#FAFDFB] flex items-center gap-2">
              <Search className="w-4 h-4 text-[#17251D]/50 shrink-0 ml-1" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Type city name (e.g. Chennai, Trichy, Ooty)..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setHighlightedIndex(0);
                }}
                onKeyDown={handleKeyDown}
                className="w-full py-1.5 pr-2 text-sm bg-transparent text-[#17251D] placeholder:text-[#17251D]/45 focus:outline-none"
              />
            </div>

            <ul
              role="listbox"
              aria-label="Tamil Nadu cities"
              className="max-h-56 overflow-y-auto py-1 divide-y divide-[#F5FBF7]"
            >
              {filteredCities.length === 0 ? (
                <li className="px-3.5 py-3 text-xs text-[#17251D]/65 flex items-center justify-between gap-2">
                  <span>No matching city found.</span>
                  <button
                    type="button"
                    onClick={() => handleSelect('Other')}
                    className="text-[#02A652] font-semibold underline underline-offset-2"
                  >
                    Select &quot;Other&quot;
                  </button>
                </li>
              ) : (
                filteredCities.map((city, idx) => {
                  const isSelected = selectedCity === city;
                  const isHighlighted = idx === highlightedIndex;
                  return (
                    <li key={city} role="option" aria-selected={isSelected}>
                      <button
                        type="button"
                        onClick={() => handleSelect(city)}
                        onMouseEnter={() => setHighlightedIndex(idx)}
                        className={`w-full px-3.5 py-2.5 text-left text-sm flex items-center justify-between gap-2 transition-colors ${
                          isSelected
                            ? 'bg-[#E9F8EF] text-[#02A652] font-semibold'
                            : isHighlighted
                              ? 'bg-[#F5FBF7] text-[#17251D]'
                              : 'text-[#17251D]/85'
                        }`}
                      >
                        <span className="truncate">{city}</span>
                        {isSelected && <Check className="w-4 h-4 text-[#02A652] shrink-0" />}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        )}
      </div>

      {selectedCity === 'Other' && (
        <div>
          <label
            htmlFor="participant-custom-city"
            className="block text-xs sm:text-sm font-semibold text-[#17251D]/85 mb-1.5"
          >
            Enter Your City / Town Name <span className="text-[#DC2626]">*</span>
          </label>
          <input
            id="participant-custom-city"
            type="text"
            required
            maxLength={60}
            placeholder="e.g. Hosur, Pollachi, Kumbakonam..."
            value={customCity}
            onChange={(e) => onCustomCityChange(e.target.value)}
            className="w-full h-12 px-4 rounded-xl border border-[#CFE7D8] bg-[#FAFDFB] text-[#17251D] placeholder:text-[#17251D]/40 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#02A652]/25 focus:border-[#02A652] focus:bg-white transition-colors"
          />
        </div>
      )}
    </div>
  );
}
