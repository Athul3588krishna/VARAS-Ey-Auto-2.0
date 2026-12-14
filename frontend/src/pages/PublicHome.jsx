import { useEffect, useState } from 'react'
import LiveMap from '../components/LiveMap'
import { buildLocalRoutes, DEFAULT_LOCATION, fetchRoadRoute } from '../utils/location'

const roles = ['Passenger', 'Driver']

function estimateDemoFare(distance, peak) {
  const multiplier = peak ? 1.35 : 1
  return Math.round((35 + Number(distance || 0) * 17) * multiplier)
}

function PublicHome({ onSelectRole, stats, liveLocation = DEFAULT_LOCATION, onRefreshLocation }) {
  const sampleRoutes = buildLocalRoutes(liveLocation.city, liveLocation.lat, liveLocation.lng)
  const [selectedRouteId, setSelectedRouteId] = useState(sampleRoutes[0].id)
  const [peakMode, setPeakMode] = useState(false)
  const [roadRoute, setRoadRoute] = useState(null)

  const activeRoute = sampleRoutes.find((r) => r.id === selectedRouteId) || sampleRoutes[0]
  const displayDistance = roadRoute?.distanceKm || activeRoute.distance
  const displayEta = roadRoute?.durationMin ? `${roadRoute.durationMin} min` : activeRoute.eta
  const estimatedFare = estimateDemoFare(displayDistance, peakMode)
  const fromLat = activeRoute.from.lat
  const fromLng = activeRoute.from.lng
  const toLat = activeRoute.to.lat
  const toLng = activeRoute.to.lng

  useEffect(() => {
    let cancelled = false
    fetchRoadRoute({ lat: fromLat, lng: fromLng }, { lat: toLat, lng: toLng }).then((result) => {
      if (!cancelled && result) {
        setRoadRoute(result)
      }
    })
    return () => {
      cancelled = true
    }
  }, [fromLat, fromLng, toLat, toLng])

  return (
    <main className="home-page">
      <header className="home-nav animate-enter">
        <div className="brand-block">
          <span className="brand-mark">V</span>
          <div>
            <p className="eyebrow">VARAS 2.0</p>
            <strong>Verified Auto Ride Assistance System</strong>
          </div>
        </div>
        <div className="home-nav-actions">
          {onRefreshLocation && (
            <button type="button" className="peak-toggle" onClick={onRefreshLocation} title="Detect your current live location">
              {liveLocation.isLive ? `Live: ${liveLocation.city}` : `Location: ${liveLocation.city}`}
            </button>
          )}
          <button className="primary" onClick={() => onSelectRole('Passenger')}>Passenger Login</button>
        </div>
      </header>

      <section className="home-hero">
        <div className="hero-copy animate-enter">
          <p className="eyebrow">{liveLocation.city} auto ride platform</p>
          <h1>Book, track, manage, and monitor auto rides from one trusted system.</h1>
          <p>
            A complete ride booking platform for passengers and verified auto drivers with OTP-verified trips,
            transparent fare estimation, live dispatch, and instant SOS safety alerts.
          </p>

          <div className="hero-fare-widget" aria-label="Interactive fare preview">
            <div className="hero-fare-header">
              <span className="live-dot" />
              <span>Try live fare preview</span>
              <button
                type="button"
                className={`peak-toggle ${peakMode ? 'active' : ''}`}
                onClick={() => setPeakMode((prev) => !prev)}
              >
                {peakMode ? 'Peak 1.35x ON' : 'Standard Fare'}
              </button>
            </div>
            <div className="route-chips">
              {sampleRoutes.map((route) => (
                <button
                  key={route.id}
                  type="button"
                  className={`route-chip ${route.id === activeRoute.id ? 'active' : ''}`}
                  onClick={() => setSelectedRouteId(route.id)}
                >
                  {route.label}
                </button>
              ))}
            </div>
            <div className="hero-fare-summary">
              <div>
                <strong>Rs {estimatedFare}</strong>
                <span>{displayDistance} km · {displayEta} road trip</span>
              </div>
              <button className="primary" onClick={() => onSelectRole('Passenger')}>
                Book this ride
              </button>
            </div>
          </div>

          <div className="hero-actions">
            <button className="primary" onClick={() => onSelectRole('Passenger')}>Book as passenger</button>
            <button onClick={() => onSelectRole('Driver')}>Join as driver</button>
          </div>
        </div>

        <div className="hero-visual animate-enter delay-1" aria-label="VARAS live operation preview">
          <LiveMap
            liveLocation={liveLocation}
            pickupCoords={activeRoute.from}
            destinationCoords={activeRoute.to}
            routeCoordinates={roadRoute?.coordinates}
            animateAuto
            autoLabel={`${activeRoute.driver} · ${displayEta}`}
            height="420px"
          />
          <div className="hero-stat-row">
            <Metric label="Rides" value={stats.rides} />
            <Metric label="Online drivers" value={stats.onlineDrivers} />
            <Metric label="Rating" value={stats.avgRating} />
          </div>
        </div>
      </section>

      <section className="role-gateway animate-enter delay-2" aria-label="Choose login type">
        {roles.map((item) => (
          <article key={item} className="interactive-card">
            <span>{navIcon(item === 'Passenger' ? 'Book Ride' : 'Vehicle')}</span>
            <h3>{item}</h3>
            <p>{roleDescription(item)}</p>
            <div className="button-row">
              <button className="primary" onClick={() => onSelectRole(item)}>{item} access</button>
            </div>
          </article>
        ))}
      </section>
    </main>
  )
}

function Metric({ label, value }) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function navIcon(page) {
  return {
    'Book Ride': '+',
    Vehicle: 'A',
    Analytics: '%',
  }[page]
}

function roleDescription(role) {
  return {
    Passenger: 'Signup, book autos, track your live ride, view trip history, and raise SOS or support requests.',
    Driver: 'Login or apply as a verified auto partner, manage requests, update availability, and track earnings.',
  }[role]
}

export default PublicHome
