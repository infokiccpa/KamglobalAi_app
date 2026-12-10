const NAVY = '#0c213d';
const ORANGE = '#f7941d';
const CREAM = '#fff8ee';
const WHITE = '#ffffff';

const Frame = ({ tone, children }) => (
        <svg viewBox="0 0 640 400" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
        <rect width="640" height="400" fill={tone} />
        <circle cx="548" cy="64" r="92" fill={ORANGE} opacity="0.16" />
        <circle cx="70" cy="340" r="78" fill={NAVY} opacity="0.06" />
        {children}
    </svg>
);

const art = {
    education: (
        <Frame tone="#e7eef6">
            <rect x="78" y="78" width="210" height="250" rx="18" fill={NAVY} />
            <rect x="98" y="104" width="170" height="150" rx="10" fill="#f4f7fb" />
            <rect x="116" y="128" width="86" height="12" rx="6" fill={ORANGE} />
            <rect x="116" y="156" width="128" height="10" rx="5" fill="#c5d0de" />
            <rect x="116" y="178" width="108" height="10" rx="5" fill="#c5d0de" />
            <rect x="116" y="200" width="120" height="10" rx="5" fill="#d7e0ea" />
            <rect x="116" y="228" width="64" height="10" rx="5" fill={NAVY} opacity="0.35" />
            <path d="M150 300h66l-10 18h-46z" fill={ORANGE} />
            <rect x="318" y="118" width="236" height="176" rx="16" fill={WHITE} />
            <rect x="338" y="140" width="196" height="112" rx="10" fill="#dfe8f2" />
            <circle cx="390" cy="196" r="28" fill={ORANGE} />
            <rect x="436" y="174" width="78" height="12" rx="6" fill={NAVY} opacity="0.55" />
            <rect x="436" y="198" width="58" height="10" rx="5" fill={NAVY} opacity="0.25" />
            <path d="M352 312h168l-18 28H370z" fill={NAVY} />
            <path d="M430 78l52 20-52 20-52-20z" fill={ORANGE} />
            <rect x="478" y="96" width="6" height="28" rx="3" fill={NAVY} />
        </Frame>
    ),
    healthcare: (
        <Frame tone="#e8f2ef">
            <rect x="92" y="92" width="250" height="230" rx="22" fill={WHITE} />
            <rect x="92" y="92" width="250" height="54" rx="22" fill={NAVY} />
            <rect x="92" y="124" width="250" height="22" fill={NAVY} />
            <circle cx="124" cy="119" r="8" fill={ORANGE} />
            <circle cx="148" cy="119" r="8" fill="#f4c27a" />
            <rect x="122" y="172" width="54" height="46" rx="8" fill="#e7eef6" />
            <rect x="188" y="172" width="54" height="46" rx="8" fill="#e7eef6" />
            <rect x="254" y="172" width="54" height="46" rx="8" fill={ORANGE} opacity="0.85" />
            <rect x="122" y="232" width="54" height="46" rx="8" fill="#e7eef6" />
            <rect x="188" y="232" width="54" height="46" rx="8" fill="#e7eef6" />
            <rect x="254" y="232" width="54" height="46" rx="8" fill="#e7eef6" />
            <circle cx="430" cy="196" r="92" fill={NAVY} />
            <rect x="414" y="142" width="32" height="108" rx="10" fill={WHITE} />
            <rect x="376" y="180" width="108" height="32" rx="10" fill={WHITE} />
            <circle cx="430" cy="196" r="18" fill={ORANGE} />
        </Frame>
    ),
    fintech: (
        <Frame tone="#e8eef6">
            <rect x="86" y="108" width="250" height="158" rx="20" fill={NAVY} />
            <rect x="86" y="146" width="250" height="28" fill={ORANGE} />
            <rect x="112" y="196" width="78" height="18" rx="9" fill="#f4c27a" />
            <circle cx="292" cy="228" r="16" fill={ORANGE} />
            <circle cx="268" cy="228" r="16" fill="#f4c27a" opacity="0.85" />
            <rect x="292" y="86" width="250" height="230" rx="22" fill={WHITE} />
            <rect x="320" y="236" width="28" height="52" rx="6" fill="#d5deea" />
            <rect x="360" y="204" width="28" height="84" rx="6" fill="#c3d0e0" />
            <rect x="400" y="168" width="28" height="120" rx="6" fill={NAVY} />
            <rect x="440" y="188" width="28" height="100" rx="6" fill={ORANGE} />
            <rect x="480" y="148" width="28" height="140" rx="6" fill={NAVY} opacity="0.8" />
            <path d="M430 58l58 22v36c0 38-24 62-58 74-34-12-58-36-58-74V80z" fill={ORANGE} />
            <path d="M430 84l34 13v22c0 22-14 38-34 46-20-8-34-24-34-46V97z" fill={NAVY} />
        </Frame>
    ),
    'retail-ecommerce': (
        <Frame tone="#f4efe8">
            <rect x="86" y="168" width="150" height="120" rx="12" fill={ORANGE} />
            <path d="M86 168h150l-18-42H104z" fill={NAVY} />
            <rect x="146" y="206" width="30" height="82" fill="#fff4e4" />
            <rect x="258" y="196" width="128" height="102" rx="12" fill={NAVY} />
            <path d="M258 196h128l-14-34H272z" fill="#1d3b63" />
            <rect x="308" y="228" width="28" height="70" fill={ORANGE} />
            <rect x="404" y="96" width="156" height="210" rx="22" fill={WHITE} />
            <rect x="428" y="124" width="108" height="78" rx="10" fill="#e7eef6" />
            <circle cx="482" cy="163" r="22" fill={ORANGE} />
            <rect x="428" y="220" width="108" height="12" rx="6" fill="#d5deea" />
            <rect x="428" y="244" width="78" height="12" rx="6" fill="#d5deea" />
            <rect x="428" y="268" width="92" height="16" rx="8" fill={NAVY} />
            <path d="M118 108c0-22 22-40 48-40s48 18 48 40" fill="none" stroke={NAVY} strokeWidth="12" strokeLinecap="round" />
            <rect x="104" y="108" width="124" height="46" rx="12" fill={CREAM} stroke={NAVY} strokeWidth="8" />
        </Frame>
    ),
    'real-estate': (
        <Frame tone="#e9eef4">
            <rect x="92" y="168" width="168" height="154" rx="8" fill={NAVY} />
            <path d="M78 176l98-78 98 78z" fill={ORANGE} />
            <rect x="128" y="214" width="36" height="48" rx="4" fill="#f4c27a" />
            <rect x="180" y="214" width="36" height="48" rx="4" fill="#dfe8f2" />
            <rect x="154" y="274" width="44" height="48" fill={WHITE} />
            <rect x="286" y="128" width="112" height="194" rx="8" fill="#1d3b63" />
            <rect x="306" y="150" width="28" height="28" rx="4" fill="#f4c27a" />
            <rect x="348" y="150" width="28" height="28" rx="4" fill="#dfe8f2" />
            <rect x="306" y="192" width="28" height="28" rx="4" fill="#dfe8f2" />
            <rect x="348" y="192" width="28" height="28" rx="4" fill={ORANGE} />
            <rect x="306" y="234" width="28" height="28" rx="4" fill="#dfe8f2" />
            <rect x="348" y="234" width="28" height="28" rx="4" fill="#dfe8f2" />
            <circle cx="500" cy="168" r="46" fill={ORANGE} />
            <circle cx="500" cy="168" r="18" fill={WHITE} />
            <path d="M500 214v58" stroke={NAVY} strokeWidth="14" strokeLinecap="round" />
            <circle cx="500" cy="286" r="16" fill={NAVY} />
            <rect x="430" y="300" width="140" height="18" rx="9" fill={NAVY} opacity="0.18" />
        </Frame>
    ),
    'hospitality-travel': (
        <Frame tone="#f3eee6">
            <rect x="78" y="148" width="250" height="176" rx="10" fill={NAVY} />
            <rect x="78" y="118" width="250" height="42" rx="10" fill={ORANGE} />
            <rect x="104" y="176" width="46" height="52" rx="6" fill="#f4c27a" />
            <rect x="168" y="176" width="46" height="52" rx="6" fill="#dfe8f2" />
            <rect x="232" y="176" width="46" height="52" rx="6" fill="#dfe8f2" />
            <rect x="104" y="244" width="46" height="52" rx="6" fill="#dfe8f2" />
            <rect x="168" y="244" width="46" height="80" rx="6" fill={WHITE} />
            <rect x="232" y="244" width="46" height="52" rx="6" fill={ORANGE} opacity="0.8" />
            <rect x="360" y="176" width="196" height="132" rx="18" fill={WHITE} />
            <rect x="360" y="156" width="196" height="36" rx="14" fill={ORANGE} />
            <path d="M404 156v-28c0-22 24-36 54-36s54 14 54 36v28" fill="none" stroke={NAVY} strokeWidth="12" />
            <circle cx="458" cy="236" r="16" fill={NAVY} opacity="0.2" />
            <circle cx="390" cy="92" r="28" fill={ORANGE} opacity="0.85" />
            <path d="M372 118c18 22 46 28 72 16" fill="none" stroke={NAVY} strokeWidth="8" strokeLinecap="round" />
        </Frame>
    ),
    manufacturing: (
        <Frame tone="#e8edf2">
            <rect x="78" y="188" width="300" height="134" rx="8" fill={NAVY} />
            <path d="M78 188h70v-54h48v54h70v-54h48v54h64v134H78z" fill="#1d3b63" />
            <rect x="108" y="214" width="42" height="36" rx="4" fill="#f4c27a" />
            <rect x="166" y="214" width="42" height="36" rx="4" fill="#dfe8f2" />
            <rect x="224" y="214" width="42" height="36" rx="4" fill={ORANGE} />
            <rect x="282" y="214" width="42" height="36" rx="4" fill="#dfe8f2" />
            <rect x="168" y="268" width="64" height="54" fill={WHITE} />
            <circle cx="470" cy="196" r="78" fill={ORANGE} />
            <circle cx="470" cy="196" r="34" fill={NAVY} />
            <circle cx="470" cy="196" r="14" fill={WHITE} />
            <rect x="458" y="96" width="24" height="28" rx="4" fill={ORANGE} />
            <rect x="458" y="268" width="24" height="28" rx="4" fill={ORANGE} />
            <rect x="370" y="184" width="28" height="24" rx="4" fill={ORANGE} />
            <rect x="542" y="184" width="28" height="24" rx="4" fill={ORANGE} />
            <rect x="402" y="118" width="24" height="28" rx="4" fill={ORANGE} transform="rotate(-40 414 132)" />
            <rect x="514" y="246" width="24" height="28" rx="4" fill={ORANGE} transform="rotate(-40 526 260)" />
        </Frame>
    ),
    logistics: (
        <Frame tone="#e7eef4">
            <path d="M70 286c70-70 140-20 210-78 56-46 120-18 180-70" fill="none" stroke={ORANGE} strokeWidth="10" strokeLinecap="round" strokeDasharray="18 16" />
            <rect x="86" y="196" width="196" height="92" rx="14" fill={NAVY} />
            <rect x="282" y="222" width="92" height="66" rx="12" fill="#1d3b63" />
            <rect x="300" y="236" width="46" height="28" rx="6" fill="#dfe8f2" />
            <circle cx="142" cy="300" r="24" fill={ORANGE} />
            <circle cx="142" cy="300" r="10" fill={WHITE} />
            <circle cx="318" cy="300" r="24" fill={ORANGE} />
            <circle cx="318" cy="300" r="10" fill={WHITE} />
            <rect x="108" y="214" width="70" height="28" rx="6" fill="#f4c27a" />
            <rect x="430" y="168" width="92" height="78" rx="10" fill={ORANGE} />
            <path d="M430 168h92l-12-28h-68z" fill={NAVY} />
            <rect x="534" y="196" width="52" height="50" rx="8" fill={NAVY} />
            <circle cx="520" cy="112" r="28" fill={ORANGE} />
            <circle cx="520" cy="112" r="10" fill={WHITE} />
        </Frame>
    ),
    'technology-saas': (
        <Frame tone="#e8eef6">
            <rect x="78" y="78" width="300" height="230" rx="20" fill={WHITE} />
            <rect x="78" y="78" width="300" height="42" rx="20" fill={NAVY} />
            <rect x="78" y="104" width="300" height="16" fill={NAVY} />
            <circle cx="102" cy="99" r="6" fill={ORANGE} />
            <circle cx="122" cy="99" r="6" fill="#f4c27a" />
            <circle cx="142" cy="99" r="6" fill="#dfe8f2" />
            <rect x="104" y="146" width="118" height="70" rx="10" fill="#e7eef6" />
            <rect x="238" y="146" width="112" height="28" rx="8" fill={ORANGE} />
            <rect x="238" y="186" width="112" height="14" rx="7" fill="#d5deea" />
            <rect x="104" y="232" width="246" height="14" rx="7" fill="#d5deea" />
            <rect x="104" y="258" width="180" height="14" rx="7" fill="#e7eef6" />
            <circle cx="470" cy="150" r="28" fill={ORANGE} />
            <circle cx="530" cy="230" r="22" fill={NAVY} />
            <circle cx="430" cy="268" r="18" fill="#1d3b63" />
            <path d="M470 150L530 230 430 268" fill="none" stroke={NAVY} strokeWidth="6" opacity="0.35" />
            <rect x="196" y="322" width="64" height="12" rx="6" fill={NAVY} opacity="0.25" />
        </Frame>
    ),
    'professional-services': (
        <Frame tone="#f1eee8">
            <rect x="96" y="128" width="210" height="168" rx="18" fill={NAVY} />
            <rect x="168" y="104" width="66" height="36" rx="10" fill={ORANGE} />
            <rect x="128" y="176" width="146" height="14" rx="7" fill="#f4c27a" />
            <rect x="128" y="206" width="112" height="12" rx="6" fill="#dfe8f2" />
            <rect x="128" y="232" width="128" height="12" rx="6" fill="#dfe8f2" />
            <rect x="340" y="92" width="168" height="214" rx="14" fill={WHITE} />
            <rect x="364" y="122" width="120" height="12" rx="6" fill={NAVY} opacity="0.45" />
            <rect x="364" y="150" width="96" height="10" rx="5" fill="#d5deea" />
            <rect x="364" y="174" width="112" height="10" rx="5" fill="#d5deea" />
            <rect x="364" y="198" width="84" height="10" rx="5" fill="#d5deea" />
            <rect x="364" y="230" width="120" height="42" rx="8" fill="#e7eef6" />
            <circle cx="392" cy="314" r="22" fill={ORANGE} />
            <circle cx="444" cy="314" r="22" fill={NAVY} />
            <path d="M392 292c12-18 32-18 44 0" fill="none" stroke={NAVY} strokeWidth="8" strokeLinecap="round" />
        </Frame>
    ),
};

const IndustrySectorArt = ({ slug }) => art[slug] || art.education;

export default IndustrySectorArt;
