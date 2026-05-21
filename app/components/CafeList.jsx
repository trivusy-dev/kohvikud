'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';

const AMENITY_LABELS = {
  cafe:       'Kohvik',
  restaurant: 'Restoran',
  bar:        'Baar',
  fast_food:  'Kiirtoit',
  bakery:     'Pagariäri',
  pub:        'Pubi',
};

const LS_KEY = 'kohvikud-done';

function loadDone() {
  try {
    return new Set(JSON.parse(localStorage.getItem(LS_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

function saveDone(set) {
  localStorage.setItem(LS_KEY, JSON.stringify([...set]));
}

function cleanWebsite(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function MapsBtn({ lat, lon, name }) {
  if (!lat || !lon) return <span className="no-value">—</span>;
  return (
    <a
      href={`https://www.google.com/maps?q=${lat},${lon}`}
      target="_blank"
      rel="noopener noreferrer"
      className="maps-btn"
      title={`Ava kaardil: ${name}`}
    >
      <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
      </svg>
      Kaart
    </a>
  );
}

function DoneCheckbox({ id, done, onToggle }) {
  return (
    <button
      className={`done-btn${done ? ' done-btn--active' : ''}`}
      onClick={() => onToggle(id)}
      title={done ? 'Märgi tegemata' : 'Märgi tehtuks'}
      aria-label={done ? 'Märgi tegemata' : 'Märgi tehtuks'}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="20 6 9 17 4 12" />
      </svg>
    </button>
  );
}

export default function CafeList({ cafes }) {
  const [search,    setSearch]    = useState('');
  const [region,    setRegion]    = useState('');
  const [amenity,   setAmenity]   = useState('');
  const [phoneOnly, setPhoneOnly] = useState(false);
  const [hideDone,  setHideDone]  = useState(false);
  const [done,      setDone]      = useState(() => new Set());

  // Hydrate from localStorage after mount (avoid SSR mismatch)
  useEffect(() => {
    setDone(loadDone());
  }, []);

  const toggleDone = useCallback((id) => {
    setDone(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveDone(next);
      return next;
    });
  }, []);

  const regions = useMemo(
    () => [...new Set(cafes.map(c => c.region))].sort(),
    [cafes]
  );

  const amenities = useMemo(
    () => [...new Set(cafes.map(c => c.amenity))].sort(),
    [cafes]
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return cafes.filter(c => {
      if (q && !c.name.toLowerCase().includes(q)) return false;
      if (region  && c.region  !== region)  return false;
      if (amenity && c.amenity !== amenity)  return false;
      if (phoneOnly && !c.phone)             return false;
      if (hideDone  && done.has(c.id))       return false;
      return true;
    });
  }, [cafes, search, region, amenity, phoneOnly, hideDone, done]);

  const doneCount = done.size;
  const isEmpty   = cafes.length === 0;

  return (
    <div>
      {isEmpty && (
        <div className="empty-notice">
          Andmeid ei leitud. Käivita andmete tõmbamine:{' '}
          <code>node scripts/fetch.js</code>
        </div>
      )}

      <div className="filters">
        <input
          className="filter-input"
          type="text"
          placeholder="Otsi nime järgi..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />

        <select className="filter-select" value={region} onChange={e => setRegion(e.target.value)}>
          <option value="">Kõik piirkonnad</option>
          {regions.map(r => <option key={r} value={r}>{r}</option>)}
        </select>

        <select className="filter-select" value={amenity} onChange={e => setAmenity(e.target.value)}>
          <option value="">Kõik tüübid</option>
          {amenities.map(a => <option key={a} value={a}>{AMENITY_LABELS[a] ?? a}</option>)}
        </select>

        <label className={`filter-checkbox-label${phoneOnly ? ' active' : ''}`}>
          <input type="checkbox" checked={phoneOnly} onChange={e => setPhoneOnly(e.target.checked)} />
          Ainult telefoniga
        </label>

        <label className={`filter-checkbox-label${hideDone ? ' active' : ''}`}>
          <input type="checkbox" checked={hideDone} onChange={e => setHideDone(e.target.checked)} />
          Peida tehtud
          {doneCount > 0 && <span className="done-badge">{doneCount}</span>}
        </label>

        <span className="results-count">
          <span>{filtered.length}</span> / {cafes.length} kohta
        </span>
      </div>

      {!isEmpty && filtered.length === 0 ? (
        <div className="empty-state">
          <p>Tulemusi ei leitud</p>
          <p>Muuda filtreid</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="th-check"></th>
                <th>Nimi</th>
                <th>Tüüp</th>
                <th>Piirkond</th>
                <th>Linn</th>
                <th>Telefon</th>
                <th>Kaart</th>
                <th>Veebileht</th>
                <th>Lahtiolekuajad</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(c => {
                const isDone = done.has(c.id);
                return (
                  <tr key={c.id} className={isDone ? 'row-done' : ''}>
                    <td className="td-check">
                      <DoneCheckbox id={c.id} done={isDone} onToggle={toggleDone} />
                    </td>
                    <td className="td-name">{c.name}</td>
                    <td>
                      <span className={`badge badge-${c.amenity}`}>
                        {AMENITY_LABELS[c.amenity] ?? c.amenity}
                      </span>
                    </td>
                    <td className="td-dim">{c.region}</td>
                    <td className="td-dim">
                      {c.city || <span className="no-value">—</span>}
                    </td>
                    <td className="td-phone">
                      {c.phone
                        ? <a href={`tel:${c.phone}`}>{c.phone}</a>
                        : <span className="no-value">—</span>}
                    </td>
                    <td className="td-maps">
                      <MapsBtn lat={c.lat} lon={c.lon} name={c.name} />
                    </td>
                    <td className="td-website">
                      {c.website
                        ? <a href={c.website} target="_blank" rel="noopener noreferrer">{cleanWebsite(c.website)}</a>
                        : <span className="no-value">—</span>}
                    </td>
                    <td className="td-hours">
                      {c.opening_hours || <span className="no-value">—</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
