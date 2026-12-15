'use client'

import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Crosshair, ExternalLink, Layers, MapPin, Search } from 'lucide-react'
import { STORE_ORIGIN } from '@/lib/bakery'

export type PinnedLocation = {
  lat: number
  lng: number
  address?: string
  googleMapsUrl: string
}

type SearchCandidate = {
  label: string
  lat: number
  lng: number
}

type LocationMapPickerProps = {
  value: PinnedLocation | null
  onSelect: (location: PinnedLocation) => void
}

const PIN_ICON = L.divIcon({
  className: 'sb-map-pin-icon',
  html: `<div style="width:30px;height:30px;display:flex;align-items:center;justify-content:center;background:#31566a;color:#fffcf7;border:2.5px solid #fffcf7;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 4px 12px rgba(0,0,0,.32);"><span style="width:9px;height:9px;border-radius:50%;background:#fffcf7;transform:rotate(45deg);"></span></div>`,
  iconSize: [30, 30],
  iconAnchor: [15, 30],
})

const STORE_ICON = L.divIcon({
  className: 'sb-store-pin-icon',
  html: `<div style="padding:3px 7px;background:#fffcf7;color:#31566a;border:1.5px solid #31566a;border-radius:999px;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.18);">Soft Bakes</div>`,
  iconSize: [74, 22],
  iconAnchor: [37, 22],
})

