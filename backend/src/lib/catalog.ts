// src/lib/catalog.ts
// What a business may pick for its industry, capabilities and service areas. Mirrors the
// frontend's onboarding lists (frontend/features/onboarding/format.ts and ncr.ts); if one
// changes, change the other. The server enforces these so a client can't save anything the
// onboarding screens would not have offered.

export const CAPABILITIES_BY_CATEGORY: Readonly<Record<string, readonly string[]>> = {
  'Construction': ['Steel fabrication', 'Welding', 'Metal supply', 'Installation', 'Roofing', 'Concrete works', 'Masonry', 'Carpentry', 'Painting & finishing', 'Scaffolding', 'Cement & aggregates supply', 'Hardware supply'],
  'Food Retail': ['Bulk grains supply', 'Fresh produce', 'Cold storage', 'Meat & poultry', 'Food processing', 'Packaging supply', 'Catering', 'Distribution'],
  'Printing & Packaging': ['Offset printing', 'Digital printing', 'Large format', 'Corrugated boxes', 'Labels & stickers', 'Bookbinding', 'Signage', 'Packaging design'],
  'Logistics and Warehousing': ['Trucking', 'Warehousing', 'Courier', 'Freight forwarding', 'Heavy equipment hauling', 'Cold chain', 'Last-mile delivery'],
  'Professional Services': ['Bookkeeping', 'Audit', 'Legal services', 'Architectural design', 'Structural engineering', 'Surveying', 'IT services', 'Permit processing'],
  'Electrical & Electronics': ['Electrical installation', 'Panel fabrication', 'Generator supply', 'Lighting supply', 'CCTV & security', 'Network cabling', 'Aircon installation', 'Equipment repair'],
};

export const CATEGORIES = Object.keys(CAPABILITIES_BY_CATEGORY);

export const CAPABILITY_MIN = 3;
export const CAPABILITY_MAX = 8;

/** The only region the product covers. */
export const NCR_CITIES: readonly string[] = ['Caloocan', 'Las Piñas', 'Makati', 'Malabon', 'Mandaluyong', 'Manila', 'Marikina', 'Muntinlupa', 'Navotas', 'Parañaque', 'Pasay', 'Pasig', 'Pateros', 'Quezon City', 'San Juan', 'Taguig', 'Valenzuela'];

function unknownList(values: readonly string[], allowed: readonly string[]): string {
  return values.filter((v) => !allowed.includes(v)).map((v) => `"${v}"`).join(', ');
}

/** Returns a message if the capabilities / service areas break the onboarding rules, else null.
 *  `city` is the business's base city, which must stay in its service areas. */
export function validateCapabilitiesAndAreas(input: {
  category: string;
  city: string;
  capabilities: readonly string[];
  serviceAreas: readonly string[];
}): string | null {
  const pool = CAPABILITIES_BY_CATEGORY[input.category];
  if (!pool) return `Unknown industry category "${input.category}"`;

  if (new Set(input.capabilities).size !== input.capabilities.length) return 'Capabilities must not repeat';
  const badCaps = unknownList(input.capabilities, pool);
  if (badCaps) return `Not a ${input.category} capability: ${badCaps}`;
  if (input.capabilities.length < CAPABILITY_MIN || input.capabilities.length > CAPABILITY_MAX) {
    return `Choose between ${CAPABILITY_MIN} and ${CAPABILITY_MAX} capabilities`;
  }

  if (new Set(input.serviceAreas).size !== input.serviceAreas.length) return 'Service areas must not repeat';
  const badAreas = unknownList(input.serviceAreas, NCR_CITIES);
  if (badAreas) return `Trustlink only covers Metro Manila cities. Not recognised: ${badAreas}`;
  if (!input.serviceAreas.includes(input.city)) return `Service areas must include your base city, ${input.city}`;
  return null;
}
