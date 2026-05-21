// Requires Node.js 18+ (built-in fetch)
const fs = require('fs');
const path = require('path');

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

const REGIONS = [
  { name: 'Haapsalu',  bbox: '58.85,23.40,59.05,23.70' },
  { name: 'Harjumaa',  bbox: '59.20,24.20,59.60,25.20' },
  { name: 'Raplamaa',  bbox: '58.90,24.50,59.20,25.10' },
  { name: 'Pärnumaa',  bbox: '58.10,24.30,58.60,25.00' },
];

const AMENITY_TYPES = ['cafe', 'restaurant', 'bar', 'fast_food', 'bakery', 'pub'];

// Usage: node scripts/fetch.js [RegionName]
// Example: node scripts/fetch.js Haapsalu
const targetRegion = process.argv[2] || null;

function buildQuery(bbox) {
  const amenityRegex = AMENITY_TYPES.join('|');
  return `[out:json][timeout:90];
(
  node["amenity"~"${amenityRegex}"](${bbox});
  way["amenity"~"${amenityRegex}"](${bbox});
  relation["amenity"~"${amenityRegex}"](${bbox});
);
out center tags;`;
}

function parseElement(el, regionName) {
  const tags = el.tags || {};
  const lat = el.lat ?? el.center?.lat ?? null;
  const lon = el.lon ?? el.center?.lon ?? null;

  const street = tags['addr:street'] || '';
  const housenumber = tags['addr:housenumber'] || '';
  const address = [street, housenumber].filter(Boolean).join(' ');

  const phone = (
    tags['phone'] ||
    tags['contact:phone'] ||
    tags['phone:mobile'] ||
    ''
  ).trim();

  const website = (
    tags['website'] ||
    tags['contact:website'] ||
    tags['url'] ||
    ''
  ).trim();

  const city = (
    tags['addr:city'] ||
    tags['addr:town'] ||
    tags['addr:village'] ||
    ''
  ).trim();

  return {
    id: el.id,
    name: (tags['name'] || tags['name:et'] || '').trim(),
    region: regionName,
    amenity: tags['amenity'] || '',
    address,
    city,
    phone,
    website,
    opening_hours: tags['opening_hours'] || '',
    lat,
    lon,
  };
}

async function fetchRegion(region) {
  const query = buildQuery(region.bbox);
  let lastErr;

  for (const url of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'User-Agent': 'kohvikud-app/1.0',
          'Accept': 'application/json',
        },
        body: 'data=' + encodeURIComponent(query),
      });

      if (!res.ok) {
        lastErr = new Error(`HTTP ${res.status} (${url})`);
        continue;
      }

      const json = await res.json();
      return json.elements
        .map(el => parseElement(el, region.name))
        .filter(p => p.name.length > 0);
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr ?? new Error(`Kõik serverid ebaõnnestusid (${region.name})`);
}

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function loadExisting(outFile) {
  try {
    return JSON.parse(fs.readFileSync(outFile, 'utf-8'));
  } catch {
    return [];
  }
}

async function main() {
  const outDir = path.join(__dirname, '..', 'data');
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, 'cafes.json');

  const regionsToFetch = targetRegion
    ? REGIONS.filter(r => r.name.toLowerCase() === targetRegion.toLowerCase())
    : REGIONS;

  if (regionsToFetch.length === 0) {
    console.error(`Piirkonda ei leitud: "${targetRegion}"`);
    console.error(`Saadaval: ${REGIONS.map(r => r.name).join(', ')}`);
    process.exit(1);
  }

  // When fetching a subset, keep existing data for other regions
  let existing = loadExisting(outFile);
  if (targetRegion) {
    existing = existing.filter(
      p => p.region.toLowerCase() !== targetRegion.toLowerCase()
    );
    console.log(`Tõmban ainult: ${regionsToFetch.map(r => r.name).join(', ')}\n`);
  } else {
    existing = [];
    console.log('Fetching data from Overpass API...\n');
  }

  const newPlaces = [];
  let anySuccess = false;

  for (const region of regionsToFetch) {
    process.stdout.write(`  ${region.name}... `);
    try {
      const places = await fetchRegion(region);
      console.log(`${places.length} kohta`);
      newPlaces.push(...places);
      anySuccess = true;
    } catch (err) {
      console.log(`VIGA: ${err.message}`);
    }
    if (region !== regionsToFetch[regionsToFetch.length - 1]) await sleep(1500);
  }

  if (!anySuccess) {
    console.log('\nKõik päringud ebaõnnestusid — olemasolevad andmed jäävad muutmata.');
    process.exit(1);
  }

  const all = [...existing, ...newPlaces];
  fs.writeFileSync(outFile, JSON.stringify(all, null, 2), 'utf-8');

  console.log(`\nKokku: ${all.length} kohta`);
  console.log(`Salvestatud: data/cafes.json`);
}

main().catch(err => {
  console.error('Viga:', err.message);
  process.exit(1);
});
