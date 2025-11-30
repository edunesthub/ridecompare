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
    // Clear locations so they need to be reselected
    setPickupLocation(null);
    setDropoffLocation(null);
    // Trigger search for both locations
    setTimeout(() => {
      searchPlaces(search.pickup, true);
      searchPlaces(search.dropoff, false);
    }, 100);
  };

  const lowestPrice = estimates.length > 0 ? Math.min(...estimates.map(e => e.price)) : 0;
  const savings = estimates.length > 0 ? Math.max(...estimates.map(e => e.price)) - lowestPrice : 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50">
      <div className="max-w-md mx-auto min-h-screen flex flex-col relative">
        {/* Header */}
        <header className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg sticky top-0 z-30">
          <div className="px-6 py-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold">Sail 🇬🇭</h1>
                <p className="text-indigo-100 text-sm mt-1">Compare. Save. Ride.</p>
              </div>
              {recentSearches.length > 0 && (
                <button
                  onClick={() => setShowRecent(!showRecent)}
                  className="p-2 hover:bg-white/20 rounded-full transition-colors"
                >
                  <History className="w-6 h-6" />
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
          <div className="bg-white rounded-3xl shadow-xl p-6 mb-6 relative">
            {pickup && dropoff && !pickupLocation && !dropoffLocation && (
              <div className="mb-4 bg-blue-50 border border-blue-200 rounded-xl p-3">
                <p className="text-sm text-blue-900 flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  <span>Select locations from the suggestions below</span>
                </p>
              </div>
            )}
            <div className="space-y-4">
              <div ref={pickupRef} className="relative">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 z-10">
                  <Navigation className="w-5 h-5 text-blue-500" fill="currentColor" />
                </div>
                <input
                  type="text"
                  value={pickup}
                  onChange={(e) => {
                    setPickup(e.target.value);
                    setPickupLocation(null); // Clear location when typing
                    searchPlaces(e.target.value, true);
                  }}
                  onFocus={() => {
                    if (pickup && pickupSuggestions.length > 0) {
                      setShowPickupSuggestions(true);
                    }
                  }}
                  placeholder="Pickup location"
                  className="w-full pl-12 pr-10 py-4 bg-gray-50 border-2 border-gray-200 rounded-xl text-base focus:outline-none focus:border-indigo-500 focus:bg-white transition-all"
                />
                {pickup && (
                  <button
                    onClick={() => {
                      setPickup('');
                      setPickupLocation(null);
                      setPickupSuggestions([]);
                      setShowPickupSuggestions(false);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-200 rounded-full"
                  >
                    <X className="w-4 h-4 text-gray-400" />
                  </button>
                )}
                {showPickupSuggestions && pickupSuggestions.length > 0 && (
                  <div className="absolute w-full mt-2 bg-white rounded-xl shadow-2xl border border-gray-200 max-h-64 overflow-y-auto z-20 animate-slide-up">
                    {pickupSuggestions.map((suggestion, i) => (
                      <div
                        key={i}
                        onClick={() => selectPlace(suggestion, true)}
                        className="px-4 py-3 hover:bg-indigo-50 cursor-pointer border-b border-gray-100 last:border-0 flex items-start gap-3 transition-colors active:bg-indigo-100"
                      >
                        <MapPin className="w-4 h-4 text-gray-400 mt-1 flex-shrink-0" />
                        <span className="text-sm text-gray-900 leading-tight">{suggestion.description}</span>
                      </div>
                    ))}
                  </div>
                )}
                {pickup && pickupLocation && (
                  <div className="absolute -bottom-2 left-4 right-4">
                    <div className="bg-green-500 text-white text-xs px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                      <div className="w-1.5 h-1.5 bg-white rounded-full"></div>
                      <span>Location selected</span>
                    </div>
                  </div>
                )}
              </div>

              <button
                onClick={swapLocations}
                className="absolute right-10 top-1/2 -translate-y-1/2 p-2 bg-indigo-100 hover:bg-indigo-200 rounded-full transition-colors z-10"
              >
                <ChevronDown className="w-5 h-5 text-indigo-600 transform rotate-180" />
              </button>

              <div ref={dropoffRef} className="relative">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 z-10">
                  <MapPin className="w-5 h-5 text-red-500" fill="currentColor" />
                </div>
                <input
                  type="text"
                  value={dropoff}
                  onChange={(e) => {
                    setDropoff(e.target.value);
                    setDropoffLocation(null); // Clear location when typing
                    searchPlaces(e.target.value, false);
                  }}
                  onFocus={() => {
                    if (dropoff && dropoffSuggestions.length > 0) {
                      setShowDropoffSuggestions(true);
                    }
                  }}
                  placeholder="Dropoff location"
                  className="w-full pl-12 pr-10 py-4 bg-gray-50 border-2 border-gray-200 rounded-xl text-base focus:outline-none focus:border-indigo-500 focus:bg-white transition-all"
                />
                {dropoff && (
                  <button
                    onClick={() => {
                      setDropoff('');
                      setDropoffLocation(null);
                      setDropoffSuggestions([]);
                      setShowDropoffSuggestions(false);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-200 rounded-full"
                  >
                    <X className="w-4 h-4 text-gray-400" />
                  </button>
                )}
                {showDropoffSuggestions && dropoffSuggestions.length > 0 && (
                  <div className="absolute w-full mt-2 bg-white rounded-xl shadow-2xl border border-gray-200 max-h-64 overflow-y-auto z-20 animate-slide-up">
                    {dropoffSuggestions.map((suggestion, i) => (
                      <div
                        key={i}
                        onClick={() => selectPlace(suggestion, false)}
                        className="px-4 py-3 hover:bg-indigo-50 cursor-pointer border-b border-gray-100 last:border-0 flex items-start gap-3 transition-colors active:bg-indigo-100"
                      >
                        <MapPin className="w-4 h-4 text-gray-400 mt-1 flex-shrink-0" />
                        <span className="text-sm text-gray-900 leading-tight">{suggestion.description}</span>
                      </div>
                    ))}
                  </div>
                )}
                {dropoff && dropoffLocation && (
                  <div className="absolute -bottom-2 left-4 right-4">
                    <div className="bg-green-500 text-white text-xs px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                      <div className="w-1.5 h-1.5 bg-white rounded-full"></div>
                      <span>Location selected</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <button
              onClick={handleSearch}
              disabled={!pickupLocation || !dropoffLocation || loading}
              className={`w-full mt-6 py-4 rounded-xl font-semibold text-base shadow-lg hover:shadow-xl transition-all active:scale-[0.98] flex items-center justify-center gap-2 ${
                pickupLocation && dropoffLocation && !loading
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white cursor-pointer'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Finding best prices...</span>
                </>
              ) : (
                <>
                  <Search className="w-5 h-5" />
                  <span>
                    {!pickupLocation && !dropoffLocation
                      ? 'Select pickup & dropoff'
                      : !pickupLocation
                      ? 'Select pickup location'
                      : !dropoffLocation
                      ? 'Select dropoff location'
                      : 'Compare Prices'}
                  </span>
                </>
              )}
            </button>
          </div>

          {/* Trip Info */}
          {distance > 0 && estimates.length > 0 && (
            <>
              <div className="bg-white rounded-2xl shadow-lg p-4 mb-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-4 text-sm">
                      <div>
                        <span className="text-gray-600">Distance</span>
                        <p className="font-bold text-gray-900">{distance.toFixed(1)} km</p>
                      </div>
                      <div className="w-px h-10 bg-gray-200"></div>
                      <div>
                        <span className="text-gray-600">Duration</span>
                        <p className="font-bold text-gray-900">~{Math.round(duration)} min</p>
                      </div>
                      {savings > 0 && (
                        <>
                          <div className="w-px h-10 bg-gray-200"></div>
                          <div>
                            <span className="text-gray-600">Save up to</span>
                            <p className="font-bold text-green-600">GH₵{savings.toFixed(2)}</p>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={refreshPrices}
                    disabled={refreshing}
                    className="p-2 hover:bg-gray-100 rounded-full transition-colors flex-shrink-0"
                  >
                    <RefreshCw className={`w-5 h-5 text-indigo-600 ${refreshing ? 'animate-spin' : ''}`} />
                  </button>
                </div>
                {lastUpdated && (
                  <p className="text-xs text-gray-500 flex items-center gap-1">
                    <Zap className="w-3 h-3" />
                    Updated: {lastUpdated.toLocaleTimeString()}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-gray-900">Available Rides</h3>
                <button onClick={clearInputs} className="text-sm text-indigo-600 hover:text-indigo-700 font-medium">
                  Clear
                </button>
              </div>
            </>
          )}

          {/* Price Cards */}
          <div className="space-y-3 pb-6">
            {estimates.length === 0 && !loading && (
              <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
                <div className="relative mb-6">
                  <div className="absolute inset-0 bg-indigo-200 rounded-full blur-2xl opacity-30 animate-pulse"></div>
                  <div className="relative bg-gradient-to-br from-indigo-500 to-purple-600 p-8 rounded-full">
                    <Search className="w-16 h-16 text-white" />
                  </div>
                </div>
                <h3 className="text-2xl font-bold text-gray-900 mb-3">
                  Ready to Compare?
                </h3>
                <p className="text-gray-600 max-w-xs mb-6 leading-relaxed">
                  Start typing your pickup location to see suggestions from Google Maps
                </p>
                <div className="space-y-2 text-sm text-gray-700">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold">1</div>
                    <span>Type your pickup location</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold">2</div>
                    <span>Select from suggestions</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold">3</div>
                    <span>Do the same for dropoff</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center text-white font-bold">✓</div>
                    <span className="font-semibold">Compare prices!</span>
                  </div>
                </div>
                <div className="mt-6 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-900 flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-600" />
                  <span>Prices update based on demand</span>
                </div>
              </div>
            )}

            {estimates.map((estimate) => (
              <div
                key={`${estimate.provider}-${estimate.vehicleType}`}
                onClick={() => setSelectedProvider(selectedProvider === `${estimate.provider}-${estimate.vehicleType}` ? null : `${estimate.provider}-${estimate.vehicleType}`)}
                className={`relative bg-white rounded-2xl p-5 border-2 transition-all cursor-pointer hover:shadow-lg ${
                  estimate.price === lowestPrice
                    ? 'border-green-500 shadow-lg shadow-green-100 scale-[1.02]'
                    : 'border-gray-200 hover:border-indigo-300'
                } ${selectedProvider === `${estimate.provider}-${estimate.vehicleType}` ? 'ring-4 ring-indigo-100' : ''}`}
              >
                {estimate.price === lowestPrice && (
                  <div className="absolute -top-3 left-4 bg-gradient-to-r from-green-500 to-emerald-500 text-white text-xs font-bold px-4 py-1.5 rounded-full shadow-lg flex items-center gap-1">
                    <Star className="w-3 h-3" fill="currentColor" />
                    BEST PRICE
                  </div>
                )}

                {estimate.surgeMultiplier && (
                  <div className="absolute -top-3 right-4 bg-gradient-to-r from-orange-500 to-red-500 text-white text-xs font-bold px-3 py-1.5 rounded-full shadow-lg flex items-center gap-1">
                    <TrendingUp className="w-3 h-3" />
                    {estimate.surgeMultiplier}x
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="text-4xl">{estimate.icon}</div>
                    <div>
                      <div className="font-bold text-gray-900 text-lg">
                        {estimate.provider}
                      </div>
                      <div className="text-sm text-gray-600">{estimate.vehicleType}</div>
                      <div className="text-xs text-gray-500 mt-1">{estimate.seats} seats</div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-3xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                      GH₵{estimate.price.toFixed(2)}
                    </div>
                    <div className="flex items-center gap-1 text-gray-600 text-sm mt-2">
                      <Clock className="w-4 h-4" />
                      <span>{estimate.etaMinutes} min away</span>
                    </div>
                  </div>
                </div>

                {selectedProvider === `${estimate.provider}-${estimate.vehicleType}` && (
                  <div className="mt-4 pt-4 border-t border-gray-200">
                    <button className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white py-3 rounded-xl font-semibold text-sm hover:shadow-lg transition-all active:scale-[0.98]">
                      Book with {estimate.provider}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </main>

        {/* Footer */}
        <footer className="bg-white border-t border-gray-200 px-6 py-4">
          <p className="text-xs text-gray-500 text-center">
            Real-time estimates • Prices may vary based on demand and traffic
          </p>
        </footer>
      </div>
    </div>
  );
}

export default App;