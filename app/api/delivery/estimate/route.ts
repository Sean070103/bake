import { NextResponse } from 'next/server'
import {
  STORE_ORIGIN,
  calculateDeliveryFeeForKm,
  getDeliveryZoneForKm,
} from '@/lib/bakery'

export const dynamic = 'force-dynamic'

type GeoPoint = {
  lat: number
  lng: number
  label: string
}

// Local coordinate fallback for Laguna, Quezon, Batangas, and Metro Manila areas
const LOCAL_LANDMARKS: Array<{ keywords: string[]; point: GeoPoint }> = [
  { keywords: ['kingsrow'], point: { lat: 14.0725, lng: 121.3228, label: 'Kingsrow Subdivision, San Pablo City' } },
  { keywords: ['sm san pablo', 'sm city san pablo', 'san rafael'], point: { lat: 14.0762, lng: 121.3095, label: 'Brgy. San Rafael / SM San Pablo' } },
  { keywords: ['san roque', 'san gabriel', 'san francisco'], point: { lat: 14.0655, lng: 121.3182, label: 'San Pablo City Proper' } },
  { keywords: ['del remedio'], point: { lat: 14.0542, lng: 121.3105, label: 'Brgy. Del Remedio, San Pablo City' } },
  { keywords: ['san lucas'], point: { lat: 14.0842, lng: 121.3358, label: 'Brgy. San Lucas, San Pablo City' } },
  { keywords: ['sampaloc lake', 'plaza san pablo', 'san pablo'], point: { lat: 14.0683, lng: 121.3256, label: 'San Pablo City, Laguna' } },
  { keywords: ['alaminos'], point: { lat: 14.0637, lng: 121.2464, label: 'Alaminos, Laguna' } },
  { keywords: ['calauan'], point: { lat: 14.1476, lng: 121.3156, label: 'Calauan, Laguna' } },
  { keywords: ['rizal, laguna', 'rizal laguna'], point: { lat: 14.1128, lng: 121.3961, label: 'Rizal, Laguna' } },
  { keywords: ['nagcarlan'], point: { lat: 14.1364, lng: 121.4139, label: 'Nagcarlan, Laguna' } },
  { keywords: ['dolores'], point: { lat: 14.0156, lng: 121.4017, label: 'Dolores, Quezon' } },
  { keywords: ['tiaong'], point: { lat: 13.9589, lng: 121.3247, label: 'Tiaong, Quezon' } },
  { keywords: ['liliw'], point: { lat: 14.1308, lng: 121.4367, label: 'Liliw, Laguna' } },
  { keywords: ['bay, laguna', 'bay laguna'], point: { lat: 14.1819, lng: 121.2856, label: 'Bay, Laguna' } },
  { keywords: ['los banos', 'los baños', 'uplb'], point: { lat: 14.1693, lng: 121.2442, label: 'Los Baños, Laguna' } },
  { keywords: ['victoria, laguna', 'victoria laguna'], point: { lat: 14.2275, lng: 121.3292, label: 'Victoria, Laguna' } },
  { keywords: ['pila, laguna', 'pila laguna'], point: { lat: 14.2336, lng: 121.3636, label: 'Pila, Laguna' } },
  { keywords: ['santa cruz', 'sta cruz', 'sta. cruz'], point: { lat: 14.2814, lng: 121.4161, label: 'Santa Cruz, Laguna' } },
  { keywords: ['sto. tomas', 'sto tomas', 'santo tomas'], point: { lat: 14.1079, lng: 121.1414, label: 'Santo Tomas, Batangas' } },
  { keywords: ['tanauan'], point: { lat: 14.0863, lng: 121.1498, label: 'Tanauan, Batangas' } },
  { keywords: ['calamba', 'sm calamba'], point: { lat: 14.2117, lng: 121.1653, label: 'Calamba, Laguna' } },
  { keywords: ['cabuyao'], point: { lat: 14.2725, lng: 121.1261, label: 'Cabuyao, Laguna' } },
  { keywords: ['santa rosa', 'sta rosa', 'sta. rosa', 'nuvali'], point: { lat: 14.3122, lng: 121.1114, label: 'Santa Rosa, Laguna' } },
  { keywords: ['binan', 'biñan'], point: { lat: 14.3426, lng: 121.0806, label: 'Biñan, Laguna' } },
  { keywords: ['san pedro'], point: { lat: 14.3595, lng: 121.0473, label: 'San Pedro, Laguna' } },
  { keywords: ['candelaria'], point: { lat: 13.9311, lng: 121.4233, label: 'Candelaria, Quezon' } },
  { keywords: ['lipa'], point: { lat: 13.9411, lng: 121.1631, label: 'Lipa City, Batangas' } },
  { keywords: ['sariaya'], point: { lat: 13.9622, lng: 121.5256, label: 'Sariaya, Quezon' } },
  { keywords: ['lucena'], point: { lat: 13.9372, lng: 121.6172, label: 'Lucena City, Quezon' } },
  { keywords: ['alabang', 'muntinlupa'], point: { lat: 14.4216, lng: 121.0389, label: 'Alabang, Muntinlupa' } },
  { keywords: ['las pinas', 'las piñas'], point: { lat: 14.4445, lng: 120.9939, label: 'Las Piñas, Metro Manila' } },
  { keywords: ['paranaque', 'parañaque'], point: { lat: 14.4793, lng: 121.0198, label: 'Parañaque, Metro Manila' } },
  { keywords: ['bgc', 'taguig'], point: { lat: 14.5508, lng: 121.0504, label: 'BGC / Taguig, Metro Manila' } },
  { keywords: ['makati'], point: { lat: 14.5547, lng: 121.0244, label: 'Makati, Metro Manila' } },
  { keywords: ['pasig'], point: { lat: 14.5764, lng: 121.0851, label: 'Pasig, Metro Manila' } },
  { keywords: ['mandaluyong'], point: { lat: 14.5794, lng: 121.0359, label: 'Mandaluyong, Metro Manila' } },
  { keywords: ['quezon city', 'katipunan', 'diliman'], point: { lat: 14.676, lng: 121.0437, label: 'Quezon City, Metro Manila' } },
  { keywords: ['manila'], point: { lat: 14.5995, lng: 120.9842, label: 'Manila, Metro Manila' } },
]

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

