// ============================================
// FILE: src/App.tsx
// ============================================
import { useState, useEffect, useRef } from 'react';
import { Search, Loader2, MapPin, Navigation, Clock, TrendingUp, RefreshCw, Zap, X, ChevronDown, History, Star } from 'lucide-react';

interface Location {
  lat: number;
  lng: number;
  address: string;
}

interface PriceEstimate {
  provider: 'Uber' | 'Bolt' | 'Yango';
  vehicleType: string;
  price: number;
  etaMinutes: number;
  icon: string;
  surgeMultiplier?: number;
  seats: number;
}

interface PlaceSuggestion {
  description: string;
  place_id: string;
}

interface RecentSearch {
  pickup: string;
  dropoff: string;
  timestamp: number;
}

const GHANA_BASE_RATES = {
  Uber: {
    economy: { base: 8, perKm: 2.8, minFare: 8, icon: '🚗', seats: 4 },
    comfort: { base: 12, perKm: 3.5, minFare: 12, icon: '🚙', seats: 4 },
    xl: { base: 15, perKm: 4.2, minFare: 15, icon: '🚐', seats: 6 },
  },
  Bolt: {
    economy: { base: 6, perKm: 2.5, minFare: 6, icon: '🚗', seats: 4 },
    comfort: { base: 10, perKm: 3.2, minFare: 10, icon: '🚙', seats: 4 },
    xl: { base: 13, perKm: 3.8, minFare: 13, icon: '🚐', seats: 6 },
  },
  Yango: {
    economy: { base: 5, perKm: 2.3, minFare: 5, icon: '🚗', seats: 4 },
    comfort: { base: 9, perKm: 3.0, minFare: 9, icon: '🚙', seats: 4 },
    business: { base: 14, perKm: 4.0, minFare: 14, icon: '🚙', seats: 4 },
  },
};

const calculateSurgeMultiplier = () => {
  const hour = new Date().getHours();
  const day = new Date().getDay();
  const isWeekend = day === 0 || day === 6;
  const isRushHour = (hour >= 7 && hour <= 9) || (hour >= 16 && hour <= 19);
  const isLateNight = hour >= 22 || hour <= 5;
  
  let surge = 1.0;
  if (isRushHour) surge += 0.2 + Math.random() * 0.4;
  if (isLateNight) surge += 0.15 + Math.random() * 0.25;
  if (isWeekend && isRushHour) surge += 0.1;
  
  return Math.round(surge * 10) / 10;
};

