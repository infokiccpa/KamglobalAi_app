import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { adminRequest } from '../session';
import { formatDate } from '../format';

const URL_BASE = '/api/admin/core/notifications';

const Notifications = () => {
    const [state, setState] = useState({ data: [], unread: 0 });
    const [open, setOpen] = useState(false);
    const { pathname } = useLocation();

    // Checked on each page change and every minute. A failed check is silent: the next one tries again.
    useEffect(() => {
        let live = true;
        const load = () => adminRequest(URL_BASE).then((res) => live && setState(res)).catch(() => {});
        load();
        const timer = setInterval(load, 60000);
        return () => {
            live = false;
            clearInterval(timer);
        };
    }, [pathname]);

    const toggle = () => {
        setOpen(!open);
        if (!open && state.unread) {
            adminRequest(`${URL_BASE}/read`, { method: 'POST' }).then(() => setState((s) => ({ ...s, unread: 0 }))).catch(() => {});
        }
    };

    return (
        <div className="adm-bell">
            <button type="button" className="adm-btn adm-btn--ghost" aria-expanded={open} aria-label={`Notifications${state.unread ? `, ${state.unread} new` : ''}`} onClick={toggle}>
                <Bell size={18} aria-hidden="true" />
                {state.unread > 0 && <span className="adm-bell-count">{state.unread > 9 ? '9+' : state.unread}</span>}
            </button>
            {open && (
                <div className="adm-bell-list">
                    {state.data.length === 0 && <p className="adm-muted">Nothing yet.</p>}
                    <ul>
                        {state.data.map((n) => (
                            <li key={n._id} className={n.readAt ? '' : 'adm-bell-new'}>
                                <Link to={n.link} onClick={() => setOpen(false)}>
                                    <strong>{n.title}</strong>
                                    <span>{n.detail}</span>
                                    <small>{formatDate(n.createdAt, true)}</small>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
};

export default Notifications;
