/*
  # Ride Price Comparison Schema

  1. New Tables
    - `ride_searches`
      - `id` (uuid, primary key)
      - `pickup_location` (text) - pickup location name
      - `dropoff_location` (text) - dropoff location name
      - `distance_km` (numeric) - calculated distance in km
      - `created_at` (timestamptz) - when search was made

    - `price_quotes`
      - `id` (uuid, primary key)
      - `search_id` (uuid, foreign key to ride_searches)
      - `provider` (text) - ride provider name (Uber, Bolt, Yango)
      - `vehicle_type` (text) - vehicle category
      - `price` (numeric) - estimated price
      - `eta_minutes` (integer) - estimated time of arrival
      - `created_at` (timestamptz)

  2. Security
    - Tables are public read (no auth required for this app)
    - Anyone can insert searches and view quotes
*/

CREATE TABLE IF NOT EXISTS ride_searches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pickup_location text NOT NULL,
  dropoff_location text NOT NULL,
  distance_km numeric NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS price_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  search_id uuid REFERENCES ride_searches(id) ON DELETE CASCADE,
  provider text NOT NULL,
  vehicle_type text NOT NULL,
  price numeric NOT NULL,
  eta_minutes integer NOT NULL DEFAULT 5,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE ride_searches ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_quotes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view ride searches"
  ON ride_searches FOR SELECT
  USING (true);

CREATE POLICY "Anyone can create ride searches"
  ON ride_searches FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Anyone can view price quotes"
  ON price_quotes FOR SELECT
  USING (true);

CREATE POLICY "Anyone can create price quotes"
  ON price_quotes FOR INSERT
  WITH CHECK (true);