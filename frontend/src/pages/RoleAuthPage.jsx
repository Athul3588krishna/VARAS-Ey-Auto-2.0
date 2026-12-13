import { useEffect, useState } from 'react'

function RoleAuthPage({ loading, notice, onAuth, onBack, role }) {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState(() => defaultAuthForm(role))

  useEffect(() => {
    setMode('login')
    setForm(defaultAuthForm(role))
  }, [role])

  const canRegister = role !== 'Admin'
  const isRegister = mode === 'register'

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function submit(event) {
    event.preventDefault()
    onAuth({
      mode,
      identifier: form.identifier,
      password: form.password,
      name: form.name,
      mobile: form.mobile || form.identifier,
      email: form.email,
      auto: form.auto,
      area: form.area,
    })
  }

  const themeClass = `auth-theme-${role.toLowerCase()}`
  const roleBadge = role === 'Admin' ? 'ADMIN COMMAND' : role === 'Driver' ? 'PARTNER PORTAL' : 'RIDER ACCESS'

  return (
    <main className={`auth-page ${themeClass}`}>
      <section className="auth-hero-panel animate-enter">
        <div className="auth-panel-top">
          <button className="text-button back-button" onClick={onBack}>Back to home</button>
          <span className="auth-role-badge">{roleBadge}</span>
        </div>
        <p className="eyebrow">Secure {role} access</p>
        <h1>{authHeadline(role, isRegister)}</h1>
        <p>{roleDescription(role)}</p>

        <div className="auth-road-stage" aria-hidden="true">
          <div className="auth-road-line" />
          <div className="auth-auto-runner">
            <svg viewBox="0 0 64 42" fill="none" xmlns="http://www.w3.org/2000/svg" className="auto-svg">
              <polygon points="56,22 64,17 64,29" fill="rgba(253, 224, 71, 0.55)" />
              <path d="M14 14C14 8.5 18.5 5 25 5H42C47 5 51 9 52 15H14V14Z" fill="#0f172a" stroke="#f59e0b" strokeWidth="1.6" />
              <path d="M40 7.5H43.5C46.5 7.5 48.8 10 49.5 14H40V7.5Z" fill="#93c5fd" opacity="0.85" />
              <path d="M10 15H52C54.5 15 56 17 56 20V28C56 30.2 54.2 32 52 32H12C9.8 32 8 30.2 8 28V18C8 16.3 9.3 15 10 15Z" fill="#f59e0b" />
              <rect x="17" y="16" width="16" height="10" rx="2" fill="#1e293b" />
              <circle cx="55.5" cy="22" r="2.2" fill="#fef08a" />
              <circle cx="17" cy="33" r="5.5" fill="#111827" stroke="#e5e7eb" strokeWidth="1.8" />
              <circle cx="17" cy="33" r="1.8" fill="#f59e0b" />
              <circle cx="47" cy="33" r="5.5" fill="#111827" stroke="#e5e7eb" strokeWidth="1.8" />
              <circle cx="47" cy="33" r="1.8" fill="#f59e0b" />
            </svg>
          </div>
          <span className="auth-stage-pill">
            <span className="live-dot" />
            {role} Portal Ready
          </span>
        </div>

        <div className="auth-benefits">
          {authBenefits(role).map((item) => <span key={item}>{item}</span>)}
        </div>
      </section>

      <section className="auth-form-panel animate-enter delay-1">
        <div className="auth-form-header">
          <span className="eyebrow">{role} Authentication</span>
          <h2>{isRegister ? (role === 'Driver' ? 'Partner Application' : 'Create Account') : 'Sign In'}</h2>
        </div>

        <div className="auth-mode-row">
          <button className={!isRegister ? 'active' : ''} onClick={() => setMode('login')}>Login</button>
          {canRegister && <button className={isRegister ? 'active' : ''} onClick={() => setMode('register')}>{role === 'Driver' ? 'Apply' : 'Signup'}</button>}
        </div>

        <form className="professional-form page-transition" key={`${role}-${mode}`} onSubmit={submit}>
          {isRegister && (
            <>
              <label>
                Full name
                <input placeholder="Enter your full name" value={form.name} onChange={(event) => update('name', event.target.value)} required />
              </label>
              <label>
                Mobile number
                <input placeholder="+91 98765 43210" value={form.mobile} onChange={(event) => update('mobile', event.target.value)} required />
              </label>
              <label>
                Email
                <input type="email" placeholder="you@example.com" value={form.email} onChange={(event) => update('email', event.target.value)} />
              </label>
              {role === 'Driver' && (
                <>
                  <label>
                    Auto registration number
                    <input placeholder="e.g. KL-55-AB-1234" value={form.auto} onChange={(event) => update('auto', event.target.value)} required />
                  </label>
                  <label>
                    Operating area / stand
                    <input placeholder="e.g. Valanchery Stand" value={form.area} onChange={(event) => update('area', event.target.value)} required />
                  </label>
                </>
              )}
            </>
          )}

          {!isRegister && (
            <label>
              Mobile / Email
              <input value={form.identifier} onChange={(event) => update('identifier', event.target.value)} required />
            </label>
          )}

          <label>
            Password
            <input type="password" value={form.password} onChange={(event) => update('password', event.target.value)} required />
          </label>

          {role === 'Driver' && isRegister && (
            <div className="driver-application-note">
              Vehicle verification and route allocation are reviewed by the admin dashboard after signup.
            </div>
          )}

          <button className="primary wide" disabled={loading} type="submit">
            {isRegister ? (role === 'Driver' ? 'Submit driver application' : 'Create passenger account') : `Login as ${role}`}
          </button>
        </form>

        <div className="auth-helper">
          <p>{notice}</p>
        </div>
      </section>
    </main>
  )
}

function defaultAuthForm() {
  return {
    identifier: '',
    password: '',
    name: '',
    mobile: '',
    email: '',
    auto: '',
    area: '',
  }
}

function roleDescription(role) {
  return {
    Passenger: 'Signup, book autos, track your live ride, view trip history, and raise SOS or support requests.',
    Driver: 'Login or apply as a verified auto partner, manage requests, update availability, and track earnings.',
    Admin: 'Monitor rides, verify drivers, review complaints, analyze demand, and control platform operations.',
  }[role]
}

function authHeadline(role, isRegister) {
  if (role === 'Admin') return 'Control the complete VARAS operation desk.'
  if (role === 'Driver' && isRegister) return 'Apply as a verified driver partner.'
  if (role === 'Driver') return 'Manage ride requests and earnings.'
  if (isRegister) return 'Create your passenger account.'
  return 'Login to book and track your ride.'
}

function authBenefits(role) {
  return {
    Passenger: ['Fast booking', 'Live tracking', 'SOS support', 'Trip history'],
    Driver: ['Request queue', 'Availability control', 'Earnings view', 'Verification status'],
    Admin: ['Driver verification', 'Demand analytics', 'Complaint desk', 'Ride monitoring'],
  }[role]
}

export default RoleAuthPage
