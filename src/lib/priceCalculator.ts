export interface PriceEstimate {
  provider: 'Uber' | 'Bolt' | 'Yango';
  vehicleType: string;
  price: number;
  etaMinutes: number;
  color: string;
  icon: string;
}

const BASE_RATES = {
  Uber: {
    economy: { base: 150, perKm: 85, color: '#000000', icon: '🚗' },
    comfort: { base: 200, perKm: 110, color: '#000000', icon: '🚙' },
    xl: { base: 250, perKm: 130, color: '#000000', icon: '🚐' },
  },
  Bolt: {
    economy: { base: 120, perKm: 75, color: '#34D186', icon: '🚗' },
    comfort: { base: 180, perKm: 95, color: '#34D186', icon: '🚙' },
    xl: { base: 230, perKm: 115, color: '#34D186', icon: '🚐' },
  },
  Yango: {
    economy: { base: 100, perKm: 70, color: '#FFD100', icon: '🚗' },
    comfort: { base: 160, perKm: 90, color: '#FFD100', icon: '🚙' },
    business: { base: 220, perKm: 120, color: '#FFD100', icon: '🚙' },
  },
};

export function calculatePrices(distanceKm: number): PriceEstimate[] {
  const estimates: PriceEstimate[] = [];
  const baseEta = Math.ceil(3 + Math.random() * 4);

  Object.entries(BASE_RATES).forEach(([provider, types]) => {
    Object.entries(types).forEach(([type, rate]) => {
      const rawPrice = rate.base + distanceKm * rate.perKm;
      const variance = 0.85 + Math.random() * 0.3;
      const price = Math.round(rawPrice * variance);
      const eta = baseEta + Math.floor(Math.random() * 3);

      estimates.push({
        provider: provider as 'Uber' | 'Bolt' | 'Yango',
        vehicleType: type.charAt(0).toUpperCase() + type.slice(1),
        price,
        etaMinutes: eta,
        color: rate.color,
        icon: rate.icon,
      });
    });
  });

  return estimates.sort((a, b) => a.price - b.price);
}

export function calculateDistance(
  pickup: string,
  dropoff: string
): number {
  const hash = (pickup + dropoff).split('').reduce((acc, char) => {
    return acc + char.charCodeAt(0);
  }, 0);

  return 2 + (hash % 30) + Math.random() * 5;
}
