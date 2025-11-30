import { useState } from 'react';
import { Search, Loader2 } from 'lucide-react';
import { LocationInput } from './components/LocationInput';
import { PriceCard } from './components/PriceCard';
import { EmptyState } from './components/EmptyState';
import { calculatePrices, calculateDistance, PriceEstimate } from './lib/priceCalculator';
import { supabase } from './lib/supabase';

function App() {
  const [pickup, setPickup] = useState('');
  const [dropoff, setDropoff] = useState('');
  const [estimates, setEstimates] = useState<PriceEstimate[]>([]);
  const [loading, setLoading] = useState(false);
  const [distance, setDistance] = useState(0);

  const handleSearch = async () => {
    if (!pickup.trim() || !dropoff.trim()) return;

    setLoading(true);

    const dist = calculateDistance(pickup, dropoff);
    setDistance(dist);

    const prices = calculatePrices(dist);

    const { data: searchData } = await supabase
      .from('ride_searches')
      .insert({
        pickup_location: pickup,
        dropoff_location: dropoff,
        distance_km: dist,
      })
      .select()
      .maybeSingle();

    if (searchData) {
      const quotes = prices.map((p) => ({
        search_id: searchData.id,
        provider: p.provider,
        vehicle_type: p.vehicleType,
        price: p.price,
        eta_minutes: p.etaMinutes,
      }));

      await supabase.from('price_quotes').insert(quotes);
    }

    setTimeout(() => {
      setEstimates(prices);
      setLoading(false);
    }, 800);
  };

  const lowestPrice = estimates.length > 0 ? Math.min(...estimates.map((e) => e.price)) : 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50">
      <div className="max-w-md mx-auto min-h-screen flex flex-col">
        <header className="bg-white shadow-sm sticky top-0 z-20">
          <div className="px-6 py-4">
            <h1 className="text-2xl font-bold text-gray-900">RideCompare</h1>
            <p className="text-sm text-gray-600 mt-0.5">Find the best ride price</p>
          </div>
        </header>

        <main className="flex-1 px-6 py-6">
          <div className="space-y-3 mb-4">
            <LocationInput
              type="pickup"
              value={pickup}
              onChange={setPickup}
              placeholder="Pickup location"
            />
            <LocationInput
              type="dropoff"
              value={dropoff}
              onChange={setDropoff}
              placeholder="Dropoff location"
            />

            <button
              onClick={handleSearch}
              disabled={!pickup.trim() || !dropoff.trim() || loading}
              className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white py-4 rounded-2xl font-semibold text-base shadow-lg shadow-blue-200 disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-xl transition-all active:scale-[0.98] flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Searching...</span>
                </>
              ) : (
                <>
                  <Search className="w-5 h-5" />
                  <span>Compare Prices</span>
                </>
              )}
            </button>
          </div>

          {distance > 0 && estimates.length > 0 && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 mb-4">
              <p className="text-sm text-blue-900">
                <span className="font-semibold">Distance:</span> {distance.toFixed(1)} km
              </p>
            </div>
          )}

          <div className="space-y-3">
            {estimates.length === 0 && !loading && <EmptyState />}

            {estimates.map((estimate, index) => (
              <PriceCard
                key={`${estimate.provider}-${estimate.vehicleType}`}
                estimate={estimate}
                isLowest={estimate.price === lowestPrice}
              />
            ))}
          </div>
        </main>

        <footer className="bg-white border-t border-gray-200 px-6 py-4">
          <p className="text-xs text-gray-500 text-center">
            Prices are estimates and may vary based on demand
          </p>
        </footer>
      </div>
    </div>
  );
}

export default App;
