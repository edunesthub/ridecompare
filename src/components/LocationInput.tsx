import { MapPin, Navigation } from 'lucide-react';

interface LocationInputProps {
  type: 'pickup' | 'dropoff';
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}

export function LocationInput({ type, value, onChange, placeholder }: LocationInputProps) {
  return (
    <div className="relative">
      <div className="absolute left-4 top-1/2 -translate-y-1/2 z-10">
        {type === 'pickup' ? (
          <Navigation className="w-5 h-5 text-blue-500" fill="currentColor" />
        ) : (
          <MapPin className="w-5 h-5 text-red-500" fill="currentColor" />
        )}
      </div>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full pl-12 pr-4 py-4 bg-white border-2 border-gray-200 rounded-2xl text-base focus:outline-none focus:border-blue-500 transition-colors"
      />
    </div>
  );
}
