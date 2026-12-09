import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Menu,
  X,
  ChevronDown,
  GraduationCap,
  ArrowRight,
  ArrowUpRight,
  Rocket,
  HeartPulse,
  Landmark,
  ShoppingCart,
  Mail,
  Phone,
  Building2,
  Handshake,
  Linkedin,
  Instagram,
  Facebook,
} from 'lucide-react';
import { proposalLink, demoLink } from '../data/links';
import { COMPANY } from '../data/company';
import { serviceDivisions } from '../data/serviceCatalog';
import ServicesMegaMenu from './services-menu/ServicesMegaMenu';
import ProductsMegaMenu from './products-menu/ProductsMegaMenu';
import SimpleMegaMenu from './SimpleMegaMenu';
import MobileServicesMenu from './services-menu/MobileServicesMenu';
import './Header.css';

const SOCIAL_ICONS = {
  linkedin: Linkedin,
  instagram: Instagram,
  facebook: Facebook,
};

// Industry menu uses a short featured list. The full industry list stays in data/industries.js.
const moreTile = (all, featured, label, to) => {
  const rest = all.filter((a) => !featured.some((f) => f.path === a.path));
  return { label, to, total: all.length, count: rest.length, names: rest.map((r) => r.name) };
};

const list = (base, entries) => entries.map(([slug, name]) => ({ name, path: `${base}/${slug}` }));

const industriesAll = list('/industries', [
  ['education', 'Education & EdTech'],
  ['healthcare', 'Healthcare'],
  ['fintech', 'FinTech'],
  ['retail-ecommerce', 'Retail & E-commerce'],
  ['real-estate', 'Real Estate'],
  ['hospitality-travel', 'Hospitality & Travel'],
  ['manufacturing', 'Manufacturing'],
  ['logistics', 'Logistics'],
  ['technology-saas', 'Technology & SaaS'],
  ['professional-services', 'Professional Services'],
]);

const industriesFeatured = [
  { name: 'Education & EdTech', desc: 'Learning platforms & school ops', path: '/industries/education', icon: GraduationCap },
  { name: 'Healthcare', desc: 'Non-clinical tech & admin', path: '/industries/healthcare', icon: HeartPulse },
  { name: 'FinTech', desc: 'Secure digital workflows', path: '/industries/fintech', icon: Landmark },
  { name: 'Retail & E-commerce', desc: 'Commerce & fulfilment ops', path: '/industries/retail-ecommerce', icon: ShoppingCart },
  { name: 'Technology & SaaS', desc: 'Product delivery & CX', path: '/industries/technology-saas', icon: Rocket },
];

const navLinks = [
  { name: 'Home', path: '/' },
  {
    name: 'Services',
    path: '/services',
    servicesMenu: true,
    match: ['/services'],
  },
  {
    name: 'Products',
    path: '/products',
    intro: {
      eyebrow: 'Digital Products',
      title: 'Platforms we operate',
      text: 'Live products for education, workforce staffing, payroll and HR operations.',
      cta: { label: 'All products', to: '/products' },
    },
    products: true,
    feature: {
      title: 'See LearnX in action',
      text: 'School ERP, LMS & AI Studio — one platform.',
      cta: { label: 'Book a demo', to: demoLink('LearnX') },
    },
    items: [
      { name: 'LearnX', desc: 'School ERP + LMS + AI Studio', path: '/products/learnx', badge: 'Live', theme: 'learnx', site: 'https://learnx.school', domain: 'learnx.school' },
      { name: 'EduAiTutors', desc: 'NEET & JEE coaching', path: '/products/eduaitutors', badge: 'Live', theme: 'edu', site: 'https://eduaitutors.com', domain: 'eduaitutors.com' },
      { name: 'AI-Powered LMS', desc: 'Pre-KG to Grade 12', path: '/products/ai-powered-lms', badge: 'Live', theme: 'lms', site: 'https://kam.eduaitutors.online', domain: 'kam.eduaitutors.online' },
      { name: 'Kam Global HR', desc: 'Staffing, payroll & HRMS', path: '/products/kam-global-hr', badge: 'Live', theme: 'hr', site: 'https://kamglobalhr.com', domain: 'kamglobalhr.com' },
    ],
  },
  {
    name: 'Industries',
    path: '/industries',
    intro: {
      eyebrow: 'Industries',
      title: 'Sectors we support',
      text: 'Technology and operations adapted to how each sector works.',
      cta: { label: 'All industries', to: '/industries' },
    },
    feature: {
      title: 'Proof, not promises',
      text: 'How we deliver — and case studies we share.',
      cta: { label: 'Case studies', to: '/resources/case-studies' },
    },
    items: industriesFeatured,
    more: moreTile(industriesAll, industriesFeatured, 'View all industries', '/industries'),
  },
  {
    name: 'About Us',
    path: '/about',
    match: ['/about'],
    intro: {
      eyebrow: 'About Us',
      title: 'How we work with you',
      text: 'Pick the path that matches your relationship with KAM Global AI.',
      cta: { label: 'Company overview', to: '/about' },
    },
    feature: {
      eyebrow: 'Company',
      title: 'One group. Clear accountability.',
      text: 'Kuwait HQ, India delivery, and Philippines operations — one partner across technology, media, outsourcing and HR.',
      cta: { label: 'About the company', to: '/about' },
    },
    quickLinks: [
      { label: 'Leadership & teams', to: '/about#leadership' },
      { label: 'Careers', to: '/careers' },
      { label: 'Contact', to: '/contact' },
    ],
    items: [
      {
        name: 'For Clients',
        desc: 'How a client engagement is scoped and delivered',
        path: '/about#for-clients',
        icon: Building2,
        points: ['Discovery & scope', 'Delivery reviews', 'Named owners'],
      },
      {
        name: 'For Partners',
        desc: 'How a partnership is reviewed and agreed',
        path: '/about#for-partners',
        icon: Handshake,
        points: ['Channel fit', 'Delivery rules', 'Shared pipeline'],
      },
    ],
  },
  { name: 'Resources', path: '/resources', mobileOnly: true },
  { name: 'Careers', path: '/careers', mobileOnly: true },
];