export default function LocationMapPicker({ value, onSelect }: LocationMapPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markerRef = useRef<L.Marker | null>(null)
  const streetLayerRef = useRef<L.TileLayer | null>(null)
  const satelliteLayerRef = useRef<L.TileLayer | null>(null)

  const [searchText, setSearchText] = useState('')
  const [searching, setSearching] = useState(false)
  const [locating, setLocating] = useState(false)
  const [resolvingPin, setResolvingPin] = useState(false)
  const [candidates, setCandidates] = useState<SearchCandidate[]>([])
  const [mapNote, setMapNote] = useState<string | null>(null)
  const [mapView, setMapView] = useState<'street' | 'satellite'>('street')

  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect

  function buildGoogleMapsUrl(lat: number, lng: number): string {
    return `https://maps.google.com/?q=${lat.toFixed(5)},${lng.toFixed(5)}`
  }

  async function resolveAndEmit(lat: number, lng: number, knownAddress?: string) {
    const googleMapsUrl = buildGoogleMapsUrl(lat, lng)
    if (knownAddress) {
      onSelectRef.current({ lat, lng, address: knownAddress, googleMapsUrl })
      return
    }
    setResolvingPin(true)
    try {
      const res = await fetch(
        `/api/geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`,
        { cache: 'no-store' },
      )
      const data = (await res.json()) as { address?: string }
      onSelectRef.current({
        lat,
        lng,
        address: data.address || `Pinned home (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
        googleMapsUrl,
      })
    } catch {
      onSelectRef.current({
        lat,
        lng,
        address: `Pinned home (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
        googleMapsUrl,
      })
    } finally {
      setResolvingPin(false)
    }
  }

  function placeOrMovePin(lat: number, lng: number, fly = true) {
    const map = mapRef.current
    if (!map) return
    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng])
    } else {
      const marker = L.marker([lat, lng], { icon: PIN_ICON, draggable: true }).addTo(map)
      marker.on('dragend', () => {
        const pos = marker.getLatLng()
        void resolveAndEmit(pos.lat, pos.lng)
      })
      markerRef.current = marker
    }
    if (fly) {
      map.flyTo([lat, lng], Math.max(map.getZoom(), 16), { duration: 0.45 })
    }
  }

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const initialLat = value?.lat ?? STORE_ORIGIN.lat
    const initialLng = value?.lng ?? STORE_ORIGIN.lng
    const map = L.map(containerRef.current, {
      center: [initialLat, initialLng],
      zoom: value ? 16 : 14,
      zoomControl: true,
    })

    const streetLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map)

    const satelliteLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: '&copy; Esri',
        maxZoom: 19,
      },
    )

    streetLayerRef.current = streetLayer
    satelliteLayerRef.current = satelliteLayer

    L.marker([STORE_ORIGIN.lat, STORE_ORIGIN.lng], {
      icon: STORE_ICON,
      interactive: false,
    }).addTo(map)

    if (value) {
      const marker = L.marker([value.lat, value.lng], {
        icon: PIN_ICON,
        draggable: true,
      }).addTo(map)
      marker.on('dragend', () => {
        const pos = marker.getLatLng()
        void resolveAndEmit(pos.lat, pos.lng)
      })
      markerRef.current = marker
    }

    map.on('click', (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng
      setMapNote(null)
      placeOrMovePin(lat, lng, false)
      void resolveAndEmit(lat, lng)
    })

    mapRef.current = map
    const timer = setTimeout(() => {
      map.invalidateSize()
    }, 180)

    return () => {
      clearTimeout(timer)
      map.remove()
      mapRef.current = null
      markerRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const street = streetLayerRef.current
    const satellite = satelliteLayerRef.current
    if (!map || !street || !satellite) return
    if (mapView === 'satellite') {
      if (map.hasLayer(street)) map.removeLayer(street)
      if (!map.hasLayer(satellite)) satellite.addTo(map)
    } else {
      if (map.hasLayer(satellite)) map.removeLayer(satellite)
      if (!map.hasLayer(street)) street.addTo(map)
    }
  }, [mapView])

  async function handleMapSearch() {
    const q = searchText.trim()
    if (!q) return
    setSearching(true)
    setMapNote(null)
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`, { cache: 'no-store' })
      const data = (await res.json()) as { results?: SearchCandidate[] }
      const list = data.results ?? []
      setCandidates(list)
      if (list.length > 0) {
        const first = list[0]
        placeOrMovePin(first.lat, first.lng, true)
        await resolveAndEmit(first.lat, first.lng, first.label)
      } else {
        setMapNote('No exact match found — zoom/pan and click your home directly on the map.')
      }
    } catch {
      setMapNote('Search unavailable — tap anywhere on the map to pin your home.')
    } finally {
      setSearching(false)
    }
  }

  function handleUseMyLocation() {
    if (!navigator.geolocation) {
      setMapNote('Browser GPS unavailable — tap your home directly on the map.')
      return
    }
    setLocating(true)
    setMapNote(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        placeOrMovePin(pos.coords.latitude, pos.coords.longitude, true)
        void resolveAndEmit(pos.coords.latitude, pos.coords.longitude)
      },
      () => {
        setLocating(false)
        setMapNote('Location permission denied — pan & click your home directly on the map.')
      },
      { enableHighAccuracy: true, timeout: 8000 },
    )
  }

  function pickCandidate(candidate: SearchCandidate) {
    setCandidates([])
    setMapNote(null)
    placeOrMovePin(candidate.lat, candidate.lng, true)
    void resolveAndEmit(candidate.lat, candidate.lng, candidate.label)
  }

  return (
    <div className="sb-map-picker">
      <div className="sb-map-toolbar">
        <div className="sb-map-search-box">
          <Search aria-hidden="true" />
          <input
            type="text"
            placeholder="Search street, subd. or barangay..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void handleMapSearch()
              }
            }}
            aria-label="Search street or barangay on map"
          />
          <button
            type="button"
            className="sb-map-find-btn"
            disabled={searching || searchText.trim().length < 2}
            onClick={() => void handleMapSearch()}
          >
            {searching ? '...' : 'Find'}
          </button>
        </div>

        <button
          type="button"
          className="sb-map-tool-btn"
          onClick={handleUseMyLocation}
          disabled={locating}
          title="Pin my current GPS location"
        >
          <Crosshair aria-hidden="true" />
          {locating ? 'Locating...' : 'My GPS'}
        </button>

        <button
          type="button"
          className="sb-map-tool-btn"
          onClick={() => setMapView((v) => (v === 'street' ? 'satellite' : 'street'))}
          title="Switch between Street & Satellite map"
        >
          <Layers aria-hidden="true" />
          {mapView === 'street' ? 'Satellite' : 'Street'}
        </button>
      </div>

      {candidates.length > 1 && (
        <div className="sb-map-candidates">
          {candidates.slice(0, 3).map((c) => (
            <button
              key={`${c.lat}-${c.lng}-${c.label}`}
              type="button"
              onClick={() => pickCandidate(c)}
            >
              <MapPin aria-hidden="true" />
              <span>{c.label}</span>
            </button>
          ))}
        </div>
      )}

      <div className="sb-map-canvas" ref={containerRef} aria-label="Click your home on the map" />

      <div className="sb-map-footer">
        <small>
          {resolvingPin
            ? 'Finding street / barangay name...'
            : value
              ? `Pinned: ${value.lat.toFixed(5)}, ${value.lng.toFixed(5)} (drag or tap map to adjust)`
              : 'Tap anywhere on the map to pin your home'}
        </small>
        {value && (
          <a
            href={value.googleMapsUrl}
            target="_blank"
            rel="noreferrer"
            className="sb-map-gmaps-link"
          >
            Open in Google Maps <ExternalLink aria-hidden="true" />
          </a>
        )}
      </div>

      {mapNote && <small className="sb-map-note">{mapNote}</small>}
    </div>
  )
}
