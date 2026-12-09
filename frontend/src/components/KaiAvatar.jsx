import { useId } from 'react';

/** Orange chat-bubble robot for Ask KAM — no background disc, floating */
const KaiAvatar = ({ size = 40, className = '', animated = true }) => {
    const uid = useId().replace(/:/g, '');
    const shine = `kai-bubble-shine-${uid}`;

    return (
        <svg
            className={`kai-avatar kai-avatar--bubble${animated ? ' is-animated' : ''} ${className}`.trim()}
            width={size}
            height={size}
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
        >
            <path
                d="M18 10h28c7.2 0 13 5.8 13 13v12c0 7.2-5.8 13-13 13H30l-9.2 8.2c-1.4 1.2-3.6.2-3.6-1.6V48H18C10.8 48 5 42.2 5 35V23C5 15.8 10.8 10 18 10Z"
                fill="#f7941d"
            />
            <path
                d="M18 10h28c7.2 0 13 5.8 13 13v12c0 7.2-5.8 13-13 13H30l-9.2 8.2c-1.4 1.2-3.6.2-3.6-1.6V48H18C10.8 48 5 42.2 5 35V23C5 15.8 10.8 10 18 10Z"
                fill={`url(#${shine})`}
                opacity="0.35"
            />

            <rect x="1.5" y="22" width="6" height="14" rx="3" fill="#f7941d" />
            <rect x="56.5" y="22" width="6" height="14" rx="3" fill="#f7941d" />
            <rect x="3.2" y="16" width="2.4" height="6" rx="1.2" fill="#ffc45c" />
            <rect x="58.4" y="16" width="2.4" height="6" rx="1.2" fill="#ffc45c" />

            <rect x="16" y="18" width="32" height="22" rx="8" fill="#fff7eb" />

            <path d="M23 27c1.4-1.6 3.2-1.6 4.6 0" stroke="#c45a00" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M36.4 27c1.4-1.6 3.2-1.6 4.6 0" stroke="#c45a00" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M27.5 34.5c1.8 2.2 7.2 2.2 9 0" stroke="#c45a00" strokeWidth="2.4" strokeLinecap="round" />

            <defs>
                <linearGradient id={shine} x1="12" y1="8" x2="48" y2="52" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#ffe1b0" />
                    <stop offset="1" stopColor="#f7941d" stopOpacity="0" />
                </linearGradient>
            </defs>
        </svg>
    );
};

export default KaiAvatar;
