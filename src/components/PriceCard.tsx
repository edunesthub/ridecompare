import { Clock } from 'lucide-react';
import { PriceEstimate } from '../lib/priceCalculator';

interface PriceCardProps {
  estimate: PriceEstimate;
  isLowest: boolean;
}

export function PriceCard({ estimate, isLowest }: PriceCardProps) {
  return (
    <div
      className={`relative bg-white rounded-2xl p-4 border-2 transition-all ${
        isLowest
          ? 'border-green-500 shadow-lg shadow-green-100'
          : 'border-gray-200'
      }`}
    >
      {isLowest && (
        <div className="absolute -top-2 left-4 bg-green-500 text-white text-xs font-bold px-3 py-1 rounded-full">
          BEST PRICE
        </div>
      )}

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="text-3xl">{estimate.icon}</div>
          <div>
            <div className="font-bold text-gray-900 text-base">
              {estimate.provider}
            </div>
            <div className="text-sm text-gray-600">{estimate.vehicleType}</div>
          </div>
        </div>

        <div className="text-right">
          <div className="text-2xl font-bold text-gray-900">
            ₦{estimate.price.toLocaleString()}
          </div>
          <div className="flex items-center gap-1 text-gray-600 text-sm mt-1">
            <Clock className="w-3.5 h-3.5" />
            <span>{estimate.etaMinutes} min</span>
          </div>
        </div>
      </div>
    </div>
  );
}
