import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    X,
    Send,
    RotateCcw,
    ExternalLink,
    Briefcase,
    MonitorPlay,
    UserPlus,
    Handshake,
    Search,
    Headset,
    CircleHelp,
    Cpu,
    Globe2,
    Palette,
    Users,
    GraduationCap,
    BookOpen,
    Monitor,
    MapPin,
    Clapperboard,
    Building2,
    Sparkles,
} from 'lucide-react';
import { getWaOffice, whatsappLink } from '../data/company';
import { singleServiceLink } from '../data/links';
import KaiAvatar from './KaiAvatar';
import './KaiChat.css';

const DESKTOP_MQ = '(min-width: 901px)';
const BUBBLE_DELAY_MS = 30000;

const INTENTS = [
    { id: 'client', label: 'Client / project', enquiryType: 'General Enquiry', icon: Briefcase },
    { id: 'one-service', label: 'I need just one service', enquiryType: 'General Enquiry', icon: Sparkles },
    { id: 'product', label: 'Product demo', enquiryType: 'Product Demo', icon: MonitorPlay },
    { id: 'talent', label: 'Hire talent', enquiryType: 'Request Talent', icon: UserPlus },
    { id: 'partner', label: 'Partnership', enquiryType: 'Partnership', icon: Handshake },
    { id: 'job', label: 'Looking for a job', enquiryType: 'Careers', icon: Search },
    { id: 'support', label: 'Technical support', enquiryType: 'General Enquiry', icon: Headset },
    { id: 'unsure', label: "I'm not sure", enquiryType: 'General Enquiry', icon: CircleHelp },
];

const SERVICES = [
    { id: 'it', label: 'IT & Technology Solutions & Services', enquiryType: 'Technology Services', subject: 'India Technology Delivery', page: '/services/it-technology', icon: Cpu },
    { id: 'outsourcing', label: 'Outsourcing Solutions & Services', enquiryType: 'Global Outsourcing', subject: 'Global Outsourcing', page: '/services/business-outsourcing', icon: Globe2 },
    { id: 'media', label: 'Digital AI Media & Marketing Solutions', enquiryType: 'Global Outsourcing', subject: 'Digital AI Media & Marketing', page: '/services/ai-media-creative', icon: Palette },
    { id: 'hr', label: 'HR Solutions & Services', enquiryType: 'HR & Workforce', subject: 'Recruitment', page: '/services/hr-solutions', icon: Users },
    { id: 'edtech', label: 'EdTech Products & Solutions', enquiryType: 'Product Demo', subject: 'EdTech', page: '/services/edtech', icon: GraduationCap },
];

const PRODUCTS = [
    { id: 'learnx', label: 'LearnX', subject: 'LearnX', page: '/products/learnx', icon: BookOpen },
    { id: 'eduaitutors', label: 'EduAiTutors', subject: 'EduAiTutors', page: '/products/eduaitutors', icon: GraduationCap },
    { id: 'lms', label: 'AI-Powered LMS', subject: 'AI-Powered LMS', page: '/products/ai-powered-lms', icon: Monitor },
    { id: 'hr', label: 'Kam Global HR', subject: 'Kam Global HR', page: '/products/kam-global-hr', icon: Building2 },
];

const JOB_ROLES = [
    { id: 'technology', label: 'Technology', icon: Cpu },
    { id: 'operations', label: 'Operations', icon: Globe2 },
    { id: 'hr', label: 'HR', icon: Users },
    { id: 'media', label: 'AI & media', icon: Clapperboard },
    { id: 'edtech', label: 'EdTech', icon: GraduationCap },
    { id: 'other', label: 'Something else', icon: CircleHelp },
];

const emptyForm = { name: '', email: '', phone: '', company: '', note: '' };

const ChoiceButton = ({ icon: Icon, label, quiet = false, onClick }) => (
    <button type="button" className={quiet ? 'kai-choice--quiet' : undefined} onClick={onClick}>
        {Icon && (
            <span className="kai-choice-icon" aria-hidden="true">
                <Icon size={15} strokeWidth={2.1} />
            </span>
        )}
        <span className="kai-choice-label">{label}</span>
    </button>
);

