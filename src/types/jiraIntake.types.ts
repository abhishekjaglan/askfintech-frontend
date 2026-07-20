/**
 * Jira Intake frontend types
 */

export interface JiraComponent {
    id: string;
    name: string;
}

export interface JiraPriority {
    id: string;
    name: string;
    description?: string;
}

export interface JiraFieldOption {
    id: string;
    value: string;
}

export interface JiraFormMetadata {
    components: JiraComponent[];
    priorities: JiraPriority[];
    improvementTypes: JiraFieldOption[];
    tshirtSizes: JiraFieldOption[];
}

export interface JiraIntakeRequest {
    summary: string;
    improvementType: string;
    componentId: string;
    componentName?: string;
    requestDetails: string;
    businessJustification: string;
    priorityId: string;
    priorityName?: string;
    needByDate?: string;
    tshirtSize?: string;
    riskDependency?: string;
    riskDetails?: string;
    customerName?: string;
}

export interface JiraIssueResponse {
    id: string;
    key: string;
    self: string;
}

export interface JiraSubmission {
    id: number;
    user_id: string;
    user_email: string;
    user_name: string;
    jira_issue_id: string;
    jira_issue_key: string;
    summary: string;
    improvement_type: string | null;
    component_name: string | null;
    priority_name: string | null;
    tshirt_size: string | null;
    need_by_date: string | null;
    risk_dependency: string | null;
    has_attachment: boolean;
    created_at: string;
}
