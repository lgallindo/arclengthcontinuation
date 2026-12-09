/**
 * Ramal dispatch/status CLI.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
import { questionWithChoices } from "../util/prompt.js";
import {
  getDefaultRamalBaseUrl,
  getDefaultRamalStatusBaseUrl,
  ramalRequest,
} from "../util/ramalClient.js";

interface RamalDispatchOptions {
  baseUrl?: string;
  to?: string;
  runtime?: string;
  workspace?: string;
  owner?: string;
  jobId?: string;
  ttlSecs?: string;
  sensitive?: boolean;
  yes?: boolean;
  json?: boolean;
}

interface RamalStatusOptions {
  statusBaseUrl?: string;
  json?: boolean;
}

interface WorkerJob {
  job_id: string;
  status: string;
  runtime?: string;
  owner?: string;
  workspace?: string | null;
  exit_code?: number | null;
  last_error?: string | null;
}

interface WorkerStatusApiResponse {
  worker?: {
    open?: WorkerJob[];
    closed?: WorkerJob[];
    open_count?: number;
    closed_count?: number;
  };
}

export interface DespachoDispatchResponse {
  ok?: boolean;
  delivered_to?: string[];
  federated?: boolean;
  errors?: unknown[];
  envelope?: {
    id?: string;
    type?: string;
    to?: string;
    from?: string;
    body?: Record<string, unknown>;
  };
}

export function extractDispatchIds(
  response: DespachoDispatchResponse,
  requestedJobId?: string,
): { despachoId?: string; jobId?: string } {
  const body = response.envelope?.body;
  const bodyJobId =
    typeof body?.job_id === "string"
      ? body.job_id
      : typeof body?.jobId === "string"
        ? body.jobId
        : undefined;
  return {
    despachoId:
      typeof response.envelope?.id === "string"
        ? response.envelope.id
        : undefined,
    jobId: requestedJobId || bodyJobId,
  };
}

export async function dispatchRamalJob(
  prompt: string,
  options: RamalDispatchOptions = {},
): Promise<void> {
  const trimmedPrompt = prompt.trim();
  if (!trimmedPrompt) {
    throw new Error("Prompt is required for ramal dispatch.");
  }

  if (options.sensitive) {
    await confirmSensitiveDispatch(options, trimmedPrompt);
  }

  const ttlSecs = parseTtlSecs(options.ttlSecs);
  const requestedJobId = options.jobId?.trim() || undefined;
  const response = await ramalRequest<DespachoDispatchResponse>(
    options.baseUrl || getDefaultRamalBaseUrl(),
    "/v0/despachos",
    {
      method: "POST",
      body: {
        from: "arclen",
        to: options.to || "ramal-worker",
        type: "worker.spawn",
        body: {
          prompt: trimmedPrompt,
          runtime: options.runtime || "arclength",
          workspace: options.workspace,
          owner: options.owner || process.env.USER || "arclen",
          ttl_secs: ttlSecs,
          ...(requestedJobId ? { job_id: requestedJobId } : {}),
        },
      },
    },
  );

  if (options.json) {
    console.log(JSON.stringify(response, null, 2));
    return;
  }

  const ids = extractDispatchIds(response, requestedJobId);
  console.log("Ramal dispatch sent.");
  if (ids.despachoId) {
    console.log(`Despacho id: ${ids.despachoId}`);
  }
  if (ids.jobId) {
    console.log(`Job id: ${ids.jobId}`);
  } else {
    console.log(
      "Job id: (assigned by worker; use `arclen ramal list` or status after spawn)",
    );
  }
  if (Array.isArray(response.delivered_to) && response.delivered_to.length) {
    console.log(`Delivered to: ${response.delivered_to.join(", ")}`);
  }
  if (response.federated) {
    console.log("Federated: true");
  }
}

export async function listRamalJobs(
  options: RamalStatusOptions = {},
): Promise<void> {
  const response = await fetchWorkerStatus(options);
  const open = response.worker?.open || [];
  const closed = response.worker?.closed || [];

  if (options.json) {
    console.log(
      JSON.stringify(
        {
          open_count: response.worker?.open_count ?? open.length,
          closed_count: response.worker?.closed_count ?? closed.length,
          open,
          closed,
        },
        null,
        2,
      ),
    );
    return;
  }

  console.log(
    `Open jobs: ${response.worker?.open_count ?? open.length}; closed: ${response.worker?.closed_count ?? closed.length}`,
  );
  for (const job of open) {
    console.log(`- [open] ${job.job_id} status=${job.status}`);
  }
  for (const job of closed.slice(0, 20)) {
    console.log(`- [closed] ${job.job_id} status=${job.status}`);
  }
  if (closed.length > 20) {
    console.log(`- … ${closed.length - 20} more closed jobs omitted`);
  }
}

export async function getRamalJobStatus(
  jobId: string,
  options: RamalStatusOptions = {},
): Promise<void> {
  const trimmedJobId = jobId.trim();
  if (!trimmedJobId) {
    throw new Error("jobId is required for ramal status.");
  }

  const response = await fetchWorkerStatus(options);
  const open = response.worker?.open || [];
  const closed = response.worker?.closed || [];
  const job = [...open, ...closed].find((item) => item.job_id === trimmedJobId);

  if (!job) {
    throw new Error(`Ramal job not found in status snapshot: ${trimmedJobId}`);
  }

  if (options.json) {
    console.log(JSON.stringify(job, null, 2));
    return;
  }

  printWorkerJob(job);
}

async function fetchWorkerStatus(
  options: RamalStatusOptions,
): Promise<WorkerStatusApiResponse> {
  return ramalRequest<WorkerStatusApiResponse>(
    options.statusBaseUrl || getDefaultRamalStatusBaseUrl(),
    "/status/api.json",
  );
}

function printWorkerJob(job: WorkerJob): void {
  console.log(`Job: ${job.job_id}`);
  console.log(`Status: ${job.status}`);
  if (job.runtime) {
    console.log(`Runtime: ${job.runtime}`);
  }
  if (job.owner) {
    console.log(`Owner: ${job.owner}`);
  }
  if (job.workspace) {
    console.log(`Workspace: ${job.workspace}`);
  }
  if (job.exit_code !== undefined && job.exit_code !== null) {
    console.log(`Exit code: ${job.exit_code}`);
  }
  if (job.last_error) {
    console.log(`Last error: ${job.last_error}`);
  }
}

export async function confirmSensitiveDispatch(
  options: Pick<RamalDispatchOptions, "yes">,
  prompt: string,
): Promise<void> {
  if (options.yes) {
    return;
  }

  if (process.stdin.isTTY !== true) {
    throw new Error(
      "Sensitive Ramal dispatch requires --yes in non-interactive mode.",
    );
  }

  const answer = await questionWithChoices(
    `Sensitive Ramal dispatch for prompt "${prompt}". Proceed? [y/N] `,
    ["y", "n", "Y", "N"],
    "N",
    "Please answer y or n.",
  );

  if (answer.toLowerCase() !== "y") {
    throw new Error("Sensitive Ramal dispatch cancelled by user.");
  }
}

export function parseTtlSecs(value?: string): number {
  if (!value) {
    return 1800;
  }
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Invalid ttl seconds: ${value}`);
  }
  return parsed;
}
