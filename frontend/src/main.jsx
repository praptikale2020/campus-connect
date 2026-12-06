import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const API_BASE = 'https://campus-connect-3-h861.onrender.com';
const DEFAULT_USER_ID = '9a4e12f0-8b21-4c9a-91d2-001122334401';
const USER_STORAGE_KEY = 'campus-connect-user-id';

async function api(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(payload?.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return payload;
}

function Icon({ name, size = 20 }) {
  const paths = {
    sparkle: <><path d="m12 3 1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6L12 3Z"/><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    ticket: <><path d="M3 8V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a3 3 0 0 0 0 6v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a3 3 0 0 0 0-6Z"/><path d="M13 5v2m0 4v2m0 4v2"/></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
    chevron: <path d="m7 10 5 5 5-5"/>,
    close: <><path d="m18 6-12 12M6 6l12 12"/></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9a7 7 0 0 1 11.5-2L20 12M4 12l2.9 5a7 7 0 0 0 11.5-2"/></>,
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    leaf: <><path d="M20 4c-8 0-14 4-14 11a5 5 0 0 0 5 5c7 0 9-8 9-16Z"/><path d="M4 21c2-5 6-9 12-12"/></>,
    compass: <><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/></>,
    dots: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
  };
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name] || paths.sparkle}</svg>;
}

function initialsFromId(id) {
  if (!id) return 'CC';
  return id.replaceAll('-', '').slice(0, 2).toUpperCase();
}

function eventKind(title = '') {
  const text = title.toLowerCase();
  if (/music|concert|film|movie|art|zine|photo|dance/.test(text)) return 'Arts & culture';
  if (/lab|talk|research|tech|workshop|lecture/.test(text)) return 'Learning';
  if (/sport|game|fitness|run|yoga/.test(text)) return 'Wellbeing';
  return 'Campus life';
}

