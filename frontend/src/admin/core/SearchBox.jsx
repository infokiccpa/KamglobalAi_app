import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { adminRequest } from '../session';

// One box over leads, employees, invoices, customers and applications; the server only returns what the role may see.
const SearchBox = () => {
    const [q, setQ] = useState('');
    const [found, setFound] = useState(null);
    const [open, setOpen] = useState(false);
    const box = useRef(null);
    const text = q.trim();
    // Only an answer for what is in the box now is shown.
    const rows = found?.text === text ? found.rows : null;

    useEffect(() => {
        const close = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
        document.addEventListener('pointerdown', close);
        return () => document.removeEventListener('pointerdown', close);
    }, []);
    // Asked a moment after typing stops, so each letter does not become a request.
    useEffect(() => {
        if (text.length < 2) return undefined;
        let live = true;
        const timer = setTimeout(() => adminRequest(`/api/admin/core/search?q=${encodeURIComponent(text)}`)
            .then((res) => live && setFound({ text, rows: res.data }))
            .catch((err) => live && setFound({ text, rows: [], error: err.message })), 300);
        return () => {
            live = false;
            clearTimeout(timer);
        };
    }, [text]);

    return (
        <div className="adm-search" ref={box} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
            <Search size={16} aria-hidden="true" />
            <input type="search" aria-label="Search the panel" placeholder="Search…" maxLength={80} value={q} onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true); }} />
            {open && text.length >= 2 && (
                <div className="adm-search-list">
                    {!rows && <p className="adm-muted">Searching…</p>}
                    {rows && !rows.length && <p className="adm-muted">{found.error || 'Nothing found.'}</p>}
                    <ul>
                        {rows?.map((r, i) => (
                            // The same page can be a result twice (two parties), so the position is part of the key.
                            <li key={`${r.to}-${i}`}>
                                <Link to={r.to} onClick={() => { setOpen(false); setQ(''); }}>
                                    <strong>{r.label}</strong>
                                    <span>{[r.kind, r.note].filter(Boolean).join(' · ')}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
};

export default SearchBox;
