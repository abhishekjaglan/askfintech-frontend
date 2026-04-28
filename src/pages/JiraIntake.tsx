/**
 * Jira Intake Form Page
 *
 * Multi-field form for submitting Stories to the FTCRI Jira project.
 * Loads dropdown options from /jira-intake/metadata on mount.
 */

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    getJiraIntakeMetadata,
    createJiraIssue,
    uploadJiraAttachment,
    getMyJiraSubmissions,
} from '../services/jiraIntakeApi';
import type {
    JiraFormMetadata,
    JiraIntakeRequest,
    JiraSubmission,
} from '../types/jiraIntake.types';

const MAX_FILE_SIZE_MB = 50;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

const INITIAL_FORM: JiraIntakeRequest = {
    summary: '',
    improvementType: '',
    componentId: '',
    requestDetails: '',
    businessJustification: '',
    priorityId: '',
    needByDate: '',
    tshirtSize: '',
    riskDependency: '',
    riskDetails: '',
};

const JiraIntake: React.FC = () => {
    const navigate = useNavigate();
    const [metadata, setMetadata] = useState<JiraFormMetadata | null>(null);
    const [form, setForm] = useState<JiraIntakeRequest>({ ...INITIAL_FORM });
    const [file, setFile] = useState<File | null>(null);
    const [loading, setLoading] = useState(false);
    const [metaLoading, setMetaLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<{ key: string; url: string } | null>(null);
    const [touched, setTouched] = useState<Record<string, boolean>>({});
    const [dragOver, setDragOver] = useState(false);
    const [fileError, setFileError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [activeTab, setActiveTab] = useState<'form' | 'submissions'>('form');
    const [submissions, setSubmissions] = useState<JiraSubmission[]>([]);
    const [subsLoading, setSubsLoading] = useState(false);

    /* ------------------------------------------------------------------ */
    /*  Load metadata on mount                                             */
    /* ------------------------------------------------------------------ */
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const meta = await getJiraIntakeMetadata();
                if (!cancelled) setMetadata(meta);
            } catch (err) {
                if (!cancelled) setError('Failed to load form options. Please try again.');
                console.error(err);
            } finally {
                if (!cancelled) setMetaLoading(false);
            }
        })();
        return () => { cancelled = true; };
    }, []);

    /* Load user's submissions when switching to the submissions tab */
    useEffect(() => {
        if (activeTab !== 'submissions') return;
        let cancelled = false;
        setSubsLoading(true);
        getMyJiraSubmissions()
            .then(data => { if (!cancelled) setSubmissions(data); })
            .catch(err => console.error('Failed to load submissions', err))
            .finally(() => { if (!cancelled) setSubsLoading(false); });
        return () => { cancelled = true; };
    }, [activeTab]);

    /* ------------------------------------------------------------------ */
    /*  Handlers                                                           */
    /* ------------------------------------------------------------------ */
    const handleChange = useCallback(
        (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
            const { name, value } = e.target;
            setForm((prev) => ({ ...prev, [name]: value }));
            setTouched((prev) => ({ ...prev, [name]: true }));
        },
        [],
    );

    const handleBlur = useCallback(
        (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
            setTouched((prev) => ({ ...prev, [e.target.name]: true }));
        },
        [],
    );

    const validateAndSetFile = useCallback((f: File | null) => {
        setFileError(null);
        if (f && f.size > MAX_FILE_SIZE_BYTES) {
            setFileError(`File size (${(f.size / 1024 / 1024).toFixed(1)} MB) exceeds the ${MAX_FILE_SIZE_MB} MB limit.`);
            setFile(null);
            if (fileInputRef.current) fileInputRef.current.value = '';
            return;
        }
        setFile(f);
    }, []);

    const handleFileDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setDragOver(false);
        const dropped = e.dataTransfer.files?.[0];
        if (dropped) validateAndSetFile(dropped);
    }, [validateAndSetFile]);

    const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        validateAndSetFile(e.target.files?.[0] ?? null);
    }, [validateAndSetFile]);

    const handleSubmit = useCallback(
        async (e: React.FormEvent) => {
            e.preventDefault();
            setError(null);
            setSuccess(null);

            // Mark all required fields as touched for validation display
            setTouched({
                summary: true, improvementType: true, componentId: true,
                requestDetails: true, businessJustification: true,
                priorityId: true, needByDate: true, riskDependency: true,
            });

            // Client-side validation
            if (!form.summary.trim() || !form.improvementType || !form.componentId ||
                !form.requestDetails.trim() || !form.businessJustification.trim() ||
                !form.priorityId || !form.needByDate || !form.riskDependency) {
                setError('Please fill in all required fields.');
                return;
            }

            setLoading(true);
            try {
                // Resolve display names for audit logging
                const componentName = metadata?.components.find(c => c.id === form.componentId)?.name;
                const priorityName = metadata?.priorities.find(p => p.id === form.priorityId)?.name;
                const payload = { ...form, componentName, priorityName };

                const issue = await createJiraIssue(payload);
                if (file) await uploadJiraAttachment(issue.key, file);

                setSuccess({
                    key: issue.key,
                    url: `https://ncratleosengtools.atlassian.net/browse/${issue.key}`,
                });
                setForm({ ...INITIAL_FORM });
                setFile(null);
                setFileError(null);
                setTouched({});
                if (fileInputRef.current) fileInputRef.current.value = '';
            } catch (err: unknown) {
                const msg =
                    (err as { response?: { data?: { message?: string } } })?.response?.data
                        ?.message || 'Failed to create Jira issue';
                setError(msg);
            } finally {
                setLoading(false);
            }
        },
        [form, file, metadata],
    );

    /* ------------------------------------------------------------------ */
    /*  Helpers                                                            */
    /* ------------------------------------------------------------------ */
    const isInvalid = (name: string, value: string | undefined) =>
        touched[name] && !value?.trim();

    const fieldBorder = (name: string, value: string | undefined): React.CSSProperties =>
        isInvalid(name, value)
            ? { border: '2px solid #dc2626' }
            : { border: '1px solid #d1d5db' };

    /* ------------------------------------------------------------------ */
    /*  Render                                                             */
    /* ------------------------------------------------------------------ */
    if (metaLoading) {
        return (
            <div style={S.page}>
                <div style={S.loadingWrap}>
                    <div style={S.spinner} />
                    <p style={{ color: '#6b7280', fontSize: 15 }}>Loading form…</p>
                </div>
            </div>
        );
    }

    return (
        <div style={S.page}>
            {/* ---- Header ---- */}
            <div style={S.header}>
                <div style={S.headerInner}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <button onClick={() => navigate('/')} style={S.backBtn} title="Back to Home">
                            ←
                        </button>
                        <img src="/jira-icon.svg" alt="" width={24} height={24} onError={e => (e.currentTarget.style.display = 'none')} />
                        <span style={{ fontSize: 14, fontWeight: 500, color: '#fff', opacity: 0.9 }}>
                            FinTech Centralized Request Intake
                        </span>
                    </div>
                </div>
            </div>

            {/* ---- Toggle ---- */}
            <div style={S.cardWrap}>
                <div style={S.toggleBar}>
                    <div style={S.toggleTrack}>
                        <div style={{
                            ...S.toggleSlider,
                            transform: activeTab === 'form' ? 'translateX(0)' : 'translateX(100%)',
                        }} />
                        <button
                            style={activeTab === 'form' ? S.toggleBtnActive : S.toggleBtn}
                            onClick={() => setActiveTab('form')}
                        >
                            Submit Request
                        </button>
                        <button
                            style={activeTab === 'submissions' ? S.toggleBtnActive : S.toggleBtn}
                            onClick={() => setActiveTab('submissions')}
                        >
                            My Submissions
                        </button>
                    </div>
                </div>

                {activeTab === 'form' ? (
                <div style={S.card}>
                    <h1 style={S.title}>FinTech Centralized Request Intake Form</h1>

                    {/* Success */}
                    {success && (
                        <div style={S.successBanner}>
                            ✅ <strong>{success.key}</strong> created successfully!{' '}
                            <a href={success.url} target="_blank" rel="noopener noreferrer" style={{ color: '#2563eb', fontWeight: 600 }}>
                                View in Jira →
                            </a>
                        </div>
                    )}
                    {/* Error */}
                    {error && (
                        <div style={S.errorBanner}>⚠️ {error}</div>
                    )}

                    <form onSubmit={handleSubmit} noValidate>
                        {/* Request Title */}
                        <Field label="Request Title" required invalid={isInvalid('summary', form.summary)} hint="Short description for the request">
                            <input
                                name="summary"
                                value={form.summary}
                                onChange={handleChange}
                                onBlur={handleBlur}
                                placeholder=""
                                style={{ ...S.input, ...fieldBorder('summary', form.summary) }}
                            />
                        </Field>

                        {/* Request Type (Improvement Type) */}
                        <Field label="Request Type" required invalid={isInvalid('improvementType', form.improvementType)} hint="Select the type of improvement or change being requested">
                            <select
                                name="improvementType"
                                value={form.improvementType}
                                onChange={handleChange}
                                onBlur={handleBlur}
                                style={{ ...S.select, ...fieldBorder('improvementType', form.improvementType) }}
                            >
                                <option value="">Select...</option>
                                {metadata?.improvementTypes.map((o) => (
                                    <option key={o.id} value={o.value}>{o.value}</option>
                                ))}
                            </select>
                        </Field>

                        {/* Application (Component) */}
                        <Field label="Application" required invalid={isInvalid('componentId', form.componentId)} hint="Select the application or system this request is related to">
                            <select
                                name="componentId"
                                value={form.componentId}
                                onChange={handleChange}
                                onBlur={handleBlur}
                                style={{ ...S.select, ...fieldBorder('componentId', form.componentId) }}
                            >
                                <option value="">Select...</option>
                                {metadata?.components.map((c) => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                            </select>
                        </Field>

                        {/* Request Details */}
                        <Field label="Request Details" required invalid={isInvalid('requestDetails', form.requestDetails)} hint="Provide a detailed description of your request. (Include what you need, the problem statement, who will use it, etc.)">
                            <textarea
                                name="requestDetails"
                                value={form.requestDetails}
                                onChange={handleChange}
                                onBlur={handleBlur}
                                rows={6}
                                placeholder="We support markdown! Try **bold**, `inline code`, or ``` for code blocks."
                                style={{ ...S.textarea, ...fieldBorder('requestDetails', form.requestDetails) }}
                            />
                        </Field>

                        {/* Business Justification */}
                        <Field label="Business Justification" required invalid={isInvalid('businessJustification', form.businessJustification)} hint="Explain the business value and impact of this request (Productivity gains, cost savings, compliance requirements, customer satisfaction, etc.)">
                            <textarea
                                name="businessJustification"
                                value={form.businessJustification}
                                onChange={handleChange}
                                onBlur={handleBlur}
                                rows={3}
                                style={{ ...S.textarea, ...fieldBorder('businessJustification', form.businessJustification) }}
                            />
                        </Field>

                        {/* Priority */}
                        <Field label="Priority" required invalid={isInvalid('priorityId', form.priorityId)} hint="Select High, Medium, or Low">
                            <select
                                name="priorityId"
                                value={form.priorityId}
                                onChange={handleChange}
                                onBlur={handleBlur}
                                style={{ ...S.select, ...fieldBorder('priorityId', form.priorityId) }}
                            >
                                <option value="">Select...</option>
                                {metadata?.priorities
                                    .filter((p) => ['High', 'Medium', 'Low'].includes(p.name))
                                    .map((p) => (
                                    <option key={p.id} value={p.id}>{p.name}</option>
                                ))}
                            </select>
                        </Field>

                        {/* Need By Date */}
                        <Field label="Need By Date" required invalid={isInvalid('needByDate', form.needByDate)} hint="When do you need this completed by?">
                            <input
                                type="date"
                                name="needByDate"
                                value={form.needByDate}
                                onChange={handleChange}
                                onBlur={handleBlur}
                                style={{ ...S.input, ...fieldBorder('needByDate', form.needByDate) }}
                            />
                        </Field>

                        {/* T-Shirt Sizing */}
                        <Field label="T-Shirt Sizing" hint="Estimated effort — select the closest size if known">
                            <select
                                name="tshirtSize"
                                value={form.tshirtSize}
                                onChange={handleChange}
                                style={{ ...S.select, border: '1px solid #d1d5db' }}
                            >
                                <option value="">Select...</option>
                                {metadata?.tshirtSizes.map((o) => (
                                    <option key={o.id} value={o.value}>{o.value}</option>
                                ))}
                            </select>
                        </Field>

                        {/* Risk / Dependency */}
                        <Field label="Risk/Dependency" required invalid={isInvalid('riskDependency', form.riskDependency)} hint="Are there any risks or dependencies associated with this request?">
                            <select
                                name="riskDependency"
                                value={form.riskDependency}
                                onChange={handleChange}
                                onBlur={handleBlur}
                                style={{ ...S.select, ...fieldBorder('riskDependency', form.riskDependency) }}
                            >
                                <option value="">Select...</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                            </select>
                        </Field>

                        {form.riskDependency === 'Yes' && (
                            <Field label="Risk/Dependency Details">
                                <textarea
                                    name="riskDetails"
                                    value={form.riskDetails}
                                    onChange={handleChange}
                                    rows={3}
                                    style={{ ...S.textarea, border: '1px solid #d1d5db' }}
                                />
                            </Field>
                        )}

                        {/* Attachment */}
                        <Field label="Attachment (if Any)" hint={`Max file size: ${MAX_FILE_SIZE_MB} MB. Drag and drop or click Browse to attach.`}>
                            <div
                                style={{
                                    ...S.dropZone,
                                    borderColor: fileError ? '#dc2626' : dragOver ? '#2563eb' : '#d1d5db',
                                    background: fileError ? '#fef2f2' : dragOver ? '#eff6ff' : '#fafafa',
                                }}
                                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                                onDragLeave={() => setDragOver(false)}
                                onDrop={handleFileDrop}
                            >
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    onChange={handleFileChange}
                                    style={{ display: 'none' }}
                                    id="attachment-input"
                                />
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                                    </svg>
                                    <span style={{ color: '#6b7280', fontSize: 14 }}>
                                        Drop files to attach or
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        style={S.browseBtn}
                                    >
                                        Browse
                                    </button>
                                </div>
                                {fileError && (
                                    <div style={{ marginTop: 8, fontSize: 13, color: '#dc2626', fontWeight: 600 }}>
                                        ⚠️ {fileError}
                                    </div>
                                )}
                                {file && (
                                    <div style={{ marginTop: 8, fontSize: 13, color: '#374151', display: 'flex', alignItems: 'center', gap: 6 }}>
                                        📎 {file.name} ({(file.size / 1024 / 1024).toFixed(1)} MB)
                                        <button
                                            type="button"
                                            onClick={() => { setFile(null); setFileError(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#dc2626', fontWeight: 700, fontSize: 14 }}
                                        >
                                            ✕
                                        </button>
                                    </div>
                                )}
                            </div>
                        </Field>

                        {/* Submit */}
                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 24 }}>
                            <button type="submit" disabled={loading} style={S.submitBtn}>
                                {loading ? 'Submitting…' : 'Submit'}
                            </button>
                        </div>
                    </form>
                </div>
                ) : (
                /* ---- My Submissions Tab ---- */
                <div style={S.card}>
                    <h1 style={S.title}>My Submissions</h1>
                    {subsLoading ? (
                        <div style={{ textAlign: 'center', padding: 40 }}>
                            <div style={S.spinner} />
                            <p style={{ color: '#6b7280', fontSize: 14 }}>Loading submissions…</p>
                        </div>
                    ) : submissions.length === 0 ? (
                        <p style={{ color: '#6b7280', fontSize: 14, textAlign: 'center', padding: 40 }}>
                            You haven't submitted any requests yet.
                        </p>
                    ) : (
                        <div style={{ overflowX: 'auto' }}>
                            <table style={S.table}>
                                <thead>
                                    <tr>
                                        <th style={S.th}>Issue Key</th>
                                        <th style={S.th}>Summary</th>
                                        <th style={S.th}>Priority</th>
                                        <th style={S.th}>Component</th>
                                        <th style={S.th}>Submitted</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {submissions.map((s) => (
                                        <tr key={s.id} style={S.tr}>
                                            <td style={S.td}>
                                                <a
                                                    href={`https://ncratleosengtools.atlassian.net/browse/${s.jira_issue_key}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    style={{ color: '#2563eb', fontWeight: 600, textDecoration: 'none' }}
                                                >
                                                    {s.jira_issue_key}
                                                </a>
                                            </td>
                                            <td style={S.td}>{s.summary}</td>
                                            <td style={S.td}>{s.priority_name || '—'}</td>
                                            <td style={S.td}>{s.component_name || '—'}</td>
                                            <td style={S.td}>{(() => { const d = new Date(s.created_at.replace(' ', 'T')); return isNaN(d.getTime()) ? s.created_at : d.toLocaleDateString(); })()}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
                )}
            </div>
        </div>
    );
};

/* ------------------------------------------------------------------ */
/*  Field Wrapper                                                      */
/* ------------------------------------------------------------------ */
const Field: React.FC<{
    label: string;
    required?: boolean;
    invalid?: boolean;
    hint?: string;
    children: React.ReactNode;
}> = ({ label, required, invalid, hint, children }) => (
    <div style={{ marginBottom: 20 }}>
        <label style={S.label}>
            {label}
            {required && <span style={{ color: '#dc2626', marginLeft: 2 }}>*</span>}
        </label>
        {hint && <span style={S.helperText}>{hint}</span>}
        {children}
        {invalid && (
            <div style={S.validationMsg}>
                ◆ {label} is required
            </div>
        )}
    </div>
);

/* ------------------------------------------------------------------ */
/*  Styles                                                             */
/* ------------------------------------------------------------------ */
const S: Record<string, React.CSSProperties> = {
    page: {
        minHeight: '100vh',
        background: '#f3f4f6',
    },
    loadingWrap: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        gap: 16,
    },
    spinner: {
        width: 36,
        height: 36,
        border: '4px solid #e5e7eb',
        borderTopColor: '#2563eb',
        borderRadius: '50%',
        animation: 'spin 0.7s linear infinite',
    },
    header: {
        background: 'linear-gradient(135deg, #1868db 0%, #0b4ea2 100%)',
        padding: '10px 0',
        boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
    },
    headerInner: {
        maxWidth: 640,
        margin: '0 auto',
        padding: '0 24px',
        display: 'flex',
        alignItems: 'center',
    },
    backBtn: {
        background: 'rgba(255,255,255,0.18)',
        border: 'none',
        cursor: 'pointer',
        fontSize: 16,
        padding: '4px 10px',
        borderRadius: 6,
        color: '#fff',
    },
    cardWrap: {
        maxWidth: 640,
        margin: '32px auto 48px',
        padding: '0 20px',
    },
    card: {
        background: '#fff',
        borderRadius: 8,
        padding: '36px 40px 32px',
        boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
    },
    title: {
        fontSize: 22,
        fontWeight: 700,
        color: '#111827',
        margin: '0 0 28px',
        lineHeight: 1.3,
    },
    label: {
        display: 'block',
        fontSize: 14,
        fontWeight: 600,
        color: '#111827',
        marginBottom: 6,
    },
    input: {
        width: '100%',
        padding: '10px 12px',
        fontSize: 14,
        borderRadius: 6,
        outline: 'none',
        color: '#111827',
        boxSizing: 'border-box' as const,
        transition: 'border-color 0.15s',
    },
    select: {
        width: '100%',
        padding: '10px 12px',
        fontSize: 14,
        borderRadius: 6,
        outline: 'none',
        background: '#fff',
        color: '#111827',
        boxSizing: 'border-box' as const,
        appearance: 'auto' as const,
        transition: 'border-color 0.15s',
    },
    textarea: {
        width: '100%',
        padding: '10px 12px',
        fontSize: 14,
        borderRadius: 6,
        outline: 'none',
        resize: 'vertical' as const,
        fontFamily: 'inherit',
        color: '#111827',
        boxSizing: 'border-box' as const,
        transition: 'border-color 0.15s',
    },
    helperText: {
        display: 'block',
        fontSize: 12,
        color: '#6b7280',
        marginTop: 4,
        lineHeight: 1.4,
    },
    validationMsg: {
        fontSize: 13,
        color: '#dc2626',
        marginTop: 4,
        fontWeight: 500,
    },
    dropZone: {
        border: '2px dashed #d1d5db',
        borderRadius: 8,
        padding: '20px 16px',
        textAlign: 'center' as const,
        cursor: 'pointer',
        transition: 'border-color 0.15s, background 0.15s',
    },
    browseBtn: {
        padding: '5px 14px',
        fontSize: 13,
        fontWeight: 600,
        color: '#374151',
        background: '#fff',
        border: '1px solid #d1d5db',
        borderRadius: 6,
        cursor: 'pointer',
    },
    submitBtn: {
        padding: '10px 32px',
        fontSize: 15,
        fontWeight: 700,
        color: '#fff',
        background: '#2563eb',
        border: 'none',
        borderRadius: 6,
        cursor: 'pointer',
        transition: 'background 0.15s',
    },
    successBanner: {
        padding: '14px 16px',
        background: '#f0fdf4',
        border: '1px solid #bbf7d0',
        borderRadius: 8,
        fontSize: 14,
        color: '#166534',
        marginBottom: 20,
    },
    errorBanner: {
        padding: '14px 16px',
        background: '#fef2f2',
        border: '1px solid #fecaca',
        borderRadius: 8,
        fontSize: 14,
        color: '#991b1b',
        marginBottom: 20,
    },
    toggleBar: {
        display: 'flex',
        justifyContent: 'center',
        marginBottom: 16,
    },
    toggleTrack: {
        display: 'flex',
        position: 'relative' as const,
        background: '#e5e7eb',
        borderRadius: 8,
        padding: 3,
        width: '100%',
        maxWidth: 340,
    },
    toggleSlider: {
        position: 'absolute' as const,
        top: 3,
        left: 3,
        width: 'calc(50% - 3px)',
        height: 'calc(100% - 6px)',
        background: '#fff',
        borderRadius: 6,
        boxShadow: '0 1px 3px rgba(0,0,0,0.12)',
        transition: 'transform 0.25s ease',
    },
    toggleBtn: {
        flex: 1,
        padding: '8px 16px',
        fontSize: 13,
        fontWeight: 600,
        color: '#6b7280',
        background: 'transparent',
        border: 'none',
        borderRadius: 6,
        cursor: 'pointer',
        position: 'relative' as const,
        zIndex: 1,
        transition: 'color 0.2s',
    },
    toggleBtnActive: {
        flex: 1,
        padding: '8px 16px',
        fontSize: 13,
        fontWeight: 600,
        color: '#2563eb',
        background: 'transparent',
        border: 'none',
        borderRadius: 6,
        cursor: 'pointer',
        position: 'relative' as const,
        zIndex: 1,
    },
    table: {
        width: '100%',
        borderCollapse: 'collapse' as const,
        fontSize: 14,
    },
    th: {
        textAlign: 'left' as const,
        padding: '10px 12px',
        fontWeight: 600,
        color: '#374151',
        borderBottom: '2px solid #e5e7eb',
        fontSize: 13,
        whiteSpace: 'nowrap' as const,
    },
    td: {
        padding: '10px 12px',
        color: '#111827',
        borderBottom: '1px solid #f3f4f6',
    },
    tr: {
        transition: 'background 0.1s',
    },
};

export default JiraIntake;
