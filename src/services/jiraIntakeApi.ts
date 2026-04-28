/**
 * Jira Intake API Service
 */

import apiClient from './api';
import type {
    JiraFormMetadata,
    JiraIntakeRequest,
    JiraIssueResponse,
    JiraSubmission,
} from '../types/jiraIntake.types';

export async function getJiraIntakeMetadata(): Promise<JiraFormMetadata> {
    const res = await apiClient.get('/jira-intake/metadata');
    return res.data.data;
}

export async function createJiraIssue(
    data: JiraIntakeRequest,
): Promise<JiraIssueResponse> {
    const res = await apiClient.post('/jira-intake/issues', data);
    return res.data.data;
}

export async function uploadJiraAttachment(
    issueKey: string,
    file: File,
): Promise<unknown> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await apiClient.post(
        `/jira-intake/issues/${encodeURIComponent(issueKey)}/attachments`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return res.data.data;
}

export async function getMyJiraSubmissions(): Promise<JiraSubmission[]> {
    const res = await apiClient.get('/jira-intake/mine');
    return res.data.data;
}