const buildSubject = (memory) => {
    if (memory.product?.subject) return memory.product.subject;
    if (memory.service?.subject) return memory.service.subject;
    if (memory.intent === 'talent') return 'Request Talent';
    if (memory.intent === 'partner') return 'Partnership';
    if (memory.intent === 'job') return `Careers · ${memory.jobRole || 'General'}`;
    if (memory.intent === 'support') return 'Technical Support';
    return memory.intentLabel || 'Ask KAM enquiry';
};

const buildEnquiryType = (memory) => {
    if (memory.service?.enquiryType) return memory.service.enquiryType;
    if (memory.intent === 'product') return 'Product Demo';
    return INTENTS.find((item) => item.id === memory.intent)?.enquiryType || 'General Enquiry';
};

const buildMessage = (memory, form) => {
    const lines = [
        form.note?.trim() || 'Enquiry via Ask KAM on kamglobalai.com.',
        '',
        `Intent: ${memory.intentLabel || memory.intent}`,
        memory.service ? `Service: ${memory.service.label}` : null,
        memory.product ? `Product: ${memory.product.label}` : null,
        memory.jobRole ? `Role interest: ${memory.jobRole}` : null,
        `Region: ${memory.regionLabel || memory.region}`,
        `Preferred WhatsApp: ${memory.regionLabel || memory.region}`,
    ].filter(Boolean);
    return lines.join('\n');
};

const buildWaMessage = (memory, form, reference) => {
    const bits = [
        `Hello, I contacted KAM Global AI via Ask KAM.`,
        reference ? `Reference: ${reference}.` : null,
        `Name: ${form.name}.`,
        `Email: ${form.email}.`,
        form.phone ? `Phone: ${form.phone}.` : null,
        `Looking for: ${buildSubject(memory)}.`,
        form.note?.trim() ? `Note: ${form.note.trim()}` : null,
        `Please follow up. Thank you.`,
    ].filter(Boolean);
    return bits.join(' ');
};

