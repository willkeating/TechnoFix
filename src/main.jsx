import React, { useEffect, useId, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'

async function api(route, data) {
  const response = await fetch(
    '/api/' + route,
    data === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        }
  )
  const result = await response.json()
  if (!response.ok) throw new Error(result.error)
  return result
}
const formData = (event) =>
  Object.fromEntries(new FormData(event.currentTarget))
const ref = (id) => 'TF' + String(id).padStart(4, '0')

function Button({ secondary, className = '', ...props }) {
  return (
    <button
      className={'button ' + (secondary ? 'secondary ' : '') + className}
      {...props}
    />
  )
}
function Field({ label, name, multiline, ...props }) {
  const Input = multiline ? 'textarea' : 'input'
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Input id={id} name={name} required {...props} />
    </div>
  )
}
function Title({ tag, children, text }) {
  return (
    <div className="mb-7">
      <div className="eyebrow">{tag}</div>
      <h1>{children}</h1>
      {text && <p>{text}</p>}
    </div>
  )
}

function App() {
  const [user, setUser] = useState(null)
  const [page, setPage] = useState('home')
  const [selected, setSelected] = useState(null)
  const [draft, setDraft] = useState({})
  const [continueBooking, setContinueBooking] = useState(false)
  const [location, setLocation] = useState('Shirwal')
  const [results, setResults] = useState(null)
  const [area, setArea] = useState('')
  const [requests, setRequests] = useState(null)
  const [profile, setProfile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [ready, setReady] = useState(false)
  const driver = user?.role === 'driver'
  const mechanic = user?.role === 'mechanic'

  function navigate(destination) {
    setError('')
    setNotice('')
    setPage(destination)
    window.scrollTo(0, 0)
  }
  function signIn(user) {
    setUser(user)
    setRequests(null)
    setProfile(null)
    if (continueBooking && user.role === 'driver') {
      setContinueBooking(false)
      navigate('book')
      return
    }
    setContinueBooking(false)
    setResults(null)
    setSelected(null)
    setDraft({})
    navigate('dashboard')
  }
  useEffect(() => {
    api('session')
      .then(({ user }) => {
        if (user) signIn(user)
      })
      .catch(() => {
        setError(
          'The TechnoFix server is unavailable. Start the API and reload.'
        )
      })
      .finally(() => setReady(true))
  }, [])
  useEffect(() => {
    if (!user || !['requests', 'dashboard', 'profile'].includes(page)) return
    let active = true
    const route = page === 'profile' ? 'profile' : 'requests'
    api(route)
      .then((value) => {
        if (!active) return
        if (route === 'profile') setProfile(value.profile ?? {})
        else setRequests(value.requests)
      })
      .catch((error) => {
        if (active) setError(error.message)
      })
    return () => {
      active = false
    }
  }, [user, page])

  async function action(work) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await work()
    } catch (error) {
      setError(error.message || 'Please try again.')
    } finally {
      setBusy(false)
    }
  }
  function find(data) {
    return action(async () => {
      const { profiles } = await api('search', data)
      setArea(data.location || 'Current location')
      setResults(profiles)
    })
  }
  function locate() {
    if (!navigator.geolocation)
      return setError(
        'Browser location is unavailable. Enter a city or ZIP code.'
      )
    setBusy(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        find({ lat: coords.latitude, lon: coords.longitude })
      },
      () => {
        setBusy(false)
        setError(
          'Could not use your location. Enter a city or ZIP code to continue.'
        )
      },
      { timeout: 8000 }
    )
  }
  const links = driver
    ? [
        ['dashboard', 'Dashboard'],
        ['search', 'Mechanics'],
        ['requests', 'My requests'],
      ]
    : mechanic
      ? [
          ['dashboard', 'Overview'],
          ['requests', 'Requests'],
          ['profile', 'Profile'],
        ]
      : [
          ['home', 'Home'],
          ['signup', 'Sign up'],
          ['login', 'My account'],
        ]
  const signup = page === 'signup'

  return (
    <div className="min-h-screen flex flex-col">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header>
        <div className="shell nav">
          <button className="logo" onClick={() => navigate('home')}>
            <img
              className="logo-mark"
              src="/technofix-mark.png"
              alt=""
              width="36"
              height="36"
            />
            <span>
              Techno <b>Fix</b>
            </span>
          </button>
          <nav aria-label="Main navigation">
            {links.map(([key, label]) => (
              <button
                key={key}
                aria-current={page === key ? 'page' : undefined}
                onClick={() => navigate(key)}
              >
                {label}
              </button>
            ))}
          </nav>
          {user && (
            <div className="flex items-center gap-4">
              <span className="eyebrow hidden sm:inline">{user.role}</span>
              <Button
                secondary
                disabled={busy}
                onClick={() =>
                  action(async () => {
                    await api('logout', {})
                    setUser(null)
                    setSelected(null)
                    setDraft({})
                    setContinueBooking(false)
                    navigate('home')
                  })
                }
              >
                Sign out
              </Button>
            </div>
          )}
        </div>
      </header>
      <main
        key={page}
        id="main-content"
        className="shell flex-1 py-10 md:py-12"
        tabIndex={-1}
      >
        {error && (
          <p className="message error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="message success" role="status">
            {notice}
          </p>
        )}
        {!ready ? (
          <p>Loading TechnoFix…</p>
        ) : (
          <>
            {page === 'home' && (
              <>
                <section className="hero">
                  <div>
                    <div className="eyebrow">Roadside help, reimagined</div>
                    <h1>
                      Stranded? We’ve
                      <br />
                      <em>got your back.</em>
                    </h1>
                    <p>
                      Car throwing a tantrum? Take a breath. We’ll help you find
                      a nearby mechanic and get your day back on track.
                    </p>
                    <div className="flex flex-wrap gap-4">
                      <Button
                        onClick={() =>
                          navigate(mechanic ? 'dashboard' : 'search')
                        }
                      >
                        {mechanic ? 'Workshop overview' : 'Book now'}
                      </Button>
                      <Button
                        secondary
                        onClick={() => navigate(user ? 'requests' : 'login')}
                      >
                        {mechanic
                          ? 'Incoming requests'
                          : driver
                            ? 'My requests'
                            : 'Log in'}
                      </Button>
                    </div>
                  </div>
                  <div className="buddy">
                    <div className="face" aria-hidden="true">
                      <i />
                      <span>ᴥ</span>
                      <i />
                    </div>
                    <div className="eyebrow">Your road buddy</div>
                  </div>
                </section>
                {!mechanic && (
                  <div className="grid gap-5 md:grid-cols-3">
                    {[
                      [
                        'Share location',
                        'Use GPS or enter a city or ZIP code.',
                        () => navigate('search'),
                      ],
                      [
                        'Describe the problem',
                        'Tell the mechanic what happened and what you drive.',
                        () => {
                          setSelected(null)
                          navigate('book')
                        },
                      ],
                      [
                        'Get help',
                        'Find a nearby mechanic and request assistance.',
                        () => {
                          navigate('search')
                          find({ location })
                        },
                      ],
                    ].map(([title, detail, open]) => (
                      <button
                        type="button"
                        className="card step"
                        key={title}
                        onClick={open}
                        disabled={busy}
                      >
                        <span className="step-title">{title}</span>
                        <span className="step-description">{detail}</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
            {['signup', 'login'].includes(page) && (
              <div className="mx-auto max-w-lg">
                <Title
                  tag="My account"
                  text={
                    signup
                      ? 'Join TechnoFix as a driver or a mechanic.'
                      : 'Sign in to manage your repair requests.'
                  }
                >
                  {signup ? 'Create your account' : 'Welcome back.'}
                </Title>
                <form
                  className="card stack"
                  key={page}
                  onSubmit={(event) => {
                    event.preventDefault()
                    const data = formData(event)
                    action(async () =>
                      signIn(
                        (await api(signup ? 'register' : 'login', data)).user
                      )
                    )
                  }}
                >
                  {signup && (
                    <>
                      <Field
                        name="name"
                        label="Full name"
                        autoComplete="name"
                      />
                      <label className="field">
                        Account type
                        <select name="role">
                          <option value="driver">Driver</option>
                          <option value="mechanic">Mechanic</option>
                        </select>
                      </label>
                    </>
                  )}
                  <Field
                    name="email"
                    label="Email"
                    type="email"
                    autoComplete="email"
                  />
                  <Field
                    name="password"
                    label="Password"
                    type="password"
                    minLength={signup ? 8 : undefined}
                    autoComplete={signup ? 'new-password' : 'current-password'}
                  />
                  <Button disabled={busy}>
                    {signup ? 'Create account' : 'Log in'}
                  </Button>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => navigate(signup ? 'login' : 'signup')}
                  >
                    {signup
                      ? 'Already have an account? Log in'
                      : 'New to TechnoFix? Create an account'}
                  </button>
                </form>
              </div>
            )}
            {page === 'dashboard' && user && (
              <>
                <Title
                  tag={driver ? 'Driver dashboard' : 'Mechanic dashboard'}
                  text={
                    driver
                      ? 'Find local roadside help or check your existing requests.'
                      : 'Review requests and keep your workshop information up to date.'
                  }
                >
                  Welcome, {user.name}.
                </Title>
                <div className="grid gap-4 sm:grid-cols-3">
                  {['Pending', 'Accepted', 'Declined'].map((status) => (
                    <div className="card" key={status}>
                      <h2>{status}</h2>
                      <div className="metric">
                        {requests
                          ? requests.filter((item) => item.status === status)
                              .length
                          : '…'}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="grid gap-4 mt-5 sm:grid-cols-2">
                  <section className="card stack">
                    <h2>
                      {driver ? 'Find nearby mechanics' : 'Incoming requests'}
                    </h2>
                    <p>
                      {driver
                        ? 'Compare nearby shops and send them a repair request.'
                        : 'Review the vehicle, problem, and location before responding.'}
                    </p>
                    <Button
                      onClick={() => navigate(driver ? 'search' : 'requests')}
                    >
                      {driver ? 'Find mechanics' : 'View incoming requests'}
                    </Button>
                  </section>
                  <section className="card stack">
                    <h2>
                      {driver ? 'My repair requests' : 'Your workshop profile'}
                    </h2>
                    <p>
                      {driver
                        ? 'Check whether a mechanic has responded.'
                        : 'Update the services and contact information drivers see.'}
                    </p>
                    <Button
                      secondary
                      onClick={() => navigate(driver ? 'requests' : 'profile')}
                    >
                      {driver ? 'My requests' : 'Edit profile'}
                    </Button>
                  </section>
                </div>
              </>
            )}
            {page === 'search' && !mechanic && (
              <>
                <Title
                  tag="Nearby mechanics"
                  text="Compare available mechanics around your shared location."
                >
                  Help is nearby.
                </Title>
                <form
                  className="card search"
                  onSubmit={(event) => {
                    event.preventDefault()
                    find(formData(event))
                  }}
                >
                  <Field
                    label="Search area"
                    name="location"
                    value={location}
                    onChange={(event) => setLocation(event.target.value)}
                    placeholder="City or ZIP code"
                  />
                  <Button disabled={busy}>
                    {busy ? 'Finding mechanics…' : 'Search'}
                  </Button>
                  <Button
                    secondary
                    type="button"
                    disabled={busy}
                    onClick={locate}
                  >
                    Use current location
                  </Button>
                </form>
                <p className="mt-3">
                  Try Shirwal or 412801 for sample mechanics. Search covers 15
                  km by straight-line distance.
                </p>
                {results && (
                  <div className="grid gap-5 mt-6 lg:grid-cols-2">
                    <div className="map card">
                      <div className="roads" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                        <i />
                      </div>
                      <div className="map-title">SEARCH AREA</div>
                      <div className="map-pin">
                        <span /> {area}
                      </div>
                      <div className="map-caption">Illustrative area map</div>
                    </div>
                    <section aria-live="polite" className="stack">
                      <h2>
                        {results.length
                          ? results.length + ' mechanics · nearest first'
                          : 'No mechanics found'}
                      </h2>
                      {!results.length && (
                        <p>Try searching another location.</p>
                      )}
                      {results.map((shop, index) => (
                        <article className="card stack" key={shop.id}>
                          <h2>{shop.name}</h2>
                          <p>
                            {shop.services} · {shop.location}
                          </p>
                          <div className="distance">
                            {shop.distance.toFixed(1)} km away
                          </div>
                          <Button
                            secondary={index !== 0}
                            onClick={() => {
                              setSelected(shop)
                              navigate('shop')
                            }}
                          >
                            View profile &amp; request
                          </Button>
                        </article>
                      ))}
                    </section>
                  </div>
                )}
              </>
            )}
            {page === 'shop' && selected && (
              <>
                <Title tag="Mechanic profile">{selected.name}</Title>
                <section className="card stack max-w-2xl">
                  <p>
                    <strong>Services</strong> · {selected.services}
                  </p>
                  <p>
                    <strong>Location</strong> · {selected.location}
                  </p>
                  <p>
                    <strong>Phone</strong> ·{' '}
                    <a
                      className="text-link"
                      href={'tel:' + selected.phone.replaceAll(' ', '')}
                    >
                      {selected.phone}
                    </a>
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <Button onClick={() => navigate('book')}>
                      Send a repair request
                    </Button>
                    <Button secondary onClick={() => navigate('search')}>
                      Back to results
                    </Button>
                  </div>
                </section>
              </>
            )}
            {page === 'book' && !mechanic && (
              <>
                <Title
                  tag="Book a service"
                  text={
                    selected
                      ? 'Send your repair details to ' + selected.name + '.'
                      : 'Save your vehicle details before choosing a mechanic.'
                  }
                >
                  Request roadside help.
                </Title>
                <form
                  className="card stack max-w-2xl"
                  onSubmit={(event) => {
                    event.preventDefault()
                    const data = formData(event)
                    if (!selected) {
                      setDraft(data)
                      navigate('search')
                      return
                    }
                    if (!driver) {
                      setDraft(data)
                      setContinueBooking(true)
                      navigate('login')
                      return
                    }
                    action(async () => {
                      const saved = await api('requests', {
                        ...data,
                        mechanic: selected.id,
                      })
                      setDraft({})
                      navigate('requests')
                      setNotice(
                        'Request ' +
                          ref(saved.id) +
                          ' sent to ' +
                          saved.shop +
                          '. Status: Pending.'
                      )
                    })
                  }}
                >
                  <Field
                    label="Car type"
                    name="car"
                    defaultValue={draft.car}
                    placeholder="e.g. Honda City"
                  />
                  <Field
                    label="Problem description"
                    name="problem"
                    defaultValue={draft.problem}
                    multiline
                    rows={4}
                    placeholder="Describe what happened"
                  />
                  <Field
                    label="Service location"
                    name="location"
                    defaultValue={
                      draft.location ??
                      (area === 'Current location' ? '' : area)
                    }
                    placeholder="Street address or landmark"
                  />
                  <div className="flex flex-wrap gap-3">
                    <Button disabled={busy}>
                      {!selected
                        ? 'Find mechanics'
                        : driver
                          ? 'Send request'
                          : 'Sign in to send request'}
                    </Button>
                    <Button
                      type="button"
                      secondary
                      onClick={() => navigate(selected ? 'shop' : 'home')}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              </>
            )}
            {page === 'requests' && user && (
              <>
                <Title
                  tag={driver ? 'Service history' : 'Mechanic dashboard'}
                  text={
                    driver
                      ? 'Follow the status of each repair request.'
                      : 'Review repair requests sent to your workshop.'
                  }
                >
                  {driver ? 'My requests' : 'Incoming requests'}
                </Title>
                <Button
                  secondary
                  className="mb-5"
                  disabled={busy}
                  onClick={() =>
                    action(async () =>
                      setRequests((await api('requests')).requests)
                    )
                  }
                >
                  Refresh requests
                </Button>
                <div className="stack">
                  {requests === null ? (
                    <p>Loading requests…</p>
                  ) : !requests.length ? (
                    <div className="card">
                      <h2>No requests yet</h2>
                      <p>
                        {driver
                          ? 'Requests you send will appear here.'
                          : 'New requests assigned to your profile will appear here.'}
                      </p>
                    </div>
                  ) : (
                    requests.map((item) => (
                      <article className="card" key={item.id}>
                        <div className="flex flex-wrap justify-between items-start gap-3">
                          <div>
                            <div className="eyebrow">{ref(item.id)}</div>
                            <h2>{driver ? item.shop : item.customer}</h2>
                            <p>
                              {item.car} · {item.location}
                            </p>
                          </div>
                          <span
                            className={'badge ' + item.status.toLowerCase()}
                          >
                            {item.status}
                          </span>
                        </div>
                        <details className="mt-4">
                          <summary>View details</summary>
                          <p className="mt-3 whitespace-pre-wrap">
                            {item.problem}
                          </p>
                          {driver && item.status === 'Accepted' && (
                            <p>Mechanic contact · {item.phone}</p>
                          )}
                          {mechanic && item.status === 'Pending' && (
                            <div className="mt-4 flex gap-3">
                              {['Accepted', 'Declined'].map((status) => (
                                <Button
                                  key={status}
                                  secondary={status === 'Declined'}
                                  disabled={busy}
                                  onClick={() =>
                                    action(async () => {
                                      await api('decision', {
                                        id: item.id,
                                        status,
                                      })
                                      setRequests((current) =>
                                        current.map((row) =>
                                          row.id === item.id
                                            ? { ...row, status }
                                            : row
                                        )
                                      )
                                      setNotice(
                                        ref(item.id) + ' marked ' + status + '.'
                                      )
                                    })
                                  }
                                >
                                  {status === 'Accepted' ? 'Accept' : 'Decline'}
                                </Button>
                              ))}
                            </div>
                          )}
                        </details>
                      </article>
                    ))
                  )}
                </div>
              </>
            )}
            {page === 'profile' && mechanic && (
              <>
                <Title
                  tag="Mechanic profile"
                  text="Drivers can see this information when they search."
                >
                  Your workshop.
                </Title>
                {profile && (
                  <form
                    className="card stack max-w-2xl"
                    onSubmit={(event) => {
                      event.preventDefault()
                      const data = formData(event)
                      action(async () => {
                        setProfile((await api('profile', data)).profile)
                        setNotice('Profile saved.')
                      })
                    }}
                  >
                    <Field
                      name="name"
                      label="Workshop name"
                      defaultValue={profile.name || ''}
                    />
                    <Field
                      name="services"
                      label="Services"
                      multiline
                      rows={3}
                      defaultValue={profile.services || ''}
                    />
                    <Field
                      name="location"
                      label="Location"
                      placeholder="e.g. Shirwal or 412801"
                      defaultValue={profile.location || ''}
                    />
                    <Field
                      name="phone"
                      label="Phone number"
                      type="tel"
                      defaultValue={profile.phone || ''}
                    />
                    <Button disabled={busy}>Save profile</Button>
                  </form>
                )}
              </>
            )}
          </>
        )}
      </main>
      <footer>
        <div className="shell flex flex-wrap justify-between gap-3">
          <span>
            Techno Fix&nbsp; / &nbsp;Local expertise. Roadside peace of mind.
          </span>
          <span>Team 16 · Application prototype</span>
        </div>
      </footer>
    </div>
  )
}

createRoot(document.getElementById('root')).render(<App />)
