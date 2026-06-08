import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { usePermission } from '../hooks/usePermission';

const ANNOUNCEMENTS = [
    {
        date: 'June 5, 2026',
        title: 'AI Chat Assistant Enhanced',
        description: 'PlannerExecutor agent with multi-step reasoning is now live — ask complex finance questions naturally.',
    },
    {
        date: 'May 28, 2026',
        title: 'ATR Reconciliation Dashboard',
        description: 'Aged Trial Reconciliation dashboard with snapshot comparisons and drilldown views is now available.',
    },
    {
        date: 'May 15, 2026',
        title: 'Jira Intake Form',
        description: 'Submit FinTech improvement requests directly to Jira with automated routing and prioritization.',
    },
];

const LandingPage: React.FC = () => {
    const navigate = useNavigate();
    const { user } = useAuthStore();
    const [currentAnnouncement, setCurrentAnnouncement] = useState(0);
    const [heroAnimated, setHeroAnimated] = useState(false);
    const hasJiraIntake = usePermission('jira_intake', 'submit');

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

            {/* Feature Cards */}
            <section className="landing-features">
                <h2 className="features-title">FinanceTech Tools</h2>
                <div className="features-title-bar" />
                <div className="features-grid">
                    <div className="feature-card" onClick={() => navigate('/chat')}>
                        <div className="feature-icon fi-chat">
                            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                            </svg>
                        </div>
                        <h3>AI Chat Assistant</h3>
                        <p>Ask questions about journal entries, reconciliation data, and finance processes using natural language.</p>
                    </div>

                    <div className="feature-card" onClick={() => navigate('/reconciliation')}>
                        <div className="feature-icon fi-recon">
                            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                                <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
                                <path d="M9 14l2 2 4-4" />
                            </svg>
                        </div>
                        <h3>Reconciliation Hub</h3>
                        <p>MJE & ATR dashboards with drill-down analytics, threshold analysis, and regional breakdowns.</p>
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

            {/* Footer */}
            <footer className="landing-footer">
                <p>© {new Date().getFullYear()} NCR Atleos — FinanceTech Platform</p>
            </footer>
        </div>
    );
};

export default LandingPage;