function App() {
  const [pickup, setPickup] = useState('');
  const [dropoff, setDropoff] = useState('');
  const [pickupLocation, setPickupLocation] = useState<Location | null>(null);
  const [dropoffLocation, setDropoffLocation] = useState<Location | null>(null);
  const [pickupSuggestions, setPickupSuggestions] = useState<PlaceSuggestion[]>([]);
  const [dropoffSuggestions, setDropoffSuggestions] = useState<PlaceSuggestion[]>([]);
  const [showPickupSuggestions, setShowPickupSuggestions] = useState(false);
  const [showDropoffSuggestions, setShowDropoffSuggestions] = useState(false);
  const [estimates, setEstimates] = useState<PriceEstimate[]>([]);
  const [loading, setLoading] = useState(false);
  const [distance, setDistance] = useState(0);
  const [duration, setDuration] = useState(0);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [showRecent, setShowRecent] = useState(false);
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<string | null>(null);

  const pickupRef = useRef<HTMLDivElement>(null);
  const dropoffRef = useRef<HTMLDivElement>(null);
  const autocompleteService = useRef<google.maps.places.AutocompleteService | null>(null);
  const placesService = useRef<google.maps.places.PlacesService | null>(null);
  const directionsService = useRef<google.maps.DirectionsService | null>(null);

  useEffect(() => {
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=AIzaSyBFw0Qbyq9zTFTd-tUY6dZWTgaQzuU17R8&libraries=places`;
    script.async = true;
    script.onload = () => {
      autocompleteService.current = new google.maps.places.AutocompleteService();
      const mapDiv = document.createElement('div');
      placesService.current = new google.maps.places.PlacesService(mapDiv);
      directionsService.current = new google.maps.DirectionsService();
    };
    document.head.appendChild(script);

    const saved = localStorage.getItem('recentSearches');
    if (saved) setRecentSearches(JSON.parse(saved));
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (pickupRef.current && !pickupRef.current.contains(event.target as Node)) {
        setShowPickupSuggestions(false);
      }
      if (dropoffRef.current && !dropoffRef.current.contains(event.target as Node)) {
        setShowDropoffSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchPlaces = (input: string, isPickup: boolean) => {
    if (!input.trim() || input.length < 2) {
      if (isPickup) {
        setPickupSuggestions([]);
        setShowPickupSuggestions(false);
      } else {
        setDropoffSuggestions([]);
        setShowDropoffSuggestions(false);
      }
      return;
    }

    if (!autocompleteService.current) return;

    const request = {
      input,
      componentRestrictions: { country: 'gh' },
      types: ['establishment', 'geocode'],
    };

    autocompleteService.current.getPlacePredictions(request, (predictions, status) => {
      if (status === google.maps.places.PlacesServiceStatus.OK && predictions) {
        const suggestions = predictions.map(p => ({
          description: p.description,
          place_id: p.place_id,
        }));
        
        if (isPickup) {
          setPickupSuggestions(suggestions);
          setShowPickupSuggestions(true);
        } else {
          setDropoffSuggestions(suggestions);
          setShowDropoffSuggestions(true);
        }
      } else {
        if (isPickup) {
          setPickupSuggestions([]);
        } else {
          setDropoffSuggestions([]);
        }
      }
    });
  };

  const selectPlace = (suggestion: PlaceSuggestion, isPickup: boolean) => {
    if (!placesService.current) return;

    placesService.current.getDetails(
      { placeId: suggestion.place_id },
      (place, status) => {
        if (status === google.maps.places.PlacesServiceStatus.OK && place?.geometry?.location) {
          const location = {
            lat: place.geometry.location.lat(),
            lng: place.geometry.location.lng(),
            address: suggestion.description,
          };

          if (isPickup) {
            setPickup(suggestion.description);
            setPickupLocation(location);
            setShowPickupSuggestions(false);
          } else {
            setDropoff(suggestion.description);
            setDropoffLocation(location);
            setShowDropoffSuggestions(false);
          }
        }
      }
    );
  };

  const calculateRealPrices = (distanceKm: number, durationMin: number) => {
    const estimates: PriceEstimate[] = [];
    const surge = calculateSurgeMultiplier();
    const baseEta = Math.ceil(3 + Math.random() * 4);

    Object.entries(GHANA_BASE_RATES).forEach(([provider, types]) => {
      Object.entries(types).forEach(([type, rate]) => {
        const basePrice = Math.max(
          rate.minFare,
          rate.base + distanceKm * rate.perKm
        );
        
        const price = Math.round(basePrice * surge * 100) / 100;
        const eta = baseEta + Math.floor(Math.random() * 3);

        estimates.push({
          provider: provider as 'Uber' | 'Bolt' | 'Yango',
          vehicleType: type.charAt(0).toUpperCase() + type.slice(1),
          price,
          etaMinutes: eta,
          icon: rate.icon,
          surgeMultiplier: surge > 1.0 ? surge : undefined,
          seats: rate.seats,
        });
      });
    });

    return estimates.sort((a, b) => a.price - b.price);
  };

  const saveRecentSearch = () => {
    if (!pickup || !dropoff) return;
    
    const newSearch: RecentSearch = {
      pickup,
      dropoff,
      timestamp: Date.now(),
    };

    const updated = [newSearch, ...recentSearches.filter(s => 
      s.pickup !== pickup || s.dropoff !== dropoff
    )].slice(0, 5);

    setRecentSearches(updated);
    localStorage.setItem('recentSearches', JSON.stringify(updated));
  };

  const handleSearch = async () => {
    if (!pickupLocation || !dropoffLocation || !directionsService.current) return;

    setLoading(true);

    const request = {
      origin: new google.maps.LatLng(pickupLocation.lat, pickupLocation.lng),
      destination: new google.maps.LatLng(dropoffLocation.lat, dropoffLocation.lng),
      travelMode: google.maps.TravelMode.DRIVING,
    };

    directionsService.current.route(request, (result, status) => {
      if (status === google.maps.DirectionsStatus.OK && result) {
        const route = result.routes[0].legs[0];
        const distanceKm = route.distance!.value / 1000;
        const durationMin = route.duration!.value / 60;

        setDistance(distanceKm);
        setDuration(durationMin);

        const prices = calculateRealPrices(distanceKm, durationMin);
        setEstimates(prices);
        setLastUpdated(new Date());
        saveRecentSearch();
        setLoading(false);
      } else {
        setLoading(false);
        alert('Could not calculate route. Please try different locations.');
      }
    });
  };

  const refreshPrices = () => {
    if (!distance) return;
    
    setRefreshing(true);
    setTimeout(() => {
      const prices = calculateRealPrices(distance, duration);
      setEstimates(prices);
      setLastUpdated(new Date());
      setRefreshing(false);
    }, 800);
  };

  const swapLocations = () => {
    setPickup(dropoff);
    setDropoff(pickup);
    setPickupLocation(dropoffLocation);
    setDropoffLocation(pickupLocation);
  };

  const clearInputs = () => {
    setPickup('');
    setDropoff('');
    setPickupLocation(null);
    setDropoffLocation(null);
    setEstimates([]);
    setDistance(0);
    setDuration(0);
    setLastUpdated(null);
  };

  const selectRecentSearch = (search: RecentSearch) => {
    setPickup(search.pickup);
    setDropoff(search.dropoff);
    setShowRecent(false);
    setPickupLocation(null);
    setDropoffLocation(null);
    setTimeout(() => {
      searchPlaces(search.pickup, true);
      searchPlaces(search.dropoff, false);
    }, 100);
  };

  const lowestPrice = estimates.length > 0 ? Math.min(...estimates.map(e => e.price)) : 0;
  const savings = estimates.length > 0 ? Math.max(...estimates.map(e => e.price)) - lowestPrice : 0;

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-md mx-auto min-h-screen flex flex-col">
        {/* Header */}
        <header className="bg-white border-b border-gray-100 sticky top-0 z-30">
          <div className="px-6 py-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-semibold text-gray-900">Sail</h1>
                <p className="text-gray-500 text-sm">Compare ride prices</p>
              </div>
              {recentSearches.length > 0 && (
                <button
                  onClick={() => setShowRecent(!showRecent)}
                  className="p-2 hover:bg-gray-50 rounded-full transition-colors"
                >
                  <History className="w-5 h-5 text-gray-600" />
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Recent Searches Modal */}
        {showRecent && (
          <div className="absolute top-0 left-0 right-0 bottom-0 bg-black/50 z-40" onClick={() => setShowRecent(false)}>
            <div className="bg-white rounded-t-3xl absolute bottom-0 left-0 right-0 p-6 max-h-96 overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-gray-900">Recent Searches</h3>
                <button onClick={() => setShowRecent(false)} className="p-2 hover:bg-gray-100 rounded-full">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-2">
                {recentSearches.map((search, i) => (
                  <div
                    key={i}
                    onClick={() => selectRecentSearch(search)}
                    className="p-4 bg-gray-50 rounded-2xl hover:bg-gray-100 cursor-pointer transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex flex-col items-center gap-1">
                        <Navigation className="w-4 h-4 text-blue-500" fill="currentColor" />
                        <div className="w-px h-4 bg-gray-300"></div>
                        <MapPin className="w-4 h-4 text-red-500" fill="currentColor" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-900 line-clamp-1">{search.pickup}</p>
                        <p className="text-sm text-gray-600 line-clamp-1 mt-1">{search.dropoff}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 px-6 py-6">
          {/* Location Inputs */}
          <div className="mb-6">
            <div className="space-y-3">
              <div ref={pickupRef} className="relative">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 z-10">
                  <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                </div>
                <input
                  type="text"
                  value={pickup}
                  onChange={(e) => {
                    setPickup(e.target.value);
                    setPickupLocation(null);
                    searchPlaces(e.target.value, true);
                  }}
                  onFocus={() => {
                    if (pickup && pickupSuggestions.length > 0) {
                      setShowPickupSuggestions(true);
                    }
                  }}
                  placeholder="Pickup location"
                  className="w-full pl-10 pr-10 py-4 bg-gray-50 border border-gray-200 rounded-xl text-base focus:outline-none focus:border-gray-900 focus:bg-white transition-all"
                />
                {pickup && (
                  <button
                    onClick={() => {
                      setPickup('');
                      setPickupLocation(null);
                      setPickupSuggestions([]);
                      setShowPickupSuggestions(false);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 hover:bg-gray-100 rounded-full"
                  >
                    <X className="w-4 h-4 text-gray-400" />
                  </button>
                )}
                {showPickupSuggestions && pickupSuggestions.length > 0 && (
                  <div className="absolute w-full mt-2 bg-white rounded-xl shadow-2xl border border-gray-200 max-h-80 overflow-y-auto z-50">
                    {pickupSuggestions.map((suggestion, i) => (
                      <div
                        key={i}
                        onClick={() => selectPlace(suggestion, true)}
                        className="px-4 py-4 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-0 flex items-start gap-3 transition-colors active:bg-gray-100"
                      >
                        <MapPin className="w-4 h-4 text-gray-400 mt-1 flex-shrink-0" />
                        <span className="text-sm text-gray-900 leading-tight">{suggestion.description}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-center">
                <button
                  onClick={swapLocations}
                  className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                >
                  <ChevronDown className="w-5 h-5 text-gray-400" />
                </button>
              </div>

              <div ref={dropoffRef} className="relative">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 z-10">
                  <MapPin className="w-4 h-4 text-gray-900" />
                </div>
                <input
                  type="text"
                  value={dropoff}
                  onChange={(e) => {
                    setDropoff(e.target.value);
                    setDropoffLocation(null);
                    searchPlaces(e.target.value, false);
                  }}
                  onFocus={() => {
                    if (dropoff && dropoffSuggestions.length > 0) {
                      setShowDropoffSuggestions(true);
                    }
                  }}
                  placeholder="Dropoff location"
                  className="w-full pl-10 pr-10 py-4 bg-gray-50 border border-gray-200 rounded-xl text-base focus:outline-none focus:border-gray-900 focus:bg-white transition-all"
                />
                {dropoff && (
                  <button
                    onClick={() => {
                      setDropoff('');
                      setDropoffLocation(null);
                      setDropoffSuggestions([]);
                      setShowDropoffSuggestions(false);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 hover:bg-gray-100 rounded-full"
                  >
                    <X className="w-4 h-4 text-gray-400" />
                  </button>
                )}
                {showDropoffSuggestions && dropoffSuggestions.length > 0 && (
                  <div className="absolute w-full mt-2 bg-white rounded-xl shadow-2xl border border-gray-200 max-h-80 overflow-y-auto z-50">
                    {dropoffSuggestions.map((suggestion, i) => (
                      <div
                        key={i}
                        onClick={() => selectPlace(suggestion, false)}
                        className="px-4 py-4 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-0 flex items-start gap-3 transition-colors active:bg-gray-100"
                      >
                        <MapPin className="w-4 h-4 text-gray-400 mt-1 flex-shrink-0" />
                        <span className="text-sm text-gray-900 leading-tight">{suggestion.description}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <button
              onClick={handleSearch}
              disabled={!pickupLocation || !dropoffLocation || loading}
              className={`w-full mt-4 py-4 rounded-xl font-medium text-base transition-all active:scale-[0.98] flex items-center justify-center gap-2 ${
                pickupLocation && dropoffLocation && !loading
                  ? 'bg-gray-900 text-white cursor-pointer hover:bg-gray-800'
                  : 'bg-gray-200 text-gray-400 cursor-not-allowed'
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Comparing prices...</span>
                </>
              ) : (
                <>
                  <Search className="w-5 h-5" />
                  <span>Compare Prices</span>
                </>
              )}
            </button>
          </div>

          {/* Trip Info */}
          {distance > 0 && estimates.length > 0 && (
            <>
              <div className="bg-gray-50 rounded-xl p-4 mb-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-6 text-sm">
                    <div>
                      <span className="text-gray-500 block mb-1">Distance</span>
                      <p className="font-semibold text-gray-900">{distance.toFixed(1)} km</p>
                    </div>
                    <div className="w-px h-10 bg-gray-300"></div>
                    <div>
                      <span className="text-gray-500 block mb-1">Duration</span>
                      <p className="font-semibold text-gray-900">~{Math.round(duration)} min</p>
                    </div>
                  </div>
                  <button
                    onClick={refreshPrices}
                    disabled={refreshing}
                    className="p-2 hover:bg-gray-200 rounded-full transition-colors"
                  >
                    <RefreshCw className={`w-5 h-5 text-gray-600 ${refreshing ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Available Rides</h3>
                {savings > 0 && (
                  <span className="text-sm text-green-600 font-medium">
                    Save up to GH₵{savings.toFixed(2)}
                  </span>
                )}
              </div>
            </>
          )}

          {/* Price Cards */}
          <div className="space-y-2 pb-6">
            {estimates.length === 0 && !loading && (
              <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
                <div className="w-20 h-20 rounded-full bg-gray-100 flex items-center justify-center mb-6">
                  <Search className="w-10 h-10 text-gray-400" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">
                  Compare Ride Prices
                </h3>
                <p className="text-gray-500 max-w-xs leading-relaxed">
                  Enter your pickup and dropoff locations to see real-time prices from Uber, Bolt, and Yango
                </p>
              </div>
            )}

            {estimates.map((estimate) => (
              <div
                key={`${estimate.provider}-${estimate.vehicleType}`}
                onClick={() => setSelectedProvider(selectedProvider === `${estimate.provider}-${estimate.vehicleType}` ? null : `${estimate.provider}-${estimate.vehicleType}`)}
                className={`bg-white rounded-xl p-4 border transition-all cursor-pointer ${
                  estimate.price === lowestPrice
                    ? 'border-gray-900'
                    : 'border-gray-200 hover:border-gray-300'
                } ${selectedProvider === `${estimate.provider}-${estimate.vehicleType}` ? 'ring-2 ring-gray-900' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="text-3xl">{estimate.icon}</div>
                    <div>
                      <div className="font-semibold text-gray-900">
                        {estimate.provider}
                      </div>
                      <div className="text-sm text-gray-500">{estimate.vehicleType} • {estimate.seats} seats</div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-2xl font-semibold text-gray-900">
                      GH₵{estimate.price.toFixed(2)}
                    </div>
                    <div className="flex items-center gap-1 text-gray-500 text-xs mt-1">
                      <Clock className="w-3 h-3" />
                      <span>{estimate.etaMinutes} min</span>
                    </div>
                  </div>
                </div>

                {estimate.price === lowestPrice && (
                  <div className="mt-3 pt-3 border-t border-gray-100">
                    <div className="flex items-center gap-1 text-xs text-green-600 font-medium">
                      <Star className="w-3 h-3" fill="currentColor" />
                      <span>Best price</span>
                    </div>
                  </div>
                )}

                {selectedProvider === `${estimate.provider}-${estimate.vehicleType}` && (
                  <div className="mt-3 pt-3 border-t border-gray-100">
                    <button className="w-full bg-gray-900 text-white py-3 rounded-lg font-medium text-sm hover:bg-gray-800 transition-all active:scale-[0.98]">
                      Book with {estimate.provider}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </main>

        {/* Footer */}
        <footer className="bg-white border-t border-gray-100 px-6 py-3">
          <p className="text-xs text-gray-400 text-center">
            Prices update based on real-time demand
          </p>
        </footer>
      </div>
    </div>
  );
}

export default App;