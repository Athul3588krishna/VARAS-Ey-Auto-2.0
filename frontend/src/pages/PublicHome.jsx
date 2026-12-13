import { useState } from 'react'
import { buildLocalRoutes, DEFAULT_LOCATION } from '../utils/location'

const roles = ['Passenger', 'Driver']

function estimateDemoFare(distance, peak) {
  const multiplier = peak ? 1.35 : 1
  return Math.round((35 + Number(distance || 0) * 17) * multiplier)
}

function AutoRickshawIcon({ className = '' }) {
  return (
    <svg
      className={`auto-svg ${className}`}
      viewBox="0 0 64 42"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Headlight beam */}
      <polygon points="56,22 64,17 64,29" fill="rgba(253, 224, 71, 0.45)" />
      {/* Canopy */}
      <path
        d="M14 14C14 8.5 18.5 5 25 5H42C47 5 51 9 52 15H14V14Z"
        fill="#111827"
        stroke="#f59e0b"
        strokeWidth="1.6"
      />
      {/* Windshield */}
      <path d="M40 7.5H43.5C46.5 7.5 48.8 10 49.5 14H40V7.5Z" fill="#93c5fd" opacity="0.85" />
      {/* Yellow body */}
      <path
        d="M10 15H52C54.5 15 56 17 56 20V28C56 30.2 54.2 32 52 32H12C9.8 32 8 30.2 8 28V18C8 16.3 9.3 15 10 15Z"
        fill="#f59e0b"
      />
      {/* Passenger cabin cutout */}
      <rect x="17" y="16" width="16" height="10" rx="2" fill="#1e293b" />
      {/* Headlight */}
      <circle cx="55.5" cy="22" r="2.2" fill="#fef08a" />
      {/* Wheels */}
      <circle cx="17" cy="33" r="5.5" fill="#111827" stroke="#e5e7eb" strokeWidth="1.8" />
      <circle cx="17" cy="33" r="1.8" fill="#f59e0b" />
      <circle cx="47" cy="33" r="5.5" fill="#111827" stroke="#e5e7eb" strokeWidth="1.8" />
      <circle cx="47" cy="33" r="1.8" fill="#f59e0b" />
    </svg>
  )
}

function PublicHome({ onSelectRole, stats, liveLocation = DEFAULT_LOCATION, onRefreshLocation }) {
  const sampleRoutes = buildLocalRoutes(liveLocation.city)
  const [selectedRouteId, setSelectedRouteId] = useState(sampleRoutes[0].id)
  const [peakMode, setPeakMode] = useState(false)

  const activeRoute = sampleRoutes.find((r) => r.id === selectedRouteId) || sampleRoutes[0]
  const estimatedFare = estimateDemoFare(activeRoute.distance, peakMode)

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
                <span>{activeRoute.distance} km · {activeRoute.eta} pickup</span>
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
          <div className="hero-map">
            <span className="map-road road-a" />
            <span className="map-road road-b" />
            <span className="route-line route-line-animated" />
            <span className="pin pickup">
              P
              <span className="pin-pulse" />
            </span>
            <span className="pin destination">D</span>

            {/* Animated Auto-Rickshaw cruising along the route */}
            <div className="auto-cruiser" key={activeRoute.id}>
              <AutoRickshawIcon />
              <span className="auto-tag">{activeRoute.driver} · {activeRoute.eta}</span>
            </div>

            <div className="auto-ambient auto-ambient-a" aria-hidden="true">
              <AutoRickshawIcon />
            </div>
            <div className="auto-ambient auto-ambient-b" aria-hidden="true">
              <AutoRickshawIcon />
            </div>

            <span className="auto-marker marker-0 pulse-slow" title="Verified auto nearby">A</span>
            <span className="auto-marker marker-1 pulse-slow" title="Verified auto nearby">A</span>

            <div className="map-live-badge">
              <span className="live-dot" />
              <span>{activeRoute.label}</span>
            </div>

            <div className="map-telemetry-chips" aria-hidden="true">
              <span>OTP Verified</span>
              <span>85/15 Fair Split</span>
              <span>SOS Siren Ready</span>
            </div>
          </div>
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
    Admin: 'Monitor rides, verify drivers, review complaints, analyze demand, and control platform operations.',
  }[role]
}

export default PublicHome
