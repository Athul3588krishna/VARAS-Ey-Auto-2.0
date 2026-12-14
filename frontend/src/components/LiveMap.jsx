import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

function LiveMap({ liveLocation, pickupCoords, destinationCoords, routeCoordinates, activeRide, drivers = [], height = '300px' }) {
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
    } else {
      map.setView([pCoords.lat, pCoords.lng], 14, { animate: true })
    }
  }, [activeRide, centerLat, centerLng, destinationCoords, drivers, liveLocation, pickupCoords, routeCoordinates])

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
