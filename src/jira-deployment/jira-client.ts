import fetch from "node-fetch";

export interface DeploymentEnvironment {
  id: string;
  displayName: string;
  type: string;
}

export interface DeploymentPipeline {
  id: string;
  displayName: string;
  url: string;
}

export interface DeploymentPayload {
  deploymentSequenceNumber: number;
  updateSequenceNumber: number;
  associations: { associationType: string; values: string[] }[];
  displayName: string;
  url: string;
  description: string;
  lastUpdated: string;
  state: string;
  pipeline: DeploymentPipeline;
  environment: DeploymentEnvironment;
}

export interface JiraDeploymentResponse {
  acceptedDeployments: { pipelineId: string; environmentId: string }[];
  rejectedDeployments: {
    errors: { message: string; errorMessages: string[] }[];
  }[];
  unknownIssueKeys: string[];
}

export class JiraClient {
  private baseUrl: string;
  private authHeader: string;

  constructor(jiraCloudUrl: string, userEmail: string, apiToken: string) {
    this.baseUrl = jiraCloudUrl.replace(/\/+$/, "");
    const credentials = Buffer.from(`${userEmail}:${apiToken}`).toString(
      "base64"
    );
    this.authHeader = `Basic ${credentials}`;
  }

  async submitDeployment(
    deployment: DeploymentPayload
  ): Promise<JiraDeploymentResponse> {
    const url = `${this.baseUrl}/rest/deployments/0.1/bulk`;

    const body = {
      deployments: [deployment],
    };

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: this.authHeader,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Jira API returned ${response.status} ${response.statusText}: ${errorText}`
      );
    }

    return (await response.json()) as JiraDeploymentResponse;
  }
}
