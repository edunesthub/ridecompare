import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface RideSearch {
  id: string;
  pickup_location: string;
  dropoff_location: string;
  distance_km: number;
  created_at: string;
}

export interface PriceQuote {
  id: string;
  search_id: string;
  provider: string;
  vehicle_type: string;
  price: number;
  eta_minutes: number;
  created_at: string;
}