let cachedOrigin: GeoPoint | null = null

async function geocodeNominatim(query: string): Promise<GeoPoint | null> {
  try {
    const url = new URL('https://nominatim.openstreetmap.org/search')
    url.searchParams.set('format', 'json')
    url.searchParams.set('countrycodes', 'ph')
    url.searchParams.set('limit', '1')
    url.searchParams.set('q', query)

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3500)
    try {
      const response = await fetch(url.toString(), {
        headers: {
          'User-Agent': 'SoftBakesBySiestine/1.0 (bakery checkout estimator)',
          Accept: 'application/json',
        },
        signal: controller.signal,
        cache: 'no-store',
      })
      if (!response.ok) return null
      const rows = (await response.json()) as Array<{
        lat: string
        lon: string
        display_name: string
      }>
      if (!Array.isArray(rows) || rows.length === 0) return null
      const lat = Number(rows[0].lat)
      const lng = Number(rows[0].lon)
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
      return {
        lat,
        lng,
        label: rows[0].display_name.split(',').slice(0, 3).join(','),
      }
    } finally {
      clearTimeout(timer)
    }
  } catch {
    return null
  }
}

async function getStoreOrigin(): Promise<GeoPoint> {
  if (cachedOrigin) return cachedOrigin
  const geocoded = await geocodeNominatim('Kingsrow Subdivision, San Pablo City, Laguna, Philippines')
  cachedOrigin = geocoded ?? {
    lat: STORE_ORIGIN.lat,
    lng: STORE_ORIGIN.lng,
    label: STORE_ORIGIN.shortLabel,
  }
  return cachedOrigin
}

function stripAccents(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

function matchLocalLandmark(address: string): GeoPoint | null {
  const normalized = stripAccents(address).toLowerCase()
  for (const entry of LOCAL_LANDMARKS) {
    if (entry.keywords.some((kw) => normalized.includes(stripAccents(kw)))) {
      return entry.point
    }
  }
  return null
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { address?: string }
    const address = (body.address ?? '').trim()
    if (address.length < 3) {
      return NextResponse.json(
        { found: false, message: 'Enter a barangay, subdivision, or city to calculate distance.' },
        { status: 400 },
      )
    }

    const origin = await getStoreOrigin()
    let destination: GeoPoint | null = await geocodeNominatim(address)
    let source: 'map' | 'area-table' = 'map'

    if (!destination && !address.toLowerCase().includes('laguna')) {
      destination = await geocodeNominatim(`${address}, Laguna, Philippines`)
    }

    if (!destination) {
      destination = matchLocalLandmark(address)
      source = 'area-table'
    }

    if (!destination) {
      return NextResponse.json({
        found: false,
        origin: STORE_ORIGIN.address,
        message: 'Address not recognized automatically — select your estimated distance below.',
      })
    }

    const straightKm = haversineKm(origin.lat, origin.lng, destination.lat, destination.lng)
    // Apply 1.25x road factor, with a minimum 0.8 km for local San Pablo deliveries
    const roadKm = Math.max(0.8, Math.round(straightKm * 1.25 * 10) / 10)
    const zone = getDeliveryZoneForKm(roadKm)
    const fee = calculateDeliveryFeeForKm(roadKm)

    return NextResponse.json({
      found: true,
      origin: STORE_ORIGIN.address,
      matchedLocation: destination.label,
      distanceKm: roadKm,
      zoneId: zone.id,
      zoneLabel: zone.label,
      rangeLabel: zone.rangeLabel,
      fee,
      source,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to estimate delivery fee.'
    return NextResponse.json({ found: false, error: message }, { status: 500 })
  }
}
