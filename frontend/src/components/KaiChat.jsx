import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Send, RotateCcw, ExternalLink } from 'lucide-react';
import { getWaOffice, whatsappLink } from '../data/company';
import KaiAvatar from './KaiAvatar';
import './KaiChat.css';

const INTENTS = [
    { id: 'client', label: 'Client / project', enquiryType: 'General Enquiry' },
    { id: 'product', label: 'Product demo', enquiryType: 'Product Demo' },
    { id: 'talent', label: 'Hire talent', enquiryType: 'Request Talent' },
    { id: 'partner', label: 'Partnership', enquiryType: 'Partnership' },
    { id: 'job', label: 'Looking for a job', enquiryType: 'Careers' },
    { id: 'support', label: 'Technical support', enquiryType: 'General Enquiry' },
    { id: 'unsure', label: "I'm not sure", enquiryType: 'General Enquiry' },
];

const SERVICES = [
    { id: 'it', label: 'IT & Technology', enquiryType: 'Technology Services', subject: 'India Technology Delivery', page: '/services/it-technology' },
    { id: 'outsourcing', label: 'Global Outsourcing', enquiryType: 'Global Outsourcing', subject: 'Global Outsourcing', page: '/services/business-outsourcing' },
    { id: 'media', label: 'AI Media & Creative', enquiryType: 'Global Outsourcing', subject: 'Digital Marketing & Creative', page: '/services/ai-media-creative' },
    { id: 'hr', label: 'HR & Workforce', enquiryType: 'HR & Workforce', subject: 'Recruitment', page: '/services/hr-solutions' },
    { id: 'edtech', label: 'EdTech services', enquiryType: 'Product Demo', subject: 'EdTech', page: '/services/edtech' },
];

const PRODUCTS = [
    { id: 'learnx', label: 'LearnX', subject: 'LearnX', page: '/products/learnx' },
    { id: 'eduaitutors', label: 'EduAiTutors', subject: 'EduAiTutors', page: '/products/eduaitutors' },
    { id: 'lms', label: 'AI-Powered LMS', subject: 'AI-Powered LMS', page: '/products/ai-powered-lms' },
    { id: 'hr', label: 'Kam Global HR', subject: 'Kam Global HR', page: '/products/kam-global-hr' },
];

const JOB_ROLES = ['Technology', 'Operations', 'HR', 'AI & media', 'EdTech', 'Something else'];

const emptyForm = { name: '', email: '', phone: '', company: '', note: '' };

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
    const panelRef = useRef(null);
    const logRef = useRef(null);
    const openedByUser = useRef(false);
    const [open, setOpen] = useState(false);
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
        setOpen(false);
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
                    return false;
                }
                openedByUser.current = true;
                return true;
            });
        };
        window.addEventListener('kam-kai-toggle', onToggle);
        return () => window.removeEventListener('kam-kai-toggle', onToggle);
    }, []);

    useEffect(() => {
        if (sessionStorage.getItem('kai-dismissed')) return undefined;
        let openTimer;
        const arm = () => {
            openTimer = window.setTimeout(() => setOpen(true), 900);
        };
        if (localStorage.getItem('kamglobal_cookie_consent')) {
            arm();
            return () => window.clearTimeout(openTimer);
        }
        const wait = window.setInterval(() => {
            if (!localStorage.getItem('kamglobal_cookie_consent')) return;
            window.clearInterval(wait);
            arm();
        }, 400);
        return () => {
            window.clearInterval(wait);
            window.clearTimeout(openTimer);
        };
    }, []);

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

    if (!open) return null;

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
            <div className="kai-panel-grid" aria-hidden="true" />
            <header className="kai-head">
                <div className="kai-id">
                    <span className="kai-orb kai-orb--avatar" aria-hidden="true">
                        <KaiAvatar size={44} />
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
                            <button key={intent.id} type="button" onClick={() => pickIntent(intent)}>
                                {intent.label}
                            </button>
                        ))}
                    </div>
                )}

                {step === 'service' && (
                    <div className="kai-choices" role="group" aria-label="Services">
                        {SERVICES.map((service) => (
                            <button key={service.id} type="button" onClick={() => pickService(service)}>
                                {service.label}
                            </button>
                        ))}
                    </div>
                )}

                {step === 'product' && (
                    <div className="kai-choices" role="group" aria-label="Products">
                        {PRODUCTS.map((product) => (
                            <button key={product.id} type="button" onClick={() => pickProduct(product)}>
                                {product.label}
                            </button>
                        ))}
                    </div>
                )}

                {step === 'job-role' && (
                    <div className="kai-choices" role="group" aria-label="Role type">
                        {JOB_ROLES.map((role) => (
                            <button key={role} type="button" onClick={() => pickJobRole(role)}>
                                {role}
                            </button>
                        ))}
                    </div>
                )}

                {step === 'region' && (
                    <div className="kai-choices kai-choices--region" role="group" aria-label="Your region">
                        <button type="button" onClick={() => pickRegion('india')}>
                            <strong>India</strong>
                            <span>Delivery office WhatsApp</span>
                        </button>
                        <button type="button" onClick={() => pickRegion('world')}>
                            <strong>World</strong>
                            <span>GCC &amp; global HQ WhatsApp</span>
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
                        <button type="button" onClick={restart}>
                            Ask something else
                        </button>
                    </div>
                )}
            </div>
        </section>
    );
};

export default KaiChat;
