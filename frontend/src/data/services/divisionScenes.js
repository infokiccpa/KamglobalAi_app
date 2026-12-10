import { divisionHeroes } from './divisionHeroes';

/** Shared illustrative scenes for the five service divisions. */
export const divisionScenes = {
    'it-technology': {
        image: '/images/hero-generated/hx-svc-it-scene-v9.jpg',
        alt: 'Server racks, cloud platforms and connected workstations for technology services',
    },
    'ai-media-creative': {
        image: '/images/hero-generated/hx-svc-media-scene-v9.jpg',
        alt: 'Camera, film reel, microphone and editing tools for brand, video and content',
    },
    'business-outsourcing': {
        image: '/images/hero-generated/hx-svc-outsourcing-scene-v9.jpg',
        alt: 'Global operations desks, support teams and document workflows for outsourcing',
    },
    'hr-solutions': {
        image: '/images/hero-generated/hx-svc-hr-scene-v9.jpg',
        alt: 'Hiring, staffing, payroll and workforce panels for HR solutions',
    },
    edtech: {
        image: '/images/hero-generated/hx-svc-edtech-scene-v9.jpg',
        alt: 'Laptop, books, graduation cap and learning progress panels for education platforms',
    },
};

/** Category page image → division hero photo → shared scene. */
export const resolveCategoryBanner = (divisionId, category) => {
    const page = category?.page;
    if (page?.image) {
        return {
            image: page.image,
            alt: page.imageAlt || category.title,
        };
    }
    const hero = divisionHeroes[divisionId];
    if (hero?.image) {
        return {
            image: hero.image,
            alt: hero.alt || category?.title || 'Service overview',
        };
    }
    const scene = divisionScenes[divisionId];
    if (scene?.image) {
        return {
            image: scene.image,
            alt: scene.alt,
        };
    }
    return null;
};
