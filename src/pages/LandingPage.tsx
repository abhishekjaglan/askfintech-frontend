import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { usePermission } from '../hooks/usePermission';

type GuideFeatureId = 'copilot' | 'insights' | 'jira';

type GuideStep = {
    title: string;
    detail: string;
};

type GuideFeature = {
    id: GuideFeatureId;
    title: string;
    teaser: string;
    outcome: string;
    whatItDoes: string;
    bestFor: string[];
    howToLeverage: string[];
    workflow: GuideStep[];
    starterActions: string[];
    route: string;
    ctaLabel: string;
    requiresAccess?: boolean;
};

const ANNOUNCEMENTS = [
    {
        date: 'June 5, 2026',
        title: 'AI Chat Assistant Enhanced',
        description: 'PlannerExecutor agent with multi-step reasoning is now live — ask complex finance questions naturally.',
    },
    {
        date: 'May 28, 2026',
        title: 'ARCS Post Close KPI Dashboard',
        description: 'ARCS post-close KPI dashboard with key callouts, snapshot comparisons, and drilldown views is now available.',
    },
    {
        date: 'May 15, 2026',
        title: 'Jira Intake Form',
        description: 'Submit FinTech improvement requests directly to Jira with automated routing and prioritization.',
    },
];

const GUIDE_FEATURES: GuideFeature[] = [
    {
        id: 'copilot',
        title: 'AFT CoPilot',
        teaser: 'Text2SQL + Confluence + repository context in one guided workspace',
        outcome: 'From business question to data-backed answer in one thread',
        whatItDoes:
            'Converts natural-language finance questions into structured analysis by combining data queries, documentation context, and codebase-level repository insights.',
        bestFor: [
            'Answering complex close-cycle questions without writing SQL manually.',
            'Connecting KPI movement with documented process context.',
            'Understanding where platform logic lives before requesting changes.'
        ],
        howToLeverage: [
            'Start with outcome-first prompts: trend, outlier, root cause, or comparison.',
            'Iterate in one conversation: ask for breakouts by period, region, and segment.',
            'Ask for supporting context from Confluence or repository-level code areas when decisions require evidence.'
        ],
        workflow: [
            {
                title: 'Frame the objective',
                detail: 'State the metric, time window, and comparison you need.'
            },
            {
                title: 'Drill into drivers',
                detail: 'Follow up with region/org/unit segmentation and month-over-month movement.'
            },
            {
                title: 'Package action',
                detail: 'Ask for a concise summary with decisions, owners, and next checks.'
            }
        ],
        starterActions: [
            'Identify COA segments present in every available month.',
            'Explain ARCS KPI movement and connect it to documented process notes.',
            'Map which repository modules handle planner, execution, and SQL validation.'
        ],
        route: '/chat',
        ctaLabel: 'Launch AFT CoPilot'
    },
    {
        id: 'insights',
        title: 'Finance Insights & Analytics',
        teaser: 'Purpose-built MJE and ARCS Post Close KPI dashboards',
        outcome: 'Fast KPI visibility with drilldown-ready variance analysis',
        whatItDoes:
            'Provides curated KPI dashboards, period comparisons, and drill-down analysis for manual journals and ARCS post-close performance.',
        bestFor: [
            'Daily and month-end KPI monitoring by finance operations teams.',
            'Investigating exceptions and threshold breaches before governance calls.',
            'Preparing leadership-ready variance narratives with supporting drilldowns.'
        ],
        howToLeverage: [
            'Start with high-level trend cards to identify variance direction quickly.',
            'Use filters to isolate the impacted region, org, and period before deep-diving.',
            'Anchor your narrative on Key Callouts, then validate through detailed views.'
        ],
        workflow: [
            {
                title: 'Check KPI snapshot',
                detail: 'Review period-over-period movement and threshold flags.'
            },
            {
                title: 'Investigate outliers',
                detail: 'Use dashboard filters to isolate impacted entities and drivers.'
            },
            {
                title: 'Share insights',
                detail: 'Use Key Callouts to communicate what changed and where to act.'
            }
        ],
        starterActions: [
            'Open ARCS Post Close KPIs and review Key Callouts vs previous period.',
            'Check MJE trends by account and region before submitting leadership updates.',
            'Use dashboard filters to align views with period, org unit, and region.'
        ],
        route: '/reconciliation',
        ctaLabel: 'Open Finance Insights'
    },
    {
        id: 'jira',
        title: 'Jira Intake',
        teaser: 'Structured submission for FinTech improvements',
        outcome: 'Clear intake quality that speeds triage and prioritization',
        whatItDoes:
            'Captures enhancement ideas, bugs, and automation requests in a standardized format routed to the correct delivery stream.',
        bestFor: [
            'Escalating recurring operational pain points with measurable impact.',
            'Raising defects with enough context for fast reproduction and triage.',
            'Submitting automation opportunities discovered during close activities.'
        ],
        howToLeverage: [
            'Use when you identify recurring manual effort or control gaps during close.',
            'Include business impact, urgency, and affected workflows to speed prioritization.',
            'Attach data/links from dashboard or copilot findings for faster triage.'
        ],
        workflow: [
            {
                title: 'Describe the problem',
                detail: 'Capture current pain, affected process, and expected outcome.'
            },
            {
                title: 'Quantify impact',
                detail: 'Add frequency, effort, risk, or close-cycle delay impact.'
            },
            {
                title: 'Submit with evidence',
                detail: 'Attach dashboard/copilot findings so engineering can prioritize faster.'
            }
        ],
        starterActions: [
            'Submit recurring reconciliation pain points with measurable impact.',
            'Raise defects found in KPI calculations or data refresh behavior.',
            'Propose automations to reduce month-end manual interventions.'
        ],
        route: '/jira-intake',
        ctaLabel: 'Go to Jira Intake',
        requiresAccess: true
    }
];

