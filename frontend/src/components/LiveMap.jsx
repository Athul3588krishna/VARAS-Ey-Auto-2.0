import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const AUTO_SVG = `<svg viewBox="0 0 64 42" fill="none" xmlns="http://www.w3.org/2000/svg" style="width:42px;height:28px;filter:drop-shadow(0 4px 8px rgba(0,0,0,0.45))">
  <polygon points="56,22 64,17 64,29" fill="rgba(253, 224, 71, 0.55)" />
  <path d="M14 14C14 8.5 18.5 5 25 5H42C47 5 51 9 52 15H14V14Z" fill="#0f172a" stroke="#f59e0b" stroke-width="1.6" />
  <path d="M40 7.5H43.5C46.5 7.5 48.8 10 49.5 14H40V7.5Z" fill="#93c5fd" opacity="0.85" />
  <path d="M10 15H52C54.5 15 56 17 56 20V28C56 30.2 54.2 32 52 32H12C9.8 32 8 30.2 8 28V18C8 16.3 9.3 15 10 15Z" fill="#f59e0b" />
  <rect x="17" y="16" width="16" height="10" rx="2" fill="#1e293b" />
  <circle cx="55.5" cy="22" r="2.2" fill="#fef08a" />
  <circle cx="17" cy="33" r="5.5" fill="#111827" stroke="#e5e7eb" stroke-width="1.8" />
  <circle cx="17" cy="33" r="1.8" fill="#f59e0b" />
  <circle cx="47" cy="33" r="5.5" fill="#111827" stroke="#e5e7eb" stroke-width="1.8" />
  <circle cx="47" cy="33" r="1.8" fill="#f59e0b" />
</svg>`

function LiveMap({
  liveLocation,
  pickupCoords,
  destinationCoords,
  routeCoordinates,
  activeRide,
  drivers = [],
  height = '300px',
  animateAuto = false,
  autoLabel = '',
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const layerGroupRef = useRef(null)

  const centerLat = Number(pickupCoords?.lat || activeRide?.pickupCoords?.lat || liveLocation?.lat || 10.8856)
  const centerLng = Number(pickupCoords?.lng || activeRide?.pickupCoords?.lng || liveLocation?.lng || 76.0736)

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = L.map(containerRef.current, {
      center: [centerLat, centerLng],
      zoom: 14,
      zoomControl: true,
      attributionControl: false,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map)

    layerGroupRef.current = L.layerGroup().addTo(map)
    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
      layerGroupRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const group = layerGroupRef.current
    if (!map || !group) return

    group.clearLayers()

    const pCoords = pickupCoords || activeRide?.pickupCoords || { lat: centerLat, lng: centerLng }
    const dCoords = destinationCoords || activeRide?.destinationCoords || null

    const pickupIcon = L.divIcon({
      className: 'varas-map-pin-wrap',
      html: '<div class="varas-map-pin pickup-pin">P</div>',
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    })

    const pickupLabel = activeRide?.pickup || liveLocation?.label || liveLocation?.city || 'Pickup'
    L.marker([pCoords.lat, pCoords.lng], { icon: pickupIcon })
      .bindPopup(`<strong>Pickup:</strong> ${pickupLabel}`)
      .addTo(group)

    // Render online auto markers using live driver GPS coordinates when available
    const onlineDrivers = drivers.filter((d) => d.status === 'Online').slice(0, 6)
    onlineDrivers.forEach((driver, idx) => {
      const hasCoords = driver.coords && Number.isFinite(Number(driver.coords.lat)) && Number.isFinite(Number(driver.coords.lng))
      const markerLat = hasCoords ? Number(driver.coords.lat) : pCoords.lat + ((idx % 2 === 0 ? 1 : -1) * (0.003 + idx * 0.0018))
      const markerLng = hasCoords ? Number(driver.coords.lng) : pCoords.lng + ((idx < 2 ? 1 : -1) * (0.003 + idx * 0.0015))
      const autoIcon = L.divIcon({
        className: 'varas-map-pin-wrap',
        html: '<div class="varas-map-pin auto-pin">A</div>',
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      })
      L.marker([markerLat, markerLng], { icon: autoIcon })
        .bindPopup(`<strong>${driver.name}</strong><br/>${driver.auto || 'Auto'} · ${driver.area || 'Online'}`)
        .addTo(group)
    })

    if (dCoords && Number.isFinite(Number(dCoords.lat)) && Number.isFinite(Number(dCoords.lng))) {
      const destIcon = L.divIcon({
        className: 'varas-map-pin-wrap',
        html: '<div class="varas-map-pin dest-pin">D</div>',
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      })
      L.marker([dCoords.lat, dCoords.lng], { icon: destIcon })
        .bindPopup(`<strong>Destination:</strong> ${activeRide?.destination || 'Dropoff'}`)
        .addTo(group)

      const points = Array.isArray(routeCoordinates) && routeCoordinates.length > 1
        ? routeCoordinates
        : [
            [pCoords.lat, pCoords.lng],
            [dCoords.lat, dCoords.lng],
          ]

      const routeLine = L.polyline(
        points,
        {
          color: '#f59e0b',
          weight: 4,
          dashArray: Array.isArray(routeCoordinates) && routeCoordinates.length > 2 ? undefined : '8 8',
          opacity: 0.95,
        }
      ).addTo(group)

      map.fitBounds(routeLine.getBounds(), { padding: [44, 44], maxZoom: 15 })

      if (animateAuto && points.length >= 2) {
        const cruiserIcon = L.divIcon({
          className: 'varas-map-pin-wrap',
          html: `<div class="varas-road-auto">${AUTO_SVG}${autoLabel ? `<span class="auto-tag">${autoLabel}</span>` : ''}</div>`,
          iconSize: [52, 46],
          iconAnchor: [26, 20],
        })
        const cruiserMarker = L.marker(points[0], { icon: cruiserIcon, zIndexOffset: 500 }).addTo(group)

        let rafId = null
        let startTime = null
        const durationMs = 9000

        const step = (ts) => {
          if (!startTime) startTime = ts
          const elapsed = (ts - startTime) % durationMs
          const progress = elapsed / durationMs
          const exactIdx = progress * (points.length - 1)
          const idx = Math.floor(exactIdx)
          const nextIdx = Math.min(idx + 1, points.length - 1)
          const frac = exactIdx - idx
          const lat = points[idx][0] + (points[nextIdx][0] - points[idx][0]) * frac
          const lng = points[idx][1] + (points[nextIdx][1] - points[idx][1]) * frac
          cruiserMarker.setLatLng([lat, lng])
          rafId = window.requestAnimationFrame(step)
        }

        rafId = window.requestAnimationFrame(step)
        return () => {
          if (rafId) window.cancelAnimationFrame(rafId)
        }
      }
    } else {
      map.setView([pCoords.lat, pCoords.lng], 14, { animate: true })
    }
    return undefined
  }, [activeRide, animateAuto, autoLabel, centerLat, centerLng, destinationCoords, drivers, liveLocation, pickupCoords, routeCoordinates])

  return (
    <div className="leaflet-shell" style={{ height }}>
      <div ref={containerRef} className="leaflet-container-el" />
      <div className="map-live-badge">
        <span className="live-dot" />
        <span>{liveLocation?.isLive ? `Live GPS · ${liveLocation.city}` : liveLocation?.city || 'Valanchery'}</span>
      </div>
    </div>
  )
}

export default LiveMap
