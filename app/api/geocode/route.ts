import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

type QuickSpot = {
  label: string
  lat: number
  lng: number
}

const LOCAL_SPOTS: QuickSpot[] = [
  { label: '1359 Kingsrow Subdivision, San Pablo City, Laguna', lat: 14.0725, lng: 121.3228 },
  { label: 'Brgy. San Rafael, San Pablo City, Laguna', lat: 14.0631, lng: 121.3125 },
  { label: 'San Pablo City Proper / Plaza, Laguna', lat: 14.0684, lng: 121.3256 },
  { label: 'Brgy. Del Remedio, San Pablo City, Laguna', lat: 14.0792, lng: 121.3114 },
  { label: 'Sampaloc Lake / Lakeshore, San Pablo City, Laguna', lat: 14.0764, lng: 121.3312 },
  { label: 'SM City San Pablo, Brgy. San Rafael, Laguna', lat: 14.0578, lng: 121.3099 },
]

function formatNominatimAddress(data: {
  display_name?: string
  address?: Record<string, string | undefined>
}): string {
  const addr = data.address
  if (addr) {
    const streetPart = [addr.house_number, addr.road].filter(Boolean).join(' ')
    const areaPart =
      addr.neighbourhood || addr.suburb || addr.quarter || addr.village || addr.hamlet
    const cityPart = addr.city || addr.town || addr.municipality
    const provincePart = addr.state || addr.province
    const combined = [streetPart, areaPart, cityPart, provincePart].filter(Boolean).join(', ')
    if (combined) return combined
  }
  if (data.display_name) {
    return data.display_name.split(',').slice(0, 4).join(',').trim()
  }
  return ''
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const q = (searchParams.get('q') ?? '').trim()
  const latRaw = searchParams.get('lat')
  const lngRaw = searchParams.get('lng')

  // Reverse geocoding for a clicked map coordinate
  if (latRaw !== null && lngRaw !== null) {
    const lat = Number(latRaw)
    const lng = Number(lngRaw)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json({ error: 'Invalid coordinates.' }, { status: 400 })
    }

    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        lat,
      )}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'SoftBakesBySiestine/1.0 (https://softbakes.local)',
          'Accept-Language': 'en',
        },
        cache: 'no-store',
      })

      if (response.ok) {
        const data = (await response.json()) as {
          display_name?: string
          address?: Record<string, string | undefined>
        }
        const address = formatNominatimAddress(data)
        if (address) {
          return NextResponse.json({ address, lat, lng })
        }
      }
    } catch {
      // Fall back gracefully when offline or rate-limited
    }

    return NextResponse.json({
      address: `Pinned home (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
      lat,
      lng,
    })
  }

  // Forward search for street / barangay / subdivision
  if (q.length < 2) {
    return NextResponse.json({ results: LOCAL_SPOTS.slice(0, 4) })
  }

  const normalizedQuery = q.toLowerCase()
  const localMatches = LOCAL_SPOTS.filter((spot) =>
    spot.label.toLowerCase().includes(normalizedQuery),
  )

  try {
    const queryWithBias = /laguna|san pablo|philippines/i.test(q)
      ? q
      : `${q}, San Pablo City, Laguna, Philippines`
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=ph&limit=5&viewbox=121.22,14.15,121.43,13.98&addressdetails=1&q=${encodeURIComponent(
      queryWithBias,
    )}`
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'SoftBakesBySiestine/1.0 (https://softbakes.local)',
        'Accept-Language': 'en',
      },
      cache: 'no-store',
    })

    if (response.ok) {
      const rows = (await response.json()) as Array<{
        display_name?: string
        lat: string
        lon: string
        address?: Record<string, string | undefined>
      }>
      const results = rows
        .map((row) => ({
          label: formatNominatimAddress(row) || row.display_name || q,
          lat: Number(row.lat),
          lng: Number(row.lon),
        }))
        .filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng))

      if (results.length > 0) {
        return NextResponse.json({ results })
      }
    }
  } catch {
    // Fall back cleanly to local spots
  }

  return NextResponse.json({ results: localMatches })
}
