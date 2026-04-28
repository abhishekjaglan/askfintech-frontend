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
    requestDetails: string;
    businessJustification: string;
    priorityId: string;
    needByDate?: string;
    tshirtSize?: string;
    riskDependency?: string;
    riskDetails?: string;
}

export interface JiraIssueResponse {
    id: string;
    key: string;
    self: string;
}