const brandMark = (name) => {
  const clean = String(name || '').replace(/[^A-Za-z0-9]/g, ' ').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase() || 'AI';
};

const DropLinks = ({ items, onNavigate }) => (
  <ul className="sh-drop-list">
    {items.map((item) => {
      const Icon = item.icon;
      return (
        <li key={item.name}>
          <Link to={item.path} className="sh-drop-link" onClick={onNavigate}>
            <span className="sh-drop-icon" aria-hidden="true">
              {Icon ? <Icon size={16} strokeWidth={1.75} /> : brandMark(item.name)}
            </span>
            <span>
              <strong>
                {item.name}
                {item.badge && <span className="sh-badge">{item.badge}</span>}
              </strong>
              <small>{item.desc}</small>
            </span>
          </Link>
        </li>
      );
    })}
  </ul>
);

const Header = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [openMenu, setOpenMenu] = useState(null);
  const [mobileExpand, setMobileExpand] = useState(null);
  const closeTimer = useRef(null);
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 24);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional reset on route change
    setIsOpen(false);
    setOpenMenu(null);
    setMobileExpand(null);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : '';
    document.body.classList.toggle('drawer-open', isOpen);
    return () => {
      document.body.style.overflow = '';
      document.body.classList.remove('drawer-open');
    };
  }, [isOpen]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    if (path.includes('#')) return `${location.pathname}${location.hash}` === path;
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };
  const isLinkActive = (link) => (link.match || [link.path]).some(isActive);

  const openNow = (name) => {
    clearTimeout(closeTimer.current);
    setOpenMenu(name);
  };
  const toggleMenu = (name) => {
    clearTimeout(closeTimer.current);
    setOpenMenu((current) => (current === name ? null : name));
  };
  const closeSoon = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpenMenu(null), 140);
  };
  const closeAll = () => {
    clearTimeout(closeTimer.current);
    setIsOpen(false);
    setOpenMenu(null);
    setMobileExpand(null);
  };

  const desktopLinks = navLinks.filter((l) => !l.mobileOnly);

  return (
    <>
      <header className={`site-header${scrolled ? ' is-scrolled' : ''}${openMenu ? ' has-menu' : ''}`}>
        <div className="sh-topbar">
          <div className="sh-container sh-topbar-inner">
            <p className="sh-legal">
              <span className="sh-legal-name">{COMPANY.legalName}</span>
            </p>
            <nav className="sh-toplinks" aria-label="Utility">
              <Link to="/resources">Resources</Link>
              <Link to="/careers">Careers</Link>
              <a href={`mailto:${COMPANY.email}`}>
                <Mail size={12} aria-hidden="true" /> {COMPANY.email}
              </a>
              <a href={`tel:${COMPANY.tel}`}>
                <Phone size={12} aria-hidden="true" /> India {COMPANY.phone}
              </a>
              <a href={`tel:${COMPANY.kuwaitTel}`}>
                <Phone size={12} aria-hidden="true" /> Kuwait {COMPANY.kuwaitPhone}
              </a>
              {COMPANY.social.map(({ id, href, label }) => {
                const Icon = SOCIAL_ICONS[id];
                if (!Icon) return null;
                return (
                  <a
                    key={id}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className={`sh-toplink-social sh-toplink-social--${id}`}
                    title={label}
                    data-social={id}
                  >
                    <Icon size={13} strokeWidth={2.25} aria-hidden="true" />
                    <span>{label}</span>
                  </a>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="sh-main">
          <div className="sh-container sh-main-inner">
            <Link to="/" className="sh-brand" aria-label={`${COMPANY.brand} — home`}>
              <img
                src="/logo.png?v=7"
                alt=""
                className="sh-brand-mark"
                width={558}
                height={320}
                fetchpriority="high"
              />
            </Link>

            <nav className="sh-nav" aria-label="Primary">
              <ul className="sh-nav-list">
                {desktopLinks.map((link) => {
                  const hasMenu = Boolean(link.items || link.groups || link.servicesMenu);
                  const open = openMenu === link.name;
                  const menuId = `sh-menu-${link.name.replace(/\s+/g, '-').toLowerCase()}`;
                  return (
                    <li
                      key={link.name}
                      className={`sh-nav-item${open ? ' is-open' : ''}`}
                      onMouseEnter={hasMenu ? () => openNow(link.name) : undefined}
                      onMouseLeave={hasMenu ? closeSoon : undefined}
                    >
                      {hasMenu ? (
                        <button
                          type="button"
                          className={`sh-nav-link${isLinkActive(link) ? ' is-active' : ''}`}
                          aria-expanded={open}
                          aria-controls={menuId}
                          aria-haspopup="true"
                          onClick={() => toggleMenu(link.name)}
                        >
                          {link.name}
                          <ChevronDown size={14} className="sh-caret" aria-hidden="true" />
                        </button>
                      ) : (
                        <Link
                          to={link.path}
                          className={`sh-nav-link${isLinkActive(link) ? ' is-active' : ''}`}
                          onClick={closeAll}
                        >
                          {link.name}
                        </Link>
                      )}

                      {hasMenu && (
                        <div
                          id={menuId}
                          className={`sh-mega sh-mega--panel${link.servicesMenu ? ' is-services' : ''}${link.products ? ' is-products' : ''}${!link.servicesMenu && !link.products ? ' is-simple' : ''}`}
                          role="region"
                          aria-label={`${link.name} menu`}
                          inert={open ? undefined : ''}
                          onMouseEnter={() => openNow(link.name)}
                          onMouseLeave={closeSoon}
                          onBlur={(e) => {
                            if (!e.currentTarget.parentElement.contains(e.relatedTarget)) setOpenMenu(null);
                          }}
                        >
                          {link.servicesMenu ? (
                            <ServicesMegaMenu divisions={serviceDivisions} onNavigate={closeAll} />
                          ) : link.groups ? (
                            <div className="sh-container sh-drop">
                              <div className="sh-drop-cols">
                                {link.groups.map((g) => (
                                  <section key={g.id} className="sh-drop-col">
                                    <Link to={g.intro.cta.to} className="sh-drop-col-title" onClick={closeAll}>
                                      <g.icon size={16} aria-hidden="true" />
                                      {g.label}
                                      <ArrowUpRight size={14} aria-hidden="true" />
                                    </Link>
                                    <p>{g.short}</p>
                                    <DropLinks items={g.items} onNavigate={closeAll} />
                                  </section>
                                ))}
                              </div>
                            </div>
                          ) : link.products ? (
                            <ProductsMegaMenu link={link} onNavigate={closeAll} />
                          ) : (
                            <SimpleMegaMenu link={link} onNavigate={closeAll} />
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className="sh-actions">
              <Link to="/contact" className={`sh-cta sh-cta--bar${isActive('/contact') ? ' is-active' : ''}`}>
                Contact
              </Link>
              <button
                type="button"
                className="sh-burger"
                onClick={() => setIsOpen(true)}
                aria-label="Open menu"
                aria-expanded={isOpen}
                aria-controls="sh-drawer"
              >
                <Menu size={22} />
              </button>
            </div>
          </div>
        </div>
      </header>

      <div
        className={`sh-overlay${openMenu ? ' is-visible' : ''}`}
        aria-hidden="true"
        onClick={closeAll}
      />

      <div
        className={`sh-drawer-backdrop${isOpen ? ' is-open' : ''}`}
        onClick={closeAll}
        aria-hidden="true"
      />
      <aside
        id="sh-drawer"
        className={`sh-drawer${isOpen ? ' is-open' : ''}`}
        aria-hidden={!isOpen}
        aria-label="Site menu"
        inert={isOpen ? undefined : ''}
      >
        <div className="sh-drawer-head">
          <Link to="/" className="sh-brand sh-brand--drawer" onClick={closeAll} aria-label={`${COMPANY.brand} — home`}>
            <img src="/logo.png?v=7" alt="" className="sh-brand-mark" width={558} height={320} />
          </Link>
          <button type="button" className="sh-drawer-close" onClick={closeAll} aria-label="Close menu">
            <X size={22} />
          </button>
        </div>

        <nav className="sh-drawer-nav" aria-label="Mobile">
          {navLinks.map((link) =>
            link.items || link.groups || link.servicesMenu ? (
              <div key={link.name} className={`sh-drawer-group${mobileExpand === link.name ? ' is-open' : ''}`}>
                <button
                  type="button"
                  className={`sh-drawer-link${isLinkActive(link) ? ' is-active' : ''}`}
                  onClick={() => setMobileExpand(mobileExpand === link.name ? null : link.name)}
                  aria-expanded={mobileExpand === link.name}
                >
                  <span>{link.name}</span>
                  <ChevronDown size={18} className="sh-caret" aria-hidden="true" />
                </button>
                <div className="sh-drawer-sub">
                  <div className="sh-drawer-sub-inner">
                    {link.servicesMenu ? (
                      <MobileServicesMenu divisions={serviceDivisions} onNavigate={closeAll} />
                    ) : (link.groups || [{ id: link.name, intro: link.intro, items: link.items, more: link.more }]).map((g) => (
                      <div key={g.id} className={link.groups ? 'sh-drawer-subgroup' : undefined}>
                        {link.groups && (
                          <span className="sh-drawer-subgroup-label">
                            <g.icon size={15} aria-hidden="true" /> {g.label}
                          </span>
                        )}
                        {g.more?.to !== g.intro.cta.to && (
                          <Link to={g.intro.cta.to} className="sh-drawer-overview" onClick={closeAll}>
                            {g.intro.cta.label} <ArrowRight size={14} aria-hidden="true" />
                          </Link>
                        )}
                        {g.items.map((item) => {
                          const Icon = item.icon;
                          return (
                            <Link key={item.name} to={item.path} className="sh-drawer-item" onClick={closeAll}>
                              {item.logo ? (
                                <img className="sh-drawer-logo" src={item.logo} alt="" />
                              ) : Icon ? (
                                <Icon size={16} aria-hidden="true" />
                              ) : (
                                <span className="sh-drawer-mark" aria-hidden="true">{brandMark(item.name)}</span>
                              )}
                              <span>
                                <strong>
                                  {item.name}
                                  {item.badge && <span className="sh-badge">{item.badge}</span>}
                                </strong>
                                <em>{item.desc}</em>
                              </span>
                            </Link>
                          );
                        })}
                        {g.more && (
                          <Link to={g.more.to} className="sh-drawer-more" onClick={closeAll}>
                            <span>{g.more.label}</span>
                            <b>{g.more.total}</b>
                            <ArrowRight size={14} aria-hidden="true" />
                          </Link>
                        )}
                        {g.items.some((item) => item.site) && (
                          <div className="sh-drawer-sites">
                            {g.items.filter((item) => item.site).map((item) => (
                              <a key={item.site} href={item.site} target="_blank" rel="noopener noreferrer" className={`sh-drawer-site sh-prod--${item.theme}`}>
                                {item.domain} <ArrowUpRight size={12} aria-hidden="true" />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <Link
                key={link.name}
                to={link.path}
                className={`sh-drawer-link${isActive(link.path) ? ' is-active' : ''}`}
                onClick={closeAll}
              >
                {link.name}
              </Link>
            )
          )}
        </nav>

        <div className="sh-drawer-foot">
          <Link to={proposalLink()} className="sh-cta sh-cta--block" onClick={closeAll}>
            Get a Proposal <ArrowRight size={15} aria-hidden="true" />
          </Link>
          <Link to="/contact" className="sh-drawer-secondary" onClick={closeAll}>
            Contact us
          </Link>
          <div className="sh-drawer-meta">
            <div className="sh-drawer-contact">
              <a href={`mailto:${COMPANY.email}`}>
                <Mail size={15} aria-hidden="true" />
                <span>{COMPANY.email}</span>
              </a>
              <a href={`tel:${COMPANY.tel}`}>
                <Phone size={15} aria-hidden="true" />
                <span>India {COMPANY.phone}</span>
              </a>
              <a href={`tel:${COMPANY.kuwaitTel}`}>
                <Phone size={15} aria-hidden="true" />
                <span>Kuwait {COMPANY.kuwaitPhone}</span>
              </a>
            </div>
            <div className="sh-drawer-social" aria-label="Social media">
              {COMPANY.social.map(({ id, href, label }) => {
                const Icon = SOCIAL_ICONS[id];
                if (!Icon) return null;
                return (
                  <a
                    key={id}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`sh-drawer-social-link sh-drawer-social-link--${id}`}
                    aria-label={label}
                  >
                    <Icon size={16} strokeWidth={2.1} aria-hidden="true" />
                    <span>{label}</span>
                  </a>
                );
              })}
            </div>
          </div>
          <p className="sh-drawer-legal">{COMPANY.legalName}</p>
        </div>
      </aside>
    </>
  );
};

export default Header;
