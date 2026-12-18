import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import './ScrollJump.css';

const NEAR_BOTTOM_PX = 420;

const ScrollJump = () => {
    const [nearBottom, setNearBottom] = useState(false);

    useEffect(() => {
        const onScroll = () => {
            const doc = document.documentElement;
            const remaining = doc.scrollHeight - (window.scrollY + window.innerHeight);
            setNearBottom(remaining < NEAR_BOTTOM_PX);
        };
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);
        return () => {
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onScroll);
        };
    }, []);

    const jump = () => {
        if (nearBottom) {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }
        const footer = document.getElementById('site-footer') || document.querySelector('footer');
        if (footer) footer.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
    };

    return (
        <button
            type="button"
            className={`scroll-jump${nearBottom ? ' is-up' : ''}`}
            onClick={jump}
            aria-label={nearBottom ? 'Back to top' : 'Jump to footer'}
        >
            {nearBottom ? <ChevronUp size={22} strokeWidth={2.2} aria-hidden="true" /> : <ChevronDown size={22} strokeWidth={2.2} aria-hidden="true" />}
        </button>
    );
};

export default ScrollJump;
