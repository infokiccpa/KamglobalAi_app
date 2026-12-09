import { Fragment } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Compass, Gauge, Target, UserCog } from 'lucide-react';
import { Seo, PageHero, Section, Steps, CtaBand } from '../components/page/PageKit';
import { getEngagementModel, ENGAGEMENT_NEXT_STEPS } from '../data/engagementModels';
import { contactLink, discoveryLink, proposalLink } from '../data/links';
import NotFound from './NotFound';
import './EngagementModelDetail.css';

const SIDE_LABEL = { client: 'You', kam: 'KAM Global AI', shared: 'Together' };

const easeOut = [0.22, 1, 0.36, 1];

const reveal = {
    initial: { opacity: 0, y: 20 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: '-70px' },
    transition: { duration: 0.5, ease: easeOut },
};

const staggerParent = {
    hidden: {},
    show: { transition: { staggerChildren: 0.1, delayChildren: 0.05 } },
};

const staggerItem = {
    hidden: { opacity: 0, y: 18, scale: 0.97 },
    show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.45, ease: easeOut } },
};

const AtAGlance = ({ model }) => {
    const Icon = model.icon;
    const rows = [
        { icon: Target, label: 'Best for', value: model.compare.bestFor },
        { icon: UserCog, label: 'Who directs the work', value: model.compare.direction },
        { icon: Gauge, label: 'Engagement shape', value: model.compare.shape },
    ];
    return (
        <motion.div
            className="em-glance"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.12, ease: easeOut }}
            whileHover={{ y: -4 }}
        >
            <div className="em-glance-head">
                <span className="em-glance-icon" aria-hidden="true"><Icon size={20} /></span>
                <span>
                    <small>At a glance</small>
                    <strong>{model.name}</strong>
                </span>
            </div>
            <dl className="em-glance-rows">
                {rows.map((r, i) => (
                    <motion.div
                        key={r.label}
                        className="em-glance-row"
                        initial={{ opacity: 0, x: 12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.4, delay: 0.28 + i * 0.08, ease: easeOut }}
                    >
                        <dt><r.icon size={15} aria-hidden="true" /> {r.label}</dt>
                        <dd>{r.value}</dd>
                    </motion.div>
                ))}
            </dl>
        </motion.div>
    );
};

const RoleFlow = ({ nodes }) => (
    <motion.ol
        className="em-flow"
        variants={staggerParent}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: '-60px' }}
    >
        {nodes.map((n, i) => (
            <Fragment key={n.label}>
                <motion.li
                    className={`em-flow-node em-flow-node--${n.side || 'shared'}`}
                    variants={staggerItem}
                    whileHover={{ y: -5, transition: { duration: 0.2 } }}
                >
                    <span className="em-flow-index" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                    <span className="em-flow-side">{SIDE_LABEL[n.side] || SIDE_LABEL.shared}</span>
                    <span className="em-flow-icon" aria-hidden="true"><n.icon size={20} strokeWidth={1.75} /></span>
                    <strong>{n.label}</strong>
                    <span className="em-flow-sub">{n.sub}</span>
                </motion.li>
                {i < nodes.length - 1 && (
                    <motion.li className="em-flow-arrow" aria-hidden="true" variants={staggerItem}>
                        <span className="em-flow-arrow-line" />
                        <ArrowRight size={16} />
                    </motion.li>
                )}
            </Fragment>
        ))}
    </motion.ol>
);

