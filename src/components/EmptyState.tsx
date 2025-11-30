import { Car, ArrowRight } from 'lucide-react';

export function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="relative mb-6">
        <div className="absolute inset-0 bg-blue-100 rounded-full blur-xl opacity-50"></div>
        <div className="relative bg-gradient-to-br from-blue-500 to-blue-600 p-6 rounded-3xl">
          <Car className="w-12 h-12 text-white" />
        </div>
      </div>

      <h3 className="text-xl font-bold text-gray-900 mb-2">
        Compare Ride Prices
      </h3>
      <p className="text-gray-600 max-w-xs mb-6">
        Enter your pickup and dropoff locations to see prices from Uber, Bolt, and Yango
      </p>

      <div className="flex items-center gap-2 text-sm text-gray-500">
        <span>Pickup</span>
        <ArrowRight className="w-4 h-4" />
        <span>Dropoff</span>
        <ArrowRight className="w-4 h-4" />
        <span>Compare</span>
      </div>
    </div>
  );
}