const KaiChat = () => {
    const navigate = useNavigate();
    const panelRef = useRef(null);
    const logRef = useRef(null);
    const openedByUser = useRef(false);
    const [open, setOpen] = useState(false);
    const [bubble, setBubble] = useState(false);
    const [step, setStep] = useState('start');
    const [memory, setMemory] = useState({});
    const [turns, setTurns] = useState(() => [
        { role: 'kai', text: 'Hi — I am KAM. What brings you here today?' },
    ]);
    const [form, setForm] = useState(emptyForm);
    const [status, setStatus] = useState({ type: 'idle', message: '', reference: '' });

    const push = (userText, kaiText, nextStep, nextMemory) => {
        setMemory(nextMemory);
        setStep(nextStep);
        setTurns((existing) => [
            ...existing,
            ...(userText ? [{ role: 'user', text: userText }] : []),
            { role: 'kai', text: kaiText },
        ]);
    };

    const close = () => {
        sessionStorage.setItem('kai-dismissed', '1');
        setBubble(false);
        setOpen(false);
    };

    const dismissBubble = () => {
        sessionStorage.setItem('kai-dismissed', '1');
        setBubble(false);
    };

    const openFromBubble = () => {
        openedByUser.current = true;
        setBubble(false);
        setOpen(true);
    };

    const restart = () => {
        setMemory({});
        setStep('start');
        setForm(emptyForm);
        setStatus({ type: 'idle', message: '', reference: '' });
        setTurns([{ role: 'kai', text: 'Hi — I am KAM. What brings you here today?' }]);
    };

    const pickIntent = (intent) => {
        const nextMemory = { intent: intent.id, intentLabel: intent.label };
        if (intent.id === 'one-service') {
            sessionStorage.setItem('kai-dismissed', '1');
            setBubble(false);
            setOpen(false);
            navigate(singleServiceLink());
            return;
        }
        if (intent.id === 'client') {
            push(intent.label, 'Which service do you need?', 'service', nextMemory);
            return;
        }
        if (intent.id === 'product') {
            push(intent.label, 'Which product should we demo?', 'product', nextMemory);
            return;
        }
        if (intent.id === 'job') {
            push(intent.label, 'Which kind of role are you looking for?', 'job-role', nextMemory);
            return;
        }
        if (intent.id === 'support') {
            push(
                intent.label,
                'For technical support, share your details and we will route you to the right office WhatsApp. Or email itsupport@kamglobalai.com.',
                'region',
                nextMemory
            );
            return;
        }
        if (intent.id === 'unsure') {
            push(
                intent.label,
                'No problem. Are you closer to a client project, a product demo, hiring, a partnership, or a job?',
                'start',
                {}
            );
            return;
        }
        push(intent.label, 'Where should we reach you — India or World (GCC & global)?', 'region', nextMemory);
    };

    const pickService = (service) => {
        push(service.label, 'Where are you based — India or World (GCC & global)?', 'region', {
            ...memory,
            service,
            intentLabel: service.label,
        });
    };

    const pickProduct = (product) => {
        push(product.label, 'Where are you based — India or World (GCC & global)?', 'region', {
            ...memory,
            product,
            intentLabel: `${product.label} demo`,
        });
    };

    const pickJobRole = (role) => {
        push(role, 'Where are you based — India or World (GCC & global)?', 'region', {
            ...memory,
            jobRole: role,
        });
    };

    const pickRegion = (regionId) => {
        const office = getWaOffice(regionId);
        push(office.label, 'Share your details so we can save the enquiry and notify the team.', 'capture', {
            ...memory,
            region: office.id,
            regionLabel: office.label,
            waOffice: office,
        });
    };

    const submitLead = async (event) => {
        event.preventDefault();
        if (!form.name.trim() || !form.email.trim()) {
            setStatus({ type: 'error', message: 'Name and email are required.', reference: '' });
            return;
        }
        setStatus({ type: 'loading', message: 'Saving your enquiry…', reference: '' });

        const enquiryType = buildEnquiryType(memory);
        const subject = buildSubject(memory);
        const message = buildMessage(memory, form);
        const office = memory.waOffice || getWaOffice(memory.region);

        try {
            const response = await fetch('/api/contact', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: form.name.trim(),
                    email: form.email.trim(),
                    phone: form.phone.trim(),
                    company: form.company.trim(),
                    country: office.label,
                    enquiryType,
                    subject,
                    message,
                    consent: true,
                    details: {
                        source: 'Ask KAM',
                        region: office.label,
                        whatsappOffice: office.label,
                        whatsappNumber: office.phone,
                        intent: memory.intentLabel || memory.intent || '',
                        service: memory.service?.label || '',
                        product: memory.product?.label || '',
                        jobRole: memory.jobRole || '',
                    },
                }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                setStatus({ type: 'error', message: data.error || 'Could not save. Please try again.', reference: '' });
                return;
            }

            const reference = data.reference || '';
            const waHref = whatsappLink(buildWaMessage(memory, form, reference), office.whatsapp);
            setStatus({ type: 'success', message: 'Enquiry saved. The team is notified by email.', reference });
            setStep('done');
            setTurns((existing) => [
                ...existing,
                { role: 'user', text: 'Submit enquiry' },
                {
                    role: 'kai',
                    text: `Thanks ${form.name.trim().split(/\s+/)[0]}. Your enquiry is saved${reference ? ` (${reference})` : ''}. Email went to our team. Continue on WhatsApp ${office.label} so that office gets your message too.`,
                    waHref,
                    waLabel: `WhatsApp ${office.label}`,
                    pageHref: memory.product?.page || memory.service?.page || (memory.intent === 'job' ? '/careers' : null),
                    pageLabel: memory.product ? 'View product' : memory.service ? 'View service' : memory.intent === 'job' ? 'Browse careers' : null,
                },
            ]);
        } catch {
            setStatus({ type: 'error', message: 'Connection error. Please try again.', reference: '' });
        }
    };

    useEffect(() => {
        window.dispatchEvent(new CustomEvent('kam-kai-state', { detail: { open } }));
    }, [open]);

    useEffect(() => {
        const onToggle = () => {
            setOpen((prev) => {
                if (prev) {
                    sessionStorage.setItem('kai-dismissed', '1');
                    setBubble(false);
                    return false;
                }
                openedByUser.current = true;
                setBubble(false);
                return true;
            });
        };
        window.addEventListener('kam-kai-toggle', onToggle);
        return () => window.removeEventListener('kam-kai-toggle', onToggle);
    }, []);

    useEffect(() => {
        if (sessionStorage.getItem('kai-dismissed')) return undefined;

        const isDesktop = () => window.matchMedia(DESKTOP_MQ).matches;
        let delayTimer;
        let consentWait;

        const showBubble = () => {
            if (sessionStorage.getItem('kai-dismissed')) return;
            if (!isDesktop()) return;
            setOpen((isOpen) => {
                if (!isOpen) setBubble(true);
                return isOpen;
            });
        };

        const arm = () => {
            if (!isDesktop()) return;
            delayTimer = window.setTimeout(showBubble, BUBBLE_DELAY_MS);
        };

        const onExitIntent = (event) => {
            if (event.clientY > 0) return;
            showBubble();
        };

        const onResize = () => {
            if (!isDesktop()) setBubble(false);
        };

        if (localStorage.getItem('kamglobal_cookie_consent')) {
            arm();
        } else {
            consentWait = window.setInterval(() => {
                if (!localStorage.getItem('kamglobal_cookie_consent')) return;
                window.clearInterval(consentWait);
                arm();
            }, 400);
        }

        document.addEventListener('mouseout', onExitIntent);
        window.addEventListener('resize', onResize);

        return () => {
            window.clearTimeout(delayTimer);
            window.clearInterval(consentWait);
            document.removeEventListener('mouseout', onExitIntent);
            window.removeEventListener('resize', onResize);
        };
    }, []);

    useEffect(() => {
        if (open) setBubble(false);
    }, [open]);

    useEffect(() => {
        if (!open) return undefined;
        const onKey = (event) => {
            if (event.key === 'Escape') close();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open]);

    useEffect(() => {
        if (open && openedByUser.current) panelRef.current?.focus();
    }, [open]);

    useEffect(() => {
        const log = logRef.current;
        if (!open || !log) return;
        log.scrollTop = log.scrollHeight;
    }, [open, turns, step, status.type]);

    if (!open) {
        if (!bubble) return null;
        return (
            <aside className="kai-nudge" role="dialog" aria-label="Need help choosing a service?">
                <button type="button" className="kai-nudge-open" onClick={openFromBubble}>
                    <span className="kai-nudge-avatar" aria-hidden="true">
                        <KaiAvatar size={36} />
                    </span>
                    <span className="kai-nudge-copy">
                        <strong>Need help choosing a service?</strong>
                        <small>Ask KAM — I can point you to the right team.</small>
                    </span>
                </button>
                <button type="button" className="kai-nudge-close" onClick={dismissBubble} aria-label="Dismiss help tip">
                    <X size={14} aria-hidden="true" />
                </button>
            </aside>
        );
    }

    const last = turns[turns.length - 1];

    return (
        <section
            className="kai-panel"
            role="dialog"
            aria-labelledby="kai-title"
            aria-describedby="kai-tag"
            ref={panelRef}
            tabIndex={-1}
        >
            <div className="kai-panel-glow" aria-hidden="true" />
            <header className="kai-head">
                <div className="kai-id">
                    <span className="kai-orb kai-orb--avatar" aria-hidden="true">
                        <KaiAvatar size={40} />
                    </span>
                    <div>
                        <div className="kai-title-row">
                            <p id="kai-title" className="kai-name">Ask KAM</p>
                            <span className="kai-live">
                                <i /> Online
                            </span>
                        </div>
                        <p id="kai-tag" className="kai-tag">Your AI guide · routes to our team</p>
                    </div>
                </div>
                <div className="kai-head-actions">
                    {step !== 'start' && (
                        <button type="button" className="kai-icon-btn" onClick={restart} aria-label="Start again">
                            <RotateCcw size={15} aria-hidden="true" />
                        </button>
                    )}
                    <button type="button" className="kai-icon-btn" onClick={close} aria-label="Close Ask KAM">
                        <X size={16} aria-hidden="true" />
                    </button>
                </div>
            </header>

            <div className="kai-log" ref={logRef}>
                {turns.map((turn, index) => (
                    <div
                        key={`${turn.role}-${index}`}
                        className={`kai-msg kai-msg--${turn.role}`}
                        aria-live={index === turns.length - 1 ? 'polite' : undefined}
                    >
                        {turn.role === 'kai' && (
                            <span className="kai-msg-mark" aria-hidden="true">
                                <KaiAvatar size={18} animated={false} />
                            </span>
                        )}
                        <p>{turn.text}</p>
                        {turn.waHref && (
                            <a className="kai-wa-cta" href={turn.waHref} target="_blank" rel="noopener noreferrer">
                                {turn.waLabel || 'Continue on WhatsApp'} <ExternalLink size={14} aria-hidden="true" />
                            </a>
                        )}
                        {turn.pageHref && (
                            <Link className="kai-page-cta" to={turn.pageHref} onClick={() => setOpen(false)}>
                                {turn.pageLabel}
                            </Link>
                        )}
                    </div>
                ))}

                {step === 'start' && (
                    <div className="kai-choices" role="group" aria-label="What brings you here">
                        {INTENTS.map((intent) => (
                            <ChoiceButton
                                key={intent.id}
                                icon={intent.icon}
                                label={intent.label}
                                quiet={intent.id === 'unsure'}
                                onClick={() => pickIntent(intent)}
                            />
                        ))}
                    </div>
                )}

                {step === 'service' && (
                    <div className="kai-choices" role="group" aria-label="Services">
                        {SERVICES.map((service) => (
                            <ChoiceButton
                                key={service.id}
                                icon={service.icon}
                                label={service.label}
                                onClick={() => pickService(service)}
                            />
                        ))}
                    </div>
                )}

                {step === 'product' && (
                    <div className="kai-choices" role="group" aria-label="Products">
                        {PRODUCTS.map((product) => (
                            <ChoiceButton
                                key={product.id}
                                icon={product.icon}
                                label={product.label}
                                onClick={() => pickProduct(product)}
                            />
                        ))}
                    </div>
                )}

                {step === 'job-role' && (
                    <div className="kai-choices" role="group" aria-label="Role type">
                        {JOB_ROLES.map((role) => (
                            <ChoiceButton
                                key={role.id}
                                icon={role.icon}
                                label={role.label}
                                onClick={() => pickJobRole(role.label)}
                            />
                        ))}
                    </div>
                )}

                {step === 'region' && (
                    <div className="kai-choices kai-choices--region" role="group" aria-label="Your region">
                        <button type="button" onClick={() => pickRegion('india')}>
                            <span className="kai-choice-icon" aria-hidden="true">
                                <MapPin size={15} strokeWidth={2.1} />
                            </span>
                            <span className="kai-choice-copy">
                                <strong>India</strong>
                                <span>Delivery office WhatsApp</span>
                            </span>
                        </button>
                        <button type="button" onClick={() => pickRegion('world')}>
                            <span className="kai-choice-icon" aria-hidden="true">
                                <MapPin size={15} strokeWidth={2.1} />
                            </span>
                            <span className="kai-choice-copy">
                                <strong>World</strong>
                                <span>GCC &amp; global HQ WhatsApp</span>
                            </span>
                        </button>
                    </div>
                )}

                {step === 'capture' && (
                    <form className="kai-lead" onSubmit={submitLead}>
                        <label>
                            <span>Name *</span>
                            <input
                                name="name"
                                autoComplete="name"
                                value={form.name}
                                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                                required
                            />
                        </label>
                        <label>
                            <span>Email *</span>
                            <input
                                type="email"
                                name="email"
                                autoComplete="email"
                                value={form.email}
                                onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                                required
                            />
                        </label>
                        <label>
                            <span>Phone</span>
                            <input
                                name="phone"
                                autoComplete="tel"
                                value={form.phone}
                                onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                            />
                        </label>
                        <label>
                            <span>Company</span>
                            <input
                                name="company"
                                autoComplete="organization"
                                value={form.company}
                                onChange={(e) => setForm((prev) => ({ ...prev, company: e.target.value }))}
                            />
                        </label>
                        <label className="kai-lead-full">
                            <span>Short note</span>
                            <textarea
                                name="note"
                                rows={3}
                                maxLength={500}
                                placeholder="What do you need help with?"
                                value={form.note}
                                onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
                            />
                        </label>
                        {status.type === 'error' && <p className="kai-lead-status is-error">{status.message}</p>}
                        {status.type === 'loading' && <p className="kai-lead-status">{status.message}</p>}
                        <button type="submit" className="kai-lead-submit" disabled={status.type === 'loading'}>
                            <Send size={15} aria-hidden="true" /> Save &amp; notify team
                        </button>
                        <p className="kai-lead-note">
                            Saved to our enquiry inbox + email. Then you can message WhatsApp{' '}
                            {memory.regionLabel || 'office'} so that line receives it too.
                        </p>
                    </form>
                )}

                {step === 'done' && last?.waHref && (
                    <div className="kai-choices">
                        <ChoiceButton icon={RotateCcw} label="Ask something else" onClick={restart} />
                    </div>
                )}
            </div>
        </section>
    );
};

export default KaiChat;