function App() {
  const [events, setEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState('');
  const [page, setPage] = useState('discover');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All events');
  const [userId, setUserId] = useState(() => localStorage.getItem(USER_STORAGE_KEY) || DEFAULT_USER_ID);
  const [draftUserId, setDraftUserId] = useState(userId);
  const [registrations, setRegistrations] = useState([]);
  const [registrationLoading, setRegistrationLoading] = useState(false);
  const [registrationError, setRegistrationError] = useState('');
  const [rosterEvent, setRosterEvent] = useState(null);
  const [roster, setRoster] = useState([]);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterError, setRosterError] = useState('');
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [toast, setToast] = useState(null);
  const [busyEvent, setBusyEvent] = useState('');
  const [userPanelOpen, setUserPanelOpen] = useState(false);
  const [savedUserId, setSavedUserId] = useState(false);

  const loadEvents = useCallback(async () => {
    setEventsLoading(true);
    setEventsError('');
    try {
      const data = await api('/api/events');
      setEvents(Array.isArray(data) ? data : []);
    } catch (error) {
      setEventsError(error.message || 'Could not load events.');
    } finally {
      setEventsLoading(false);
    }
  }, []);

  const loadRegistrations = useCallback(async (id = userId) => {
    if (!id.trim()) {
      setRegistrations([]);
      setRegistrationError('Enter your user UUID to look up your registrations.');
      return;
    }
    setRegistrationLoading(true);
    setRegistrationError('');
    try {
      const data = await api(`/api/me/registrations?user_id=${encodeURIComponent(id.trim())}`);
      setRegistrations(Array.isArray(data) ? data : []);
    } catch (error) {
      setRegistrationError(error.message || 'Could not load registrations.');
      setRegistrations([]);
    } finally {
      setRegistrationLoading(false);
    }
  }, [userId]);

  const openDetails = async (event) => {
    setSelectedEvent(event);
    setDetailLoading(true);
    setDetailError('');
    try {
      const details = await api(`/api/events/${encodeURIComponent(event.id)}`);
      setSelectedEvent(details);
    } catch (error) {
      setDetailError(error.message || 'Could not load event details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const loadRoster = async (event) => {
    setRosterEvent(event);
    setRosterLoading(true);
    setRosterError('');
    setRoster([]);
    try {
      const data = await api(`/api/events/${encodeURIComponent(event.id)}/registrations`);
      setRoster(Array.isArray(data) ? data : []);
    } catch (error) {
      setRosterError(error.message || 'Could not load the attendee list.');
    } finally {
      setRosterLoading(false);
    }
  };

  const registerFor = async (event) => {
    if (!userId.trim()) {
      setToast({ type: 'error', message: 'Add your user UUID before registering.' });
      setUserPanelOpen(true);
      return;
    }
    setBusyEvent(event.id);
    try {
      await api('/api/registrations', {
        method: 'POST',
        body: JSON.stringify({ user_id: userId.trim(), event_id: event.id }),
      });
      setToast({ type: 'success', message: 'You’re on the list. Your registration is confirmed.' });
      await Promise.all([loadRegistrations(userId), loadEvents()]);
      if (rosterEvent?.id === event.id) await loadRoster(event);
    } catch (error) {
      const message = error.status === 409
        ? error.message
        : error.message || 'Could not complete your registration.';
      setToast({ type: 'error', message });
    } finally {
      setBusyEvent('');
    }
  };

  const saveUserId = () => {
    const next = draftUserId.trim();
    setUserId(next);
    localStorage.setItem(USER_STORAGE_KEY, next);
    setSavedUserId(true);
    setTimeout(() => setSavedUserId(false), 2200);
    setUserPanelOpen(false);
    if (page === 'passes') loadRegistrations(next);
  };

  useEffect(() => { loadEvents(); }, [loadEvents]);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (page === 'passes') loadRegistrations();
  }, [page, loadRegistrations]);

  const visibleEvents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return events.filter((event) => {
      const matchesQuery = !query || `${event.title || ''} ${event.status || ''} ${event.organizer_id || ''}`.toLowerCase().includes(query);
      const matchesFilter = filter === 'All events' || (filter === 'Open seats' ? event.status === 'open' && event.capacity !== 0 : eventKind(event.title) === filter);
      return matchesQuery && matchesFilter;
    });
  }, [events, search, filter]);

  const firstEvent = events.find((event) => event.status === 'open') || events[0];
  const openCount = events.filter((event) => event.status === 'open').length;
  const totalSeats = events.reduce((sum, event) => sum + (Number(event.capacity) || 0), 0);

  const navigate = (next) => {
    setPage(next);
    if (next === 'passes') loadRegistrations();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const pageTitle = page === 'discover' ? 'Find your people. Find your thing.' : page === 'passes' ? 'Your campus calendar.' : 'A closer look at your events.';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <button className="brand" onClick={() => navigate('discover')} aria-label="Campus Connect home">
            <span className="brand-mark"><Icon name="sparkle" size={22} /></span>
            <span className="brand-copy"><strong>Campus</strong><span>CONNECT</span></span>
          </button>
          <nav className="main-nav" aria-label="Main navigation">
            <button className={page === 'discover' ? 'nav-link active' : 'nav-link'} onClick={() => navigate('discover')}><Icon name="compass" size={17} /> Discover</button>
            <button className={page === 'passes' ? 'nav-link active' : 'nav-link'} onClick={() => navigate('passes')}><Icon name="ticket" size={17} /> My registrations{registrations.length > 0 && <span className="nav-count">{registrations.length}</span>}</button>
            <button className={page === 'organizer' ? 'nav-link active' : 'nav-link'} onClick={() => navigate('organizer')}><Icon name="users" size={17} /> Attendee lists</button>
          </nav>
          <div className="topbar-actions">
            <div className="live-indicator"><span /> Live events</div>
            <button className="avatar-button" onClick={() => { setDraftUserId(userId); setUserPanelOpen(true); }} aria-label="Set user UUID" title="Set user UUID">{initialsFromId(userId)}</button>
          </div>
        </div>
      </header>

      <main>
        <div className="page-wrap">
          <div className="page-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" /> CAMPUS LIFE, IN SESSION</div>
              <h1>{pageTitle}</h1>
              <p className="page-subtitle">Good things happen when we show up. Find what’s happening around campus.</p>
            </div>
            <div className="page-heading-note"><Icon name="leaf" size={18} /><span>Made for the<br /><b>moments between classes.</b></span></div>
          </div>

          {page === 'discover' && <>
            {firstEvent && <section className="hero-card">
              <div className="hero-art" aria-hidden="true"><div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/><div className="hero-sun"/><div className="hero-shape shape-one"/><div className="hero-shape shape-two"/><span className="hero-star star-one">✳</span><span className="hero-star star-two">✦</span><span className="hero-label">MAKE A<br/>LITTLE<br/>MEMORY</span></div>
              <div className="hero-content">
                <span className="pill pill-light"><span className="tiny-dot" /> FEATURED CAMPUS EVENT</span>
                <h2>{firstEvent.title || 'Something good is happening'}</h2>
                <p className="hero-copy">A campus moment is waiting for you. Find your next favorite event and save yourself a seat.</p>
                <div className="hero-meta"><span><Icon name="users" size={16} /> {firstEvent.capacity == null ? 'Capacity not listed' : `${firstEvent.capacity} seats total`}</span><span><Icon name="calendar" size={16} /> {firstEvent.status || 'Event'}</span></div>
                <div className="hero-buttons"><button className="button button-white" onClick={() => registerFor(firstEvent)} disabled={busyEvent === firstEvent.id || firstEvent.status !== 'open' || (firstEvent.capacity != null && Number(firstEvent.capacity) === 0)}>{busyEvent === firstEvent.id ? 'Saving…' : firstEvent.status === 'open' && !(firstEvent.capacity != null && Number(firstEvent.capacity) === 0) ? 'Save my seat' : 'Registration unavailable'} <Icon name="arrow" size={17} /></button><button className="button button-ghost" onClick={() => openDetails(firstEvent)}>Explore event</button></div>
              </div>
              <div className="hero-index"><span>01</span><i /> CAMPUS PICK</div>
            </section>}

            <section className="stats-row" aria-label="Event summary">
              <div className="stat-card"><span className="stat-icon green"><Icon name="calendar" /></span><div><strong>{eventsLoading ? '—' : events.length}</strong><span>Events to explore</span></div></div>
              <div className="stat-card"><span className="stat-icon orange"><Icon name="ticket" /></span><div><strong>{eventsLoading ? '—' : openCount}</strong><span>Open for registration</span></div></div>
              <div className="stat-card"><span className="stat-icon violet"><Icon name="sparkle" /></span><div><strong>{eventsLoading ? '—' : totalSeats.toLocaleString()}</strong><span>Seats across events</span></div></div>
              <div className="stat-note"><span className="stat-note-mark">✳</span><div><b>Find your next favorite.</b><span>One good event can change your whole week.</span></div></div>
            </section>

            <section className="events-section" id="events">
              <div className="section-heading">
                <div><span className="section-kicker">THE CAMPUS CALENDAR</span><h2>Happening around you</h2><p>Pick a plan. Bring a friend. See where the day takes you.</p></div>
                <button className="text-button" onClick={loadEvents}><Icon name="refresh" size={16} /> Refresh events</button>
              </div>
              <div className="event-tools">
                <label className="search-box"><Icon name="search" size={18} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search events, topics, people…" /><kbd>⌘ K</kbd></label>
                <div className="filter-row">{['All events', 'Open seats', 'Arts & culture', 'Learning', 'Wellbeing'].map((item) => <button key={item} onClick={() => setFilter(item)} className={filter === item ? 'filter-chip selected' : 'filter-chip'}>{item}</button>)}</div>
              </div>
              {eventsError && <InlineError message={eventsError} onRetry={loadEvents} />}
              {eventsLoading ? <div className="event-grid">{[0, 1, 2].map((item) => <div className="event-skeleton" key={item}><div/><span/><span/><span/></div>)}</div> : visibleEvents.length ? <div className="event-grid">
                {visibleEvents.map((event, index) => <EventCard key={event.id} event={event} index={index} onDetails={openDetails} onRegister={registerFor} busy={busyEvent === event.id} />)}
              </div> : <EmptyState icon="compass" title={events.length ? 'No events found' : 'The calendar is quiet right now'} message={events.length ? 'Try a different search or filter.' : 'Check back soon, or refresh the campus calendar.'} action={events.length ? null : <button className="button button-dark" onClick={loadEvents}>Refresh events</button>} />}
            </section>
          </>}

          {page === 'passes' && <section className="content-panel passes-panel">
            <div className="panel-topline"><div><span className="section-kicker">YOUR CAMPUS LIFE</span><h2>My registrations <span className="soft-count">{registrations.length}</span></h2><p>All the good things you’ve saved, in one place.</p></div><button className="text-button" onClick={() => loadRegistrations()}><Icon name="refresh" size={16} /> Refresh</button></div>
            <div className="user-id-strip"><span className="id-strip-icon"><Icon name="ticket" size={19}/></span><div className="id-strip-copy"><b>Looking up registrations for</b><code>{userId || 'No user UUID set'}</code></div><button className="button button-outline button-small" onClick={() => { setDraftUserId(userId); setUserPanelOpen(true); }}>Change UUID</button></div>
            {registrationError && <InlineError message={registrationError} onRetry={() => loadRegistrations()} />}
            {registrationLoading ? <div className="pass-list">{[0,1].map((i) => <div className="pass-skeleton" key={i}/>)}</div> : registrations.length ? <div className="pass-list">{registrations.map((registration) => {
              const event = events.find((item) => item.id === registration.event_id);
              return <div className="pass-card" key={registration.id || `${registration.event_id}-${registration.created_at}`}><div className="pass-date"><Icon name="calendar"/><span>PASS</span></div><div className="pass-info"><span className="card-kicker">{eventKind(event?.title)}</span><h3>{event?.title || `Campus event ${registration.event_id?.slice(0, 8) || ''}`}</h3><p>{registration.created_at ? `Registered ${new Date(registration.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}` : 'Registration confirmed'}</p></div><span className="status-pill status-open"><Icon name="check" size={14}/> Confirmed</span><button className="icon-button" onClick={() => event ? openDetails(event) : loadEvents()} aria-label="View event"><Icon name="arrow" /></button></div>;
            })}</div> : !registrationError && <EmptyState icon="ticket" title="Your next great plan is out there" message="When you register for an event, your pass will show up right here." action={<button className="button button-dark" onClick={() => navigate('discover')}>Explore events <Icon name="arrow" size={17}/></button>} />}
          </section>}

          {page === 'organizer' && <section className="organizer-layout">
            <div className="content-panel organizer-intro"><div className="organizer-icon"><Icon name="users" size={25}/></div><span className="section-kicker">COMMUNITY CHECK-IN</span><h2>See who’s coming.</h2><p>Choose an event to load its attendee list from the campus events service.</p><div className="organizer-fact"><Icon name="dots" size={19}/><span>Pick an event to fetch its live roster.</span></div></div>
            <div className="content-panel roster-panel"><div className="panel-topline"><div><span className="section-kicker">EVENT ROSTER</span><h2>{rosterEvent ? rosterEvent.title : 'Choose an event'}</h2><p>{rosterEvent ? `GET /api/events/${rosterEvent.id}/registrations` : 'Select one of your campus events below.'}</p></div>{rosterEvent && <button className="text-button" onClick={() => loadRoster(rosterEvent)}><Icon name="refresh" size={16}/> Refresh</button>}</div>
              {eventsLoading ? <p className="muted-text">Loading events…</p> : events.length ? <div className="roster-event-select">{events.map((event) => <button key={event.id} className={rosterEvent?.id === event.id ? 'roster-event selected' : 'roster-event'} onClick={() => loadRoster(event)}><span className="roster-event-kind"><Icon name="calendar" size={16}/></span><span className="roster-event-copy"><b>{event.title || 'Untitled event'}</b><small>{event.status || 'Status unavailable'}{event.capacity != null ? ` · ${event.capacity} seats` : ''}</small></span><Icon name="arrow" size={17}/></button>)}</div> : <EmptyState icon="calendar" title="No events to inspect" message="Events from the live service will appear here." />}
              {rosterEvent && <div className="roster-results"><div className="roster-results-head"><b>Attendees</b><span>{rosterLoading ? 'Loading…' : `${roster.length} ${roster.length === 1 ? 'registration' : 'registrations'}`}</span></div>{rosterError ? <InlineError message={rosterError} onRetry={() => loadRoster(rosterEvent)} /> : rosterLoading ? <div className="roster-loading"><span/><span/><span/></div> : roster.length ? <div className="attendee-list">{roster.map((attendee, index) => <div className="attendee-row" key={attendee.id || `${attendee.user_id}-${index}`}><span className="attendee-avatar">{initialsFromId(attendee.user_id)}</span><div><b>Attendee {String(index + 1).padStart(2, '0')}</b><code>{attendee.user_id}</code></div><span className="attendee-time">{attendee.created_at ? new Date(attendee.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Registered'}</span></div>)}</div> : <div className="roster-empty"><span className="roster-empty-icon"><Icon name="users" size={20}/></span><div><b>No registrations yet</b><span>When students claim a seat, they’ll appear here.</span></div></div>}</div>}
            </div>
          </section>}

          <footer className="footer"><div className="footer-brand"><span className="brand-mark small"><Icon name="sparkle" size={16}/></span><b>Campus Connect</b><span>Good things happen here.</span></div><span className="footer-live"><i/> Connected to campus events</span></footer>
        </div>
      </main>

      {selectedEvent && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedEvent(null); }}><section className="event-modal" role="dialog" aria-modal="true" aria-labelledby="event-modal-title"><button className="modal-close" onClick={() => setSelectedEvent(null)} aria-label="Close details"><Icon name="close"/></button><div className="modal-art"><div className="modal-art-ring"/><div className="modal-art-mark">✳</div><span>MAKE<br/>IT A<br/>MOMENT</span></div><div className="modal-body"><span className="section-kicker">{eventKind(selectedEvent.title)} · EVENT DETAILS</span><h2 id="event-modal-title">{selectedEvent.title || 'Campus event'}</h2><p className="modal-description">A campus gathering made better by the people who show up. Check the event status and save your seat while there’s room.</p><div className="detail-grid"><div><span>STATUS</span><b className={`status-pill ${selectedEvent.status === 'open' ? 'status-open' : 'status-neutral'}`}>{selectedEvent.status || 'Unknown'}</b></div><div><span>CAPACITY</span><b>{selectedEvent.capacity ?? 'Not listed'}{selectedEvent.capacity != null ? ' seats' : ''}</b></div><div><span>ORGANIZER ID</span><code>{selectedEvent.organizer_id || 'Not listed'}</code></div><div><span>EVENT ID</span><code>{selectedEvent.id}</code></div></div>{detailError && <p className="inline-error compact">{detailError}</p>}<div className="modal-actions"><button className="button button-dark" onClick={() => registerFor(selectedEvent)} disabled={busyEvent === selectedEvent.id || selectedEvent.status !== 'open' || (selectedEvent.capacity != null && Number(selectedEvent.capacity) === 0)}>{busyEvent === selectedEvent.id ? 'Saving…' : selectedEvent.status === 'open' && !(selectedEvent.capacity != null && Number(selectedEvent.capacity) === 0) ? 'Save my seat' : 'Registration unavailable'} <Icon name="arrow" size={17}/></button><button className="button button-outline" onClick={() => { setSelectedEvent(null); navigate('organizer'); loadRoster(selectedEvent); }}>View attendee list</button></div><span className="api-note">Details fetched live from <code>GET /api/events/{selectedEvent.id}</code>{detailLoading && ' · updating…'}</span></div></section></div>}

      {userPanelOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setUserPanelOpen(false); }}><section className="user-modal" role="dialog" aria-modal="true" aria-labelledby="user-modal-title"><button className="modal-close" onClick={() => setUserPanelOpen(false)} aria-label="Close"><Icon name="close"/></button><span className="user-modal-icon"><Icon name="ticket" size={23}/></span><span className="section-kicker">NO ACCOUNT NEEDED</span><h2 id="user-modal-title">Set your user UUID</h2><p>Your UUID tells the API which registrations to show and which ID to attach when you claim a seat. It’s stored only in this browser.</p><label className="field-label" htmlFor="user-id-input">USER UUID</label><input id="user-id-input" className="text-input" value={draftUserId} onChange={(event) => setDraftUserId(event.target.value)} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" autoComplete="off"/><span className="field-help">Use the UUID for an existing user in the campus database.</span><div className="user-modal-actions"><button className="button button-dark" onClick={saveUserId}>Save UUID <Icon name="arrow" size={17}/></button><button className="button button-plain" onClick={() => setUserPanelOpen(false)}>Cancel</button></div></section></div>}

      {toast && <div className={`toast ${toast.type}`} role="status"><span className="toast-icon"><Icon name={toast.type === 'success' ? 'check' : 'close'} size={16}/></span>{toast.message}<button onClick={() => setToast(null)} aria-label="Dismiss"><Icon name="close" size={16}/></button></div>}
      {savedUserId && <div className="save-confirmation"><Icon name="check" size={16}/> UUID saved in this browser</div>}
    </div>
  );
}

function EventCard({ event, index, onDetails, onRegister, busy }) {
  const category = eventKind(event.title);
  const artClass = ['event-art-saffron', 'event-art-lilac', 'event-art-mint', 'event-art-rose'][index % 4];
  const seats = event.capacity == null ? null : Number(event.capacity);
  const canRegister = event.status === 'open' && (seats == null || seats > 0);
  return <article className="event-card">
    <div className={`event-card-art ${artClass}`}><span className="art-stamp">✳</span><span className="art-number">{String(index + 1).padStart(2, '0')}</span><span className="art-category">{category}</span><div className="art-circle"/><div className="art-lines"/></div>
    <div className="event-card-body"><div className="event-card-top"><span className="card-kicker">{category}</span><span className={`status-pill ${canRegister ? 'status-open' : 'status-neutral'}`}><i/>{event.status || 'Unknown'}</span></div><h3>{event.title || 'Untitled campus event'}</h3><div className="event-card-meta"><span><Icon name="users" size={15}/>{seats == null ? 'Capacity not listed' : `${seats} seats`}</span><code>{event.id?.slice(0, 8) || 'event'}</code></div><div className="event-card-actions"><button className="button button-dark button-card" onClick={() => onRegister(event)} disabled={!canRegister || busy}>{busy ? 'Saving…' : canRegister ? 'Register' : 'Not available'} <Icon name="arrow" size={16}/></button><button className="button button-plain button-card-detail" onClick={() => onDetails(event)}>Details</button></div></div>
  </article>;
}

function InlineError({ message, onRetry }) {
  return <div className="inline-error"><span><b>Couldn’t reach that data.</b> {message}</span>{onRetry && <button onClick={onRetry}>Try again</button>}</div>;
}

function EmptyState({ icon, title, message, action }) {
  return <div className="empty-state"><span className="empty-icon"><Icon name={icon} size={24}/></span><h3>{title}</h3><p>{message}</p>{action}</div>;
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