const EngagementModelDetail = () => {
    const { slug } = useParams();
    const model = getEngagementModel(slug);
    if (!model) return <NotFound />;

    const subject = `Engagement Model: ${model.name}`;
    const crumbs = [
        { label: 'Home', to: '/' },
        { label: 'Engagement Models', to: '/engagement-models' },
        { label: model.name, to: `/engagement-models/${model.slug}` },
    ];
    const alternatives = (model.related || []).map(getEngagementModel).filter(Boolean);
    const isProject = model.slug === 'project-outsourcing';

    return (
        <div className={`pg-page em-page${isProject ? ' em-page--project' : ''}`} key={model.slug}>
            <Seo title={model.seo.title} description={model.seo.description} path={`/engagement-models/${model.slug}`} crumbs={crumbs} />

            <PageHero
                crumbs={[crumbs[0], crumbs[1], { label: model.name }]}
                eyebrow={`Engagement Model · ${model.name}`}
                title={model.hero.title}
                body={model.meaning}
                primary={{ label: 'Discuss This Model', to: contactLink(subject, 'Global Outsourcing') }}
                secondary={{ label: 'Compare Models', to: '/engagement-models#compare' }}
                visual={<AtAGlance model={model} />}
            />

            <Section
                id="how-it-works"
                tone="cream"
                eyebrow="How It Works"
                title={`Who Does What in ${model.name}`}
                intro="Responsibilities, communication, and reporting are agreed up front so both teams know who owns each part of the work."
            >
                <RoleFlow nodes={model.diagram} />
            </Section>

            <Section
                id="when-to-consider"
                tone="white"
                eyebrow="Is It the Right Fit?"
                title="When This Model Works Best"
                intro="Suitability is confirmed during discovery — these signals help you decide whether to start here."
            >
                <div className="em-fit">
                    <motion.div className="em-fit-col" {...reveal}>
                        <h3>Good fit when</h3>
                        <ul className="em-fit-list">
                            {model.fit.map((f, i) => (
                                <motion.li
                                    key={f}
                                    initial={{ opacity: 0, x: -10 }}
                                    whileInView={{ opacity: 1, x: 0 }}
                                    viewport={{ once: true }}
                                    transition={{ duration: 0.35, delay: i * 0.06, ease: easeOut }}
                                >
                                    <CheckCircle2 size={18} aria-hidden="true" />
                                    <span>{f}</span>
                                </motion.li>
                            ))}
                        </ul>
                    </motion.div>
                    {alternatives.length > 0 && (
                        <motion.div className="em-fit-col em-fit-col--alt" {...reveal} transition={{ ...reveal.transition, delay: 0.08 }}>
                            <h3><Compass size={18} aria-hidden="true" /> Consider instead</h3>
                            <ul className="em-alt-list">
                                {alternatives.map((alt) => (
                                    <li key={alt.slug}>
                                        <Link to={`/engagement-models/${alt.slug}`} className="em-alt">
                                            <span className="em-alt-icon" aria-hidden="true"><alt.icon size={18} /></span>
                                            <span className="em-alt-text">
                                                <strong>{alt.name}</strong>
                                                <small>Best for {alt.compare.bestFor.toLowerCase()}</small>
                                            </span>
                                            <ArrowRight size={16} className="em-alt-arrow" aria-hidden="true" />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                            <Link to="/engagement-models#compare" className="em-alt-all">
                                Compare all models <ArrowRight size={14} aria-hidden="true" />
                            </Link>
                        </motion.div>
                    )}
                </div>
            </Section>

            <Section
                id="what-we-define"
                tone="cream"
                eyebrow="What We Define"
                title="Agreed Before Work Starts"
                intro="Before mobilisation, we clarify and document:"
            >
                <motion.ol
                    className="em-define"
                    variants={staggerParent}
                    initial="hidden"
                    whileInView="show"
                    viewport={{ once: true, margin: '-50px' }}
                >
                    {model.define.map((d, i) => (
                        <motion.li
                            key={d}
                            variants={staggerItem}
                            whileHover={{ y: -3, transition: { duration: 0.18 } }}
                        >
                            <span className="em-define-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                            <span>{d}</span>
                        </motion.li>
                    ))}
                </motion.ol>
            </Section>

            <Section
                id="next-steps"
                tone="white"
                eyebrow="Next Steps"
                title="From First Conversation to a Defined Plan"
            >
                <Steps steps={ENGAGEMENT_NEXT_STEPS} label="Next steps" />
            </Section>

            <CtaBand
                title={`Discuss ${model.name} with Our Team`}
                text="Share the work you need done, how your team operates, and your expected timeline."
                primary={{ label: 'Discuss This Model', to: contactLink(subject, 'Global Outsourcing') }}
                secondary={{ label: 'Request a Proposal', to: proposalLink(subject) }}
                tertiary={{ label: 'Book a Discovery Call', to: discoveryLink(subject) }}
            />
        </div>
    );
};

export default EngagementModelDetail;
