// features/onboarding/ncr.ts
// The 16 cities and one municipality of Metro Manila, the only region the product covers.
// `center` is the city hall or OpenStreetMap's centre for the place: a pin position for the
// onboarding map, never a claim about a business's address.

export interface LatLon {
  lat: number;
  lon: number;
}

export const NCR_PROVINCE = 'Metro Manila';
export const NCR_CENTER: LatLon = { lat: 14.565, lon: 121.025 };

export const NCR_LOCALITIES: { name: string; center: LatLon }[] = [
  { name: 'Caloocan', center: { lat: 14.6489, lon: 120.9906 } },
  { name: 'Las Piñas', center: { lat: 14.4809, lon: 120.9818 } },
  { name: 'Makati', center: { lat: 14.5567, lon: 121.0214 } },
  { name: 'Malabon', center: { lat: 14.6577, lon: 120.9509 } },
  { name: 'Mandaluyong', center: { lat: 14.5777, lon: 121.0337 } },
  { name: 'Manila', center: { lat: 14.5893, lon: 120.9816 } },
  { name: 'Marikina', center: { lat: 14.633, lon: 121.0989 } },
  { name: 'Muntinlupa', center: { lat: 14.3951, lon: 121.0442 } },
  { name: 'Navotas', center: { lat: 14.6582, lon: 120.9478 } },
  { name: 'Parañaque', center: { lat: 14.5008, lon: 120.9915 } },
  { name: 'Pasay', center: { lat: 14.5437, lon: 120.9947 } },
  { name: 'Pasig', center: { lat: 14.5598, lon: 121.0816 } },
  { name: 'Pateros', center: { lat: 14.5448, lon: 121.0671 } },
  { name: 'Quezon City', center: { lat: 14.6464, lon: 121.05 } },
  { name: 'San Juan', center: { lat: 14.6044, lon: 121.0299 } },
  { name: 'Taguig', center: { lat: 14.5289, lon: 121.0699 } },
  { name: 'Valenzuela', center: { lat: 14.6927, lon: 120.9681 } },
];

export const NCR_CITIES = NCR_LOCALITIES.map((l) => l.name);