const renderGuideIcon = (id: GuideFeatureId) => {
    switch (id) {
        case 'copilot':
            return (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2a7 7 0 0 1 7 7c0 2.36-1.17 4.44-2.96 5.7V17a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2v-2.3A6.96 6.96 0 0 1 5 9a7 7 0 0 1 7-7z" />
                    <path d="M9.5 22h5" />
                </svg>
            );
        case 'insights':
            return (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 20V10" />
                    <path d="M10 20V4" />
                    <path d="M16 20v-6" />
                    <path d="M22 20v-9" />
                </svg>
            );
        case 'jira':
            return (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
                    <path d="M14 3v6h6" />
                    <path d="M9 14h6" />
                    <path d="M9 18h4" />
                </svg>
            );
    }
};

const LandingPage: React.FC = () => {
    const navigate = useNavigate();
    const { user } = useAuthStore();
    const [currentAnnouncement, setCurrentAnnouncement] = useState(0);
    const [heroAnimated, setHeroAnimated] = useState(false);
    const [activeGuideId, setActiveGuideId] = useState<GuideFeature['id']>('copilot');
    const hasJiraIntake = usePermission('jira_intake', 'submit');
    const activeGuide = GUIDE_FEATURES.find(feature => feature.id === activeGuideId) ?? GUIDE_FEATURES[0];
    const activeGuideLocked = Boolean(activeGuide.requiresAccess && !hasJiraIntake);

    useEffect(() => {
        setHeroAnimated(true);
    }, []);

    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentAnnouncement(prev => (prev + 1) % ANNOUNCEMENTS.length);
        }, 5000);
        return () => clearInterval(timer);
    }, []);

    const greeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Good Morning';
        if (hour < 17) return 'Good Afternoon';
        return 'Good Evening';
    };

    const firstName = user?.firstName || user?.username || 'there';

    return (
        <div className="landing-page">
            {/* Hero Section */}
            <section className={`landing-hero ${heroAnimated ? 'animated' : ''}`}>
                <div className="landing-hero-content">
                    <p className="landing-greeting">{greeting()}, {firstName}! 👋</p>
                    <h1 className="landing-title">AskFinanceTech</h1>
                    <div className="landing-title-bar" />
                    <p className="landing-subtitle">
                        Your one-stop hub for Finance Technology tools, insights, and AI-powered assistance.
                    </p>
                    <button className="landing-cta" onClick={() => navigate('/chat')}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                        </svg>
                        Start a Conversation
                    </button>
                </div>

                <div className="landing-hero-visual">
                    {/* Animated globe/chart illustration */}
                    <div className="globe-container">
                        <div className="globe-ring globe-ring-1" />
                        <div className="globe-ring globe-ring-2" />
                        <div className="globe-ring globe-ring-3" />
                        <div className="globe-core">
                            <svg viewBox="0 0 120 120" className="globe-svg">
                                <circle cx="60" cy="60" r="55" fill="none" stroke="#16a34a" strokeWidth="0.5" opacity="0.3" />
                                <ellipse cx="60" cy="60" rx="55" ry="20" fill="none" stroke="#16a34a" strokeWidth="0.5" opacity="0.3" />
                                <ellipse cx="60" cy="60" rx="20" ry="55" fill="none" stroke="#16a34a" strokeWidth="0.5" opacity="0.3" />
                                <ellipse cx="60" cy="60" rx="40" ry="55" fill="none" stroke="#16a34a" strokeWidth="0.5" opacity="0.2" transform="rotate(30 60 60)" />
                                <ellipse cx="60" cy="60" rx="40" ry="55" fill="none" stroke="#16a34a" strokeWidth="0.5" opacity="0.2" transform="rotate(-30 60 60)" />
                                <circle cx="60" cy="60" r="55" fill="none" stroke="#16a34a" strokeWidth="1" opacity="0.4" />
                            </svg>
                        </div>

                        {/* Floating icons */}
                        <div className="floating-icon fi-1" title="Charts & Analytics">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2">
                                <path d="M18 20V10M12 20V4M6 20v-6" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </div>
                        <div className="floating-icon fi-2" title="Financial Reports">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2">
                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" strokeLinecap="round" strokeLinejoin="round" />
                                <polyline points="14 2 14 8 20 8" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </div>
                        <div className="floating-icon fi-3" title="Dollar Reconciliation">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2">
                                <line x1="12" y1="1" x2="12" y2="23" strokeLinecap="round" />
                                <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </div>
                        <div className="floating-icon fi-4" title="AI Assistant">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#047857" strokeWidth="2">
                                <path d="M12 2a7 7 0 0 1 7 7c0 2.38-1.19 4.47-3 5.74V17a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-2.26C6.19 13.47 5 11.38 5 9a7 7 0 0 1 7-7z" strokeLinecap="round" strokeLinejoin="round" />
                                <line x1="9" y1="21" x2="15" y2="21" strokeLinecap="round" />
                            </svg>
                        </div>
                        <div className="floating-icon fi-5" title="Data Spreadsheets">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2">
                                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" strokeLinecap="round" strokeLinejoin="round" />
                                <line x1="3" y1="9" x2="21" y2="9" strokeLinecap="round" />
                                <line x1="3" y1="15" x2="21" y2="15" strokeLinecap="round" />
                                <line x1="9" y1="3" x2="9" y2="21" strokeLinecap="round" />
                            </svg>
                        </div>
                    </div>
                </div>
            </section>

            {/* Feature Guidance */}
            <section className="landing-guidance">
                <div className="guidance-header">
                    <h2 className="guidance-title">Guided Feature Journey</h2>
                    <p className="guidance-subtitle">
                        Learn when to use each capability, how to navigate it, and how to extract value in a repeatable way.
                    </p>
                </div>

                <div className="guidance-shell">
                    <div className="guidance-selector">
                        {GUIDE_FEATURES.map((feature) => {
                            const isLocked = Boolean(feature.requiresAccess && !hasJiraIntake);

                            return (
                                <button
                                    key={feature.id}
                                    className={`guidance-selector-item ${feature.id === activeGuideId ? 'active' : ''}`}
                                    onClick={() => setActiveGuideId(feature.id)}
                                >
                                    <span className={`guidance-selector-icon is-${feature.id}`}>{renderGuideIcon(feature.id)}</span>
                                    <span className="guidance-selector-copy">
                                        <span className="guidance-selector-title-row">
                                            <span className="guidance-selector-title">{feature.title}</span>
                                            {isLocked && <span className="guidance-selector-lock">Access required</span>}
                                        </span>
                                        <span className="guidance-selector-teaser">{feature.teaser}</span>
                                        <span className="guidance-selector-outcome">{feature.outcome}</span>
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    <div className="guidance-detail-card">
                        <div className="guidance-detail-top">
                            <span className={`guidance-detail-icon is-${activeGuide.id}`}>{renderGuideIcon(activeGuide.id)}</span>
                            <div>
                                <p className="guidance-detail-kicker">Feature walkthrough</p>
                                <h3 className="guidance-detail-title">{activeGuide.title}</h3>
                                <p className="guidance-detail-text">{activeGuide.whatItDoes}</p>
                            </div>
                        </div>

                        <div className="guidance-detail-grid">
                            <div className="guidance-pane">
                                <h4>Best when you need to</h4>
                                <ul>
                                    {activeGuide.bestFor.map((item) => (
                                        <li key={item}>{item}</li>
                                    ))}
                                </ul>
                            </div>
                            <div className="guidance-pane">
                                <h4>How to leverage it</h4>
                                <ul>
                                    {activeGuide.howToLeverage.map((item) => (
                                        <li key={item}>{item}</li>
                                    ))}
                                </ul>
                            </div>
                        </div>

                        <div className="guidance-workflow">
                            <h4 className="guidance-workflow-title">Recommended 3-step workflow</h4>
                            <div className="guidance-workflow-grid">
                                {activeGuide.workflow.map((step, index) => (
                                    <div className="guidance-step-card" key={step.title}>
                                        <span className="guidance-step-number">{index + 1}</span>
                                        <h5>{step.title}</h5>
                                        <p>{step.detail}</p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="guidance-starter">
                            <h4 className="guidance-starter-title">Try this first</h4>
                            <div className="guidance-starter-list">
                                {activeGuide.starterActions.map((item) => (
                                    <span className="guidance-starter-chip" key={item}>{item}</span>
                                ))}
                            </div>
                        </div>

                        <div className="guidance-actions">
                            <button
                                className="guidance-launch-btn"
                                disabled={activeGuideLocked}
                                onClick={() => navigate(activeGuide.route)}
                            >
                                {activeGuide.ctaLabel}
                            </button>
                            {activeGuideLocked && (
                                <span className="guidance-access-note">Access required. Request permission to use this feature.</span>
                            )}
                        </div>
                    </div>
                </div>
            </section>

            {/* Feature Cards */}
            <section className="landing-features">
                <h2 className="features-title">Application Features</h2>
                <div className="features-title-bar" />
                <div className="features-grid">
                    <div className="feature-card" onClick={() => navigate('/chat')}>
                        <div className="feature-icon fi-chat">
                            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                            </svg>
                        </div>
                        <h3>AFT CoPilot Workspace</h3>
                        <p>Ask finance questions in natural language and combine Text2SQL, Confluence knowledge, and repository-level context in one guided flow.</p>
                    </div>

                    <div className="feature-card" onClick={() => navigate('/reconciliation')}>
                        <div className="feature-icon fi-recon">
                            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                                <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
                                <path d="M9 14l2 2 4-4" />
                            </svg>
                        </div>
                        <h3>Finance Insights & Analytics</h3>
                        <p>MJE and ARCS Post Close KPI dashboards with drilldowns, threshold alerts, key callouts, and region-level visibility.</p>
                    </div>

                    <div
                        className={`feature-card ${!hasJiraIntake ? 'feature-locked' : ''}`}
                        onClick={() => hasJiraIntake && navigate('/jira-intake')}
                    >
                        <div className="feature-icon fi-jira">
                            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                <polyline points="14 2 14 8 20 8" />
                                <line x1="12" y1="18" x2="12" y2="12" />
                                <line x1="9" y1="15" x2="15" y2="15" />
                            </svg>
                        </div>
                        <h3>Jira Intake</h3>
                        <p>Submit centralized requests for FinTech improvements, bug fixes, and new feature development.</p>
                        {!hasJiraIntake && <span className="feature-lock-badge">🔒 Request Access</span>}
                    </div>
                </div>
            </section>

            {/* Announcements Carousel */}
            <section className="landing-announcements">
                <div className="announcements-card">
                    <button
                        className="announcements-arrow"
                        onClick={() => setCurrentAnnouncement(prev => (prev - 1 + ANNOUNCEMENTS.length) % ANNOUNCEMENTS.length)}
                    >
                        ‹
                    </button>
                    <div className="announcements-center">
                        <h2 className="announcements-title">Announcements</h2>
                        <div className="announcement-item">
                            <span className="announcement-date">{ANNOUNCEMENTS[currentAnnouncement].date}</span>
                            <h3 className="announcement-heading">{ANNOUNCEMENTS[currentAnnouncement].title}</h3>
                            <p className="announcement-desc">{ANNOUNCEMENTS[currentAnnouncement].description}</p>
                        </div>
                        <div className="announcements-dots">
                            {ANNOUNCEMENTS.map((_, i) => (
                                <span
                                    key={i}
                                    className={`dot ${i === currentAnnouncement ? 'active' : ''}`}
                                    onClick={() => setCurrentAnnouncement(i)}
                                />
                            ))}
                        </div>
                    </div>
                    <button
                        className="announcements-arrow"
                        onClick={() => setCurrentAnnouncement(prev => (prev + 1) % ANNOUNCEMENTS.length)}
                    >
                        ›
                    </button>
                </div>
            </section>

            {/* Footer */}
            <footer className="landing-footer">
                <p>© {new Date().getFullYear()} NCR Atleos — FinanceTech Platform</p>
            </footer>
        </div>
    );
};

export default LandingPage;
