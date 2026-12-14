import { useEffect, useMemo, useState, useRef } from 'react'
import PageContent from './pages/AppPages'
import PublicHome from './pages/PublicHome'
import RoleAuthPage from './pages/RoleAuthPage'
import { DEFAULT_LOCATION, detectLiveLocation, watchLiveLocation } from './utils/location'
import './App.css'

const API_BASE = import.meta.env.VITE_API_BASE || ''
const roles = ['Passenger', 'Driver', 'Admin']

const emptyAnalytics = {
  ridesToday: null,
  monthlyRevenue: null,
  platformCommission: null,
  averageRating: null,
  onlineDrivers: null,
  pendingVerifications: null,
  peakBookingTime: 'No ride data yet',
  areaWiseRideStatistics: {},
  demandPrediction: [],
}

const pageConfig = {
  Passenger: ['Dashboard', 'Book Ride', 'Track Ride', 'History', 'Support', 'Profile'],
  Driver: ['Dashboard', 'Requests', 'Earnings', 'Vehicle', 'Support', 'Profile'],
  Admin: ['Dashboard', 'Rides', 'Drivers', 'Analytics', 'Support', 'Settings'],
}

function App() {
  const [role, setRole] = useState(() => getRoleFromLocation() || readStoredUser()?.role || 'Passenger')
  const [screen, setScreen] = useState(() => {
    const routeRole = getRoleFromLocation()
    const hasToken = Boolean(localStorage.getItem('varasToken'))
    const storedRole = readStoredUser()?.role
    if (routeRole && (!hasToken || storedRole !== routeRole)) return 'auth'
    return hasToken ? 'app' : 'home'
  })
  const [activePage, setActivePage] = useState('Dashboard')
  const [activeSosAlert, setActiveSosAlert] = useState(null)
  const [liveAlert, setLiveAlert] = useState(null)
  const sirenRef = useRef(null)
  const seenEventIdsRef = useRef(new Set())
  const [token, setToken] = useState(() => localStorage.getItem('varasToken') || '')
  const [user, setUser] = useState(() => readStoredUser())
  const [rides, setRides] = useState([])
  const [drivers, setDrivers] = useState([])
  const [complaints, setComplaints] = useState([])
  const [events, setEvents] = useState([])
  const [analytics, setAnalytics] = useState(emptyAnalytics)
  const [activeRide, setActiveRide] = useState(null)
  const [notice, setNotice] = useState('Login to connect to the API.')
  const [loading, setLoading] = useState(false)
  const [liveLocation, setLiveLocation] = useState(DEFAULT_LOCATION)
  const [booking, setBooking] = useState({
    pickup: '',
    destination: '',
    distance: 1,
    peak: false,
    pickupCoords: null,
    destinationCoords: null,
    distanceAuto: false,
  })

  const fare = estimateFare(booking.distance, booking.peak)
  const pages = pageConfig[role]

  const stats = useMemo(() => {
    const completed = rides.filter((ride) => ride.status === 'Completed')
    const revenue = rides.reduce((sum, ride) => sum + Number(ride.fare || 0), 0)
    const avgRating = completed.reduce((sum, ride) => sum + Number(ride.rating || 0), 0) / completed.length || 0

    return {
      rides: analytics.ridesToday ?? rides.length,
      revenue: analytics.monthlyRevenue ?? revenue,
      platformCommission: analytics.platformCommission ?? Math.round(revenue * 0.15),
      avgRating: Number(analytics.averageRating || avgRating).toFixed(1),
      onlineDrivers: analytics.onlineDrivers ?? drivers.filter((driver) => driver.status === 'Online').length,
      pendingVerifications: analytics.pendingVerifications ?? drivers.filter((driver) => !driver.verified).length,
      openComplaints: complaints.filter((item) => item.status !== 'Closed').length,
    }
  }, [analytics, complaints, drivers, rides])

  useEffect(() => {
    if (!pages.includes(activePage)) setActivePage('Dashboard')
  }, [activePage, pages])

  useEffect(() => {
    if (token) refreshData(token, role)
    // The refresh function reads the latest UI state; this effect should only react to auth changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  useEffect(() => {
    if (!token) return undefined

    const handleIncomingEvent = (eventData) => {
      if (!eventData || !eventData.id || seenEventIdsRef.current.has(eventData.id)) return
      seenEventIdsRef.current.add(eventData.id)
      const payload = eventData.payload || {}

      if (eventData.type === 'ride:requested' && role === 'Driver') {
        playRideChime()
        setLiveAlert({
          id: eventData.id,
          kind: 'ride',
          title: 'New Ride Request!',
          message: `${payload.pickup || 'Pickup'} -> ${payload.destination || 'Destination'} · Rs ${payload.fare || ''}`,
          actionLabel: 'Open Requests',
          targetPage: 'Requests',
        })
      } else if (eventData.type === 'sos:raised' && role === 'Admin') {
        setActiveSosAlert(payload)
        playSiren()
        const locLabel = payload.location || payload.pickup || 'Live Location'
        const coordText = payload.coords ? ` (${payload.coords.lat}, ${payload.coords.lng})` : ''
        setLiveAlert({
          id: eventData.id,
          kind: 'sos',
          title: 'EMERGENCY SOS ALERT!',
          message: `${payload.passenger || 'Passenger'} triggered SOS at ${locLabel}${coordText}`,
          actionLabel: 'Open Support',
          targetPage: 'Support',
        })
      } else if (eventData.type === 'ride:updated' && role === 'Passenger') {
        setLiveAlert({
          id: eventData.id,
          kind: 'info',
          title: `Ride ${payload.status}`,
          message: `${payload.pickup || ''} -> ${payload.destination || ''}`,
          actionLabel: 'Track Ride',
          targetPage: 'Track Ride',
        })
      }
    }

    const stream = new EventSource(`${API_BASE}/api/events/stream?token=${encodeURIComponent(token)}`)
    stream.onmessage = (message) => {
      try {
        handleIncomingEvent(JSON.parse(message.data))
      } catch {
        // Ignore malformed SSE frames
      }
      refreshData(token, role, { silent: true })
    }

    // Automatic background sync fallback every 3s so updates always arrive without clicking Sync
    const autoSyncTimer = setInterval(() => {
      refreshData(token, role, { silent: true, onEvents: handleIncomingEvent })
    }, 3000)

    return () => {
      stream.close()
      clearInterval(autoSyncTimer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, role])

  async function refreshLocation() {
    const detected = await detectLiveLocation()
    setLiveLocation(detected)
    setBooking((current) => {
      if (current.pickup) return current
      return {
        ...current,
        pickup: detected.label || detected.city,
        pickupCoords: { lat: detected.lat, lng: detected.lng },
      }
    })
    return detected
  }

  useEffect(() => {
    refreshLocation()
    return watchLiveLocation((updated) => {
      setLiveLocation(updated)
    })
  }, [])

  useEffect(() => {
    const syncFromLocation = () => {
      const routeRole = getRoleFromLocation()
      if (window.location.hash === '#admin') {
        window.history.replaceState({}, '', '/admin')
      }
      if (routeRole) {
        const hasToken = Boolean(localStorage.getItem('varasToken'))
        const storedRole = readStoredUser()?.role
        if (!hasToken || storedRole !== routeRole) {
          setRole(routeRole)
          setScreen('auth')
          setNotice(`${routeRole} access selected.`)
        }
      }
    }

    syncFromLocation()
    window.addEventListener('hashchange', syncFromLocation)
    window.addEventListener('popstate', syncFromLocation)
    return () => {
      window.removeEventListener('hashchange', syncFromLocation)
      window.removeEventListener('popstate', syncFromLocation)
    }
  }, [])

  const playRideChime = () => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext
      if (!AudioContext) return
      const ctx = new AudioContext()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(660, ctx.currentTime)
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.14)
      gain.gain.setValueAtTime(0.14, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.38)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + 0.4)
      osc.onended = () => ctx.close().catch(() => {})
    } catch {
      // Ignore audio block before user interaction
    }
  }

  const playSiren = () => {
    if (sirenRef.current) return // Already playing

    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext
      if (!AudioContext) return
      
      const audioCtx = new AudioContext()
      
      const osc1 = audioCtx.createOscillator()
      const osc2 = audioCtx.createOscillator()
      const gainNode = audioCtx.createGain()
      
      osc1.type = 'sine'
      osc1.frequency.setValueAtTime(300, audioCtx.currentTime)
      
      osc2.type = 'sine'
      osc2.frequency.setValueAtTime(800, audioCtx.currentTime)
      
      const modulator = audioCtx.createOscillator()
      modulator.frequency.value = 2.5 // Speed (Hz)
      
      const modGain = audioCtx.createGain()
      modGain.gain.value = 250
      
      modulator.connect(modGain)
      modGain.connect(osc1.frequency)
      modGain.connect(osc2.frequency)
      
      osc1.connect(gainNode)
      osc2.connect(gainNode)
      gainNode.connect(audioCtx.destination)
      
      gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime) // volume
      
      modulator.start()
      osc1.start()
      osc2.start()
      
      sirenRef.current = { audioCtx, osc1, osc2, modulator }
    } catch (e) {
      console.warn('Audio synthesis blocked or unsupported:', e)
    }
  }

  const stopSiren = () => {
    if (sirenRef.current) {
      try {
        sirenRef.current.osc1.stop()
        sirenRef.current.osc2.stop()
        sirenRef.current.modulator.stop()
        sirenRef.current.audioCtx.close()
      } catch (e) {
        console.error(e)
      }
      sirenRef.current = null
    }
  }

  const acknowledgeSos = () => {
    if (activeSosAlert) {
      const acknowledged = JSON.parse(localStorage.getItem('acknowledgedSos') || '[]')
      const sosId = activeSosAlert.id || `SOS-${new Date(activeSosAlert.createdAt).getTime()}`
      if (!acknowledged.includes(sosId)) {
        acknowledged.push(sosId)
        localStorage.setItem('acknowledgedSos', JSON.stringify(acknowledged))
      }
    }
    stopSiren()
    setActiveSosAlert(null)
  }

  async function api(path, options = {}) {
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    })
    const text = response.status === 204 ? '' : await response.text()
    const data = text ? JSON.parse(text) : null
    if (response.status === 401) {
      logout()
      throw new Error(data?.error || 'Session expired. Please log in again.')
    }
    if (!response.ok) throw new Error(data?.error || 'Request failed')
    return data
  }

  async function refreshData(activeToken = token, activeRole = role, { silent = false, onEvents } = {}) {
    if (!activeToken) return
    if (!silent) setLoading(true)
    try {
      const headers = { Authorization: `Bearer ${activeToken}` }
      
      const promises = [
        api('/api/rides', { headers }),
        api('/api/drivers', { headers }),
        api('/api/events', { headers }),
      ]
      
      const isAdmin = activeRole === 'Admin'
      if (isAdmin) {
        promises.push(api('/api/admin/complaints', { headers }))
        promises.push(api('/api/admin/analytics', { headers }))
      }
      
      const results = await Promise.all(promises)
      const rideData = results[0]
      const driverData = results[1]
      const eventData = results[2]
      const complaintData = isAdmin ? results[3] : []
      const analyticsData = isAdmin ? results[4] : emptyAnalytics

      setRides(rideData)
      setDrivers(driverData)
      setComplaints(complaintData)
      setAnalytics(analyticsData)
      setEvents(eventData)
      setActiveRide(rideData[0] || null)
      if (!silent) setNotice('Live API connected. Dashboard data refreshed.')

      if (eventData && eventData.length > 0) {
        if (onEvents) {
          const recentCutoff = Date.now() - 30 * 1000
          eventData
            .filter((e) => new Date(e.createdAt).getTime() > recentCutoff)
            .forEach((e) => onEvents(e))
        } else {
          eventData.forEach((e) => seenEventIdsRef.current.add(e.id))
        }
      }

      // Check for recent SOS alerts (within last 5 minutes)
      if (isAdmin && eventData && eventData.length > 0) {
        const sosEvents = eventData.filter(e => e.type === 'sos:raised')
        if (sosEvents.length > 0) {
          const latestSos = sosEvents[sosEvents.length - 1]
          const sosTime = new Date(latestSos.createdAt).getTime()
          const fiveMinutesAgo = Date.now() - 5 * 60 * 1000
          
          const acknowledgedSosIds = JSON.parse(localStorage.getItem('acknowledgedSos') || '[]')
          const sosId = latestSos.payload?.id || latestSos.id
          if (sosTime > fiveMinutesAgo && !acknowledgedSosIds.includes(sosId)) {
            setActiveSosAlert(latestSos.payload)
            playSiren()
          }
        }
      }
    } catch (error) {
      if (!silent) setNotice(error.message)
    } finally {
      if (!silent) setLoading(false)
    }
  }

  async function handleAuth({ mode, identifier, password, name, mobile, email, auto, area }) {
    setLoading(true)
    try {
      const path = mode === 'register' ? '/api/auth/register' : '/api/auth/login'
      const payload =
        mode === 'register'
          ? {
              name: name || `${role} User`,
              role,
              mobile: mobile || identifier,
              email: email || (identifier.includes('@') ? identifier : ''),
              password,
              ...(auto ? { auto } : {}),
              ...(area ? { area } : {}),
            }
          : { identifier, password }
      const data = await api(path, { method: 'POST', body: JSON.stringify(payload), headers: {} })

      localStorage.setItem('varasToken', data.token)
      localStorage.setItem('varasUser', JSON.stringify(data.user))
      setToken(data.token)
      setUser(data.user)
      setRole(data.user.role || role)
      setScreen('app')
      if (window.location.pathname !== '/') {
        window.history.replaceState({}, '', '/')
      }
      setNotice(`Welcome, ${data.user.name || data.user.role}! ${mode === 'register' ? 'Account ready.' : 'Signed in successfully.'}`)
      await refreshData(data.token, data.user.role || role)
    } catch (error) {
      setNotice(error.message)
    } finally {
      setLoading(false)
    }
  }

  function logout() {
    stopSiren()
    localStorage.removeItem('varasToken')
    localStorage.removeItem('varasUser')
    setToken('')
    setUser(null)
    setScreen('home')
    setActivePage('Dashboard')
    setNotice('Logged out successfully.')
  }

  function openRoleAuth(selectedRole) {
    setRole(selectedRole)
    setScreen('auth')
    setNotice(`${selectedRole} access selected.`)
    const targetPath = `/${selectedRole.toLowerCase()}`
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath)
    }
  }

  async function bookRide() {
    if (!booking.pickup || !booking.destination) {
      setNotice('Pickup and destination are required.')
      return
    }

    try {
      const ride = await api('/api/rides', {
        method: 'POST',
        body: JSON.stringify({
          pickup: booking.pickup,
          destination: booking.destination,
          distance: Number(booking.distance),
          peak: booking.peak,
          ...(booking.pickupCoords ? { pickupCoords: booking.pickupCoords } : {}),
          ...(booking.destinationCoords ? { destinationCoords: booking.destinationCoords } : {}),
        }),
      })
      setRides((current) => [ride, ...current])
      setActiveRide(ride)
      setActivePage('Track Ride')
      setNotice(`Ride request sent: ${ride.id} ${ride.driver ? `matched with ${ride.driver.name}` : 'is searching for drivers'}.`)
      await refreshData()
    } catch (error) {
      setNotice(error.message)
    }
  }

  async function updateDriverStatus(driverId, patch = {}) {
    const driver = drivers.find((item) => item.id === driverId)
    if (!driver) return
    const nextStatus = patch.status || (driver.status === 'Online' ? 'Offline' : 'Online')
    const coordsPayload = nextStatus === 'Online' && liveLocation?.lat && liveLocation?.lng
      ? { coords: { lat: liveLocation.lat, lng: liveLocation.lng } }
      : {}
    try {
      const updated = await api(`/api/drivers/${driverId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          ...coordsPayload,
          ...patch,
        }),
      })
      setDrivers((current) => current.map((item) => (item.id === driverId ? updated : item)))
      setNotice(`${updated.name} updated successfully.`)
      await refreshData()
    } catch (error) {
      setNotice(error.message)
    }
  }

  async function updateRideStatus(id, status, patch = {}) {
    try {
      const ride = await api(`/api/rides/${id}`, { method: 'PATCH', body: JSON.stringify({ status, ...patch }) })
      setRides((current) => current.map((item) => (item.id === id ? ride : item)))
      setActiveRide((current) => (current?.id === id ? ride : current))
      setNotice(`Ride update: ${id} is now ${status}.`)
      await refreshData()
    } catch (error) {
      setNotice(error.message)
    }
  }

  async function sendSos() {
    try {
      const latestLoc = await refreshLocation()
      const currentLoc = latestLoc || liveLocation
      const alert = await api('/api/sos', {
        method: 'POST',
        body: JSON.stringify({
          rideId: activeRide?.id,
          passenger: activeRide?.passenger || user?.name || 'Passenger',
          pickup: activeRide?.pickup || booking.pickup || currentLoc?.label || currentLoc?.city,
          destination: activeRide?.destination || booking.destination || 'N/A',
          location: currentLoc?.label || currentLoc?.city || activeRide?.pickup || 'Live GPS',
          coords: currentLoc ? { lat: currentLoc.lat, lng: currentLoc.lng } : null,
        }),
      })
      setNotice(`SOS alert raised with live location (${alert.location || 'GPS'}): ${alert.id}`)
      await refreshData()
    } catch (error) {
      setNotice(error.message)
    }
  }

  async function createSupportComplaint(template) {
    try {
      const complaint = await api('/api/support/complaints', {
        method: 'POST',
        body: JSON.stringify(template),
      })
      setComplaints((current) => [complaint, ...current])
      setNotice(`${complaint.title} complaint added to the support queue.`)
      await refreshData()
    } catch (error) {
      setNotice(error.message)
    }
  }

  if (screen === 'home') {
    return <PublicHome onSelectRole={openRoleAuth} stats={stats} liveLocation={liveLocation} onRefreshLocation={refreshLocation} />
  }

  if (screen === 'auth') {
    return (
      <RoleAuthPage
        loading={loading}
        notice={notice}
        onAuth={handleAuth}
        onBack={() => {
          setScreen('home')
          if (window.location.pathname !== '/') {
            window.history.pushState({}, '', '/')
          }
        }}
        role={role}
      />
    )
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-block">
          <span className="brand-mark">V</span>
          <div>
            <p className="eyebrow">VARAS 2.0</p>
            <strong>Auto Ride System</strong>
          </div>
        </div>

        <nav className="page-nav" aria-label="Main pages">
          {pages.map((page) => (
            <button className={activePage === page ? 'active' : ''} key={page} onClick={() => setActivePage(page)}>
              <span>{navIcon(page)}</span>
              {page}
            </button>
          ))}
        </nav>

        <div className="sidebar-card">
          <span>{token ? 'Auto-sync: Live' : 'Login required'}</span>
          <strong>{stats.onlineDrivers} drivers online</strong>
          <button disabled={loading || !token} onClick={() => refreshData()}>
            Sync now
          </button>
        </div>
      </aside>

      <section className="main-stage">
        {liveAlert && (
          <div className={`instant-alert-toast toast-${liveAlert.kind}`} role="alert" aria-live="assertive">
            <div>
              <strong>{liveAlert.title}</strong>
              <p>{liveAlert.message}</p>
            </div>
            <div className="toast-actions">
              {liveAlert.targetPage && (
                <button
                  className={liveAlert.kind === 'sos' ? 'danger' : 'primary'}
                  onClick={() => {
                    setActivePage(liveAlert.targetPage)
                    setLiveAlert(null)
                  }}
                >
                  {liveAlert.actionLabel}
                </button>
              )}
              <button onClick={() => setLiveAlert(null)}>Dismiss</button>
            </div>
          </div>
        )}
        <header className="topbar">
          <div>
            <p className="eyebrow">{getGreeting()}, {user?.name || role} · {role} workspace</p>
            <h1>{activePage}</h1>
          </div>
          <div className="topbar-actions">
            {!token && (
              <div className="role-tabs" aria-label="Role selector">
                {roles.map((item) => (
                  <button className={role === item ? 'active' : ''} key={item} onClick={() => setRole(item)}>
                    {item}
                  </button>
                ))}
              </div>
            )}
            <AccountMenu onGoHome={() => setScreen('home')} onLogout={logout} token={token} user={user} />
          </div>
        </header>

        <StatusStrip loading={loading} notice={notice} stats={stats} token={token} />

        <div className="page-transition" key={activePage}>
          <PageContent
            activePage={activePage}
            activeRide={activeRide}
            analytics={analytics}
            booking={booking}
            bookRide={bookRide}
            complaints={complaints}
            createSupportComplaint={createSupportComplaint}
            drivers={drivers}
            events={events}
            fare={fare}
            rides={rides}
            role={role}
            sendSos={sendSos}
            setActivePage={setActivePage}
            setActiveRide={setActiveRide}
            setBooking={setBooking}
            stats={stats}
            token={token}
            updateDriverStatus={updateDriverStatus}
            updateRideStatus={updateRideStatus}
            user={user}
            activeSosAlert={activeSosAlert}
            acknowledgeSos={acknowledgeSos}
            liveLocation={liveLocation}
            refreshLocation={refreshLocation}
          />
        </div>
      </section>
    </main>
  )
}

function AccountMenu({ onGoHome, onLogout, token, user }) {
  return (
    <section className="auth-card">
      <div>
        <strong>{user ? user.name || user.role : 'Guest workspace'}</strong>
        <span>{token ? 'Authenticated' : 'Login required'}</span>
      </div>
      <div className="button-row compact">
        <button onClick={onGoHome}>Home</button>
        {token && <button onClick={onLogout}>Logout</button>}
      </div>
    </section>
  )
}

function StatusStrip({ loading, notice, stats, token }) {
  return (
    <section className="status-strip">
      <p>{loading ? 'Syncing live data...' : notice}</p>
      <div>
        <Metric label="Rides" value={stats.rides} />
        <Metric label="Online" value={stats.onlineDrivers} />
        <Metric label="Mode" value={token ? 'Live' : 'Guest'} />
      </div>
    </section>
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

function estimateFare(distance, peak) {
  const multiplier = peak ? 1.35 : 1
  return Math.round((35 + Number(distance || 0) * 17) * multiplier)
}

function navIcon(page) {
  return {
    Dashboard: 'H',
    'Book Ride': '+',
    'Track Ride': 'O',
    History: '=',
    Support: '!',
    Profile: 'P',
    Requests: '+',
    Earnings: 'Rs',
    Vehicle: 'A',
    Rides: '=',
    Drivers: 'D',
    Analytics: '%',
    Settings: 'S',
  }[page]
}

function getGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

function getRoleFromLocation() {
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase()
  if (path === '/passenger' || path === '/login/passenger') return 'Passenger'
  if (path === '/driver' || path === '/login/driver') return 'Driver'
  if (path === '/admin' || path === '/login/admin' || window.location.hash === '#admin') return 'Admin'
  return null
}

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('varasUser')) || null
  } catch {
    return null
  }
}

export default App
