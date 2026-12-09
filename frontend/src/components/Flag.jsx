const serrated = (inner, outer, teeth) => {
    const step = 20 / teeth;
    const pts = ['0,0', `${inner},0`];
    for (let i = 0; i < teeth; i++) {
        pts.push(`${outer},${step * (i + 0.5)}`, `${inner},${step * (i + 1)}`);
    }
    pts.push('0,20');
    return pts.join(' ');
};

const star = (cx, cy, r, points = 5) => {
    const pts = [];
    for (let i = 0; i < points * 2; i += 1) {
        const rad = (Math.PI / points) * i - Math.PI / 2;
        const radius = i % 2 === 0 ? r : r * 0.4;
        pts.push(`${(cx + radius * Math.cos(rad)).toFixed(2)},${(cy + radius * Math.sin(rad)).toFixed(2)}`);
    }
    return pts.join(' ');
};

const ashokaSpokes = Array.from({ length: 24 }, (_, i) => {
    const a = ((i * 15) - 90) * (Math.PI / 180);
    return {
        x1: Number((15 + Math.cos(a) * 0.45).toFixed(2)),
        y1: Number((10 + Math.sin(a) * 0.45).toFixed(2)),
        x2: Number((15 + Math.cos(a) * 2.55).toFixed(2)),
        y2: Number((10 + Math.sin(a) * 2.55).toFixed(2)),
    };
});

/** Prefer official raster art when available (India Tiranga with Ashoka Chakra). */
const FLAG_PHOTOS = {
    IN: '/images/flags/in.png',
};

const FLAGS = {
    KW: (
        <>
            <rect width="30" height="20" fill="#fff" />
            <rect width="30" height="6.67" fill="#007a3d" />
            <rect y="13.33" width="30" height="6.67" fill="#ce1126" />
            <polygon points="0,0 7.5,6.67 7.5,13.33 0,20" fill="#000" />
        </>
    ),
    SA: (
        <>
            <rect width="30" height="20" fill="#006c35" />
            <g fill="#fff">
                <rect x="8" y="6" width="14" height="1.2" rx="0.6" />
                <rect x="9.5" y="8.6" width="11" height="1.2" rx="0.6" />
                <rect x="8" y="13.4" width="13" height="0.9" rx="0.45" />
                <polygon points="21,12.9 23,13.85 21,14.8" />
            </g>
        </>
    ),
    QA: (
        <>
            <rect width="30" height="20" fill="#8a1538" />
            <polygon points={serrated(9, 12, 9)} fill="#fff" />
        </>
    ),
    BH: (
        <>
            <rect width="30" height="20" fill="#ce1126" />
            <polygon points={serrated(8, 11.5, 5)} fill="#fff" />
        </>
    ),
    AE: (
        <>
            <rect width="30" height="6.67" fill="#00732f" />
            <rect y="6.67" width="30" height="6.67" fill="#fff" />
            <rect y="13.33" width="30" height="6.67" fill="#000" />
            <rect width="7.5" height="20" fill="#ff0000" />
        </>
    ),
    OM: (
        <>
            <rect width="30" height="6.67" fill="#fff" />
            <rect y="6.67" width="30" height="6.67" fill="#db161b" />
            <rect y="13.33" width="30" height="6.67" fill="#008000" />
            <rect width="9" height="20" fill="#db161b" />
        </>
    ),
    KE: (
        <>
            <rect width="30" height="20" fill="#fff" />
            <rect width="30" height="6" fill="#000" />
            <rect y="7" width="30" height="6" fill="#bb0000" />
            <rect y="14" width="30" height="6" fill="#006600" />
            <ellipse cx="15" cy="10" rx="4" ry="5.5" fill="#fff" />
            <ellipse cx="15" cy="10" rx="2.2" ry="4.2" fill="#000" />
            <ellipse cx="15" cy="10" rx="0.9" ry="2.4" fill="#bb0000" />
        </>
    ),
    NG: (
        <>
            <rect width="10" height="20" fill="#008751" />
            <rect x="10" width="10" height="20" fill="#fff" />
            <rect x="20" width="10" height="20" fill="#008751" />
        </>
    ),
    GH: (
        <>
            <rect width="30" height="6.67" fill="#ce1126" />
            <rect y="6.67" width="30" height="6.67" fill="#fcd116" />
            <rect y="13.33" width="30" height="6.67" fill="#006b3f" />
            <polygon points={star(15, 10, 2.8)} fill="#000" />
        </>
    ),
    TN: (
        <>
            <rect width="30" height="20" fill="#e70013" />
            <circle cx="15" cy="10" r="5" fill="#fff" />
            <circle cx="16.1" cy="10" r="3.7" fill="#e70013" />
            <polygon points={star(17.4, 10, 2.1)} fill="#e70013" />
        </>
    ),
    MA: (
        <>
            <rect width="30" height="20" fill="#c1272d" />
            <polygon points={star(15, 10, 4.6)} fill="none" stroke="#006233" strokeWidth="0.7" />
        </>
    ),
    IN: (
        <>
            <rect width="30" height="6.67" fill="#FF9933" />
            <rect y="6.67" width="30" height="6.67" fill="#fff" />
            <rect y="13.33" width="30" height="6.67" fill="#138808" />
            <circle cx="15" cy="10" r="2.7" fill="none" stroke="#000080" strokeWidth="0.5" />
            <circle cx="15" cy="10" r="0.4" fill="#000080" />
            {ashokaSpokes.map((s, i) => (
                <line key={i} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke="#000080" strokeWidth="0.32" strokeLinecap="round" />
            ))}
        </>
    ),
    PH: (
        <>
            <rect width="30" height="10" fill="#0038a8" />
            <rect y="10" width="30" height="10" fill="#ce1126" />
            <polygon points="0,0 17.3,10 0,20" fill="#fff" />
            <g fill="#fcd116">
                <circle cx="5.8" cy="10" r="2" />
                <circle cx="1.6" cy="2.2" r="0.7" />
                <circle cx="1.6" cy="17.8" r="0.7" />
                <circle cx="14.2" cy="10" r="0.7" />
            </g>
        </>
    ),
    ID: (
        <>
            <rect width="30" height="10" fill="#ff0000" />
            <rect y="10" width="30" height="10" fill="#fff" />
        </>
    ),
    VN: (
        <>
            <rect width="30" height="20" fill="#da251d" />
            <polygon points={star(15, 10, 5.2)} fill="#ffff00" />
        </>
    ),
};

const Flag = ({ code, className = '', round = false }) => {
    const photo = FLAG_PHOTOS[code];
    const cls = `kx-flag${photo ? ' kx-flag--photo' : ''}${round ? ' kx-flag--round' : ''} ${className}`.trim();

    if (photo) {
        return (
            <img
                className={cls}
                src={photo}
                alt=""
                aria-hidden="true"
                draggable={false}
                loading="lazy"
                decoding="async"
            />
        );
    }

    const art = FLAGS[code];
    if (!art) return null;
    return (
        <svg
            className={cls}
            viewBox="0 0 30 20"
            preserveAspectRatio={round ? 'xMidYMid slice' : 'xMidYMid meet'}
            aria-hidden="true"
            focusable="false"
        >
            {art}
        </svg>
    );
};

export default Flag;
