#!/usr/bin/env node

// MUST be the first import - intercepts console/stdout/stderr before any dependencies load
import "./init.js";

import { Command } from "commander";

import { chat } from "./commands/chat.js";
import { checks } from "./commands/checks.js";
import { listSessionsCommand } from "./commands/ls.js";
import {
  dispatchRamalJob,
  getRamalJobStatus,
  listRamalJobs,
} from "./commands/ramal.js";
import {
  ramalPollStatus,
  runRamalPollOnce,
  startExternalRamalPoller,
  stopExternalRamalPoller,
} from "./commands/ramalPoll.js";
import {
  openOrcaWorkspace,
  printOrcaStatus,
  printOrcaWorkspaces,
} from "./commands/orca.js";
import { orchOrderFromFile } from "./commands/orch.js";
import { review } from "./commands/review.js";
import { serve } from "./commands/serve.js";
import { setup } from "./commands/setup.js";
import {
  handleValidationErrors,
  validateFlags,
} from "./flags/flagValidator.js";
import { configureConsoleForHeadless, safeStderr } from "./init.js";
import { addCommonOptions, mergeParentOptions } from "./shared-options.js";
import { post } from "./util/apiClient.js";
import { markUnhandledError } from "./util/errorState.js";
import { gracefulExit } from "./util/exit.js";
import { logger } from "./util/logger.js";
import { readStdinSync } from "./util/stdin.js";
import { getVersion } from "./version.js";

// TUI lifecycle and two-stage exit state management
let tuiUnmount: (() => void) | null;
let showExitMessage: boolean;
let exitMessageCallback: (() => void) | null;
let lastCtrlCTime: number;

// Agent ID for serve mode - set when serve command is invoked with --id
let agentId: string | undefined;

// Initialize state immediately to avoid temporal dead zone issues with exported functions
(function initializeTUIState() {
  tuiUnmount = null;
  showExitMessage = false;
  exitMessageCallback = null;
  lastCtrlCTime = 0;
})();

// Set the agent ID for error reporting (called by serve command)
export function setAgentId(id: string | undefined) {
  agentId = id;
}

// Register TUI cleanup function for graceful shutdown
export function setTUIUnmount(unmount: () => void) {
  tuiUnmount = unmount;
}

// Register callback to trigger UI updates when exit message state changes
export function setExitMessageCallback(callback: () => void) {
  exitMessageCallback = callback;
}

// Sets up SIGINT handler that requires double Ctrl+C within 1 second to exit
export function enableSigintHandler() {
  // Remove all existing SIGINT listeners first
  process.removeAllListeners("SIGINT");

  process.on("SIGINT", async () => {
    const now = Date.now();
    const timeSinceLastCtrlC = now - lastCtrlCTime;

    if (timeSinceLastCtrlC <= 1000 && lastCtrlCTime !== 0) {
      // Second Ctrl+C within 1 second - exit
      showExitMessage = false;
      if (tuiUnmount) {
        tuiUnmount();
      }
      await gracefulExit(0);
    } else {
      // First Ctrl+C or too much time elapsed - show exit message
      lastCtrlCTime = now;
      showExitMessage = true;
      if (exitMessageCallback) {
        exitMessageCallback();
      }

      // Hide message after 1 second
      setTimeout(() => {
        showExitMessage = false;
        if (exitMessageCallback) {
          exitMessageCallback();
        }
      }, 1000);
    }
  });
}

// Check if "ctrl+c to exit" message should be displayed
export function shouldShowExitMessage(): boolean {
  return showExitMessage;
}

// Helper to report unhandled errors to the API when running in serve mode
async function reportUnhandledErrorToApi(error: Error): Promise<void> {
  if (!agentId) {
    // Not running in serve mode with an agent ID, skip API reporting
    return;
  }

  try {
    await post(`agents/${agentId}/status`, {
      status: "FAILED",
      errorMessage: `Unhandled error: ${error.message}`,
    });
    logger.debug(`Reported unhandled error to API for agent ${agentId}`);
  } catch (apiError) {
    // If API reporting fails, just log it - don't crash
    logger.debug(
      `Failed to report error to API: ${apiError instanceof Error ? apiError.message : String(apiError)}`,
    );
  }
}

// Add global error handlers to prevent uncaught errors from crashing the process
process.on("unhandledRejection", (reason, promise) => {
  // Mark that an unhandled error occurred - this will cause non-zero exit
  markUnhandledError();

  // Extract useful information from the reason
  const errorDetails = {
    promiseString: String(promise),
    reasonType: typeof reason,
    reasonConstructor: reason?.constructor?.name,
  };

  // If reason is an Error, use it directly for better stack traces
  if (reason instanceof Error) {
    logger.error("Unhandled Promise Rejection", reason, errorDetails);
    // Report to API if running in serve mode
    reportUnhandledErrorToApi(reason).catch(() => {
      // Silently fail if API reporting errors - already logged in helper
    });
  } else {
    // Convert non-Error reasons to Error for consistent handling
    const error = new Error(`Unhandled rejection: ${String(reason)}`);
    logger.error("Unhandled Promise Rejection", error, {
      ...errorDetails,
      originalReason: String(reason),
    });
    // Report to API if running in serve mode
    reportUnhandledErrorToApi(error).catch(() => {
      // Silently fail if API reporting errors - already logged in helper
    });
  }

  // Don't exit the process immediately, but hasUnhandledError will cause non-zero exit later
});

process.on("uncaughtException", (error) => {
  // Mark that an unhandled error occurred - this will cause non-zero exit
  markUnhandledError();

  logger.error("Uncaught Exception:", error);
  // Report to API if running in serve mode
  reportUnhandledErrorToApi(error).catch(() => {
    // Silently fail if API reporting errors - already logged in helper
  });
  // Don't exit the process immediately, but hasUnhandledError will cause non-zero exit later
});

// keyboard interruption handler for non-TUI flows
process.on("SIGINT", async () => {
  await gracefulExit(130);
});

const program = new Command();

program
  .name("arclen")
  .description(
    "ArclengthContinuation CLI - AI-powered development assistant. Starts an interactive session by default, use -p/--print for non-interactive output.",
  )
  .version(getVersion(), "-v, --version", "Display version number");

// Root command - chat functionality (default)
// Add common options to the root command
addCommonOptions(program)
  .argument("[prompt]", "Optional prompt to send to the assistant")
  .option("-p, --print", "Print response and exit (useful for pipes)")
  .option(
    "--format <format>",
    "Output format for headless mode (json). Only works with -p/--print flag.",
  )
  .option(
    "--silent",
    "Strip <think></think> tags and excess whitespace from output. Only works with -p/--print flag.",
  )
  .option("--resume", "Resume from last session")
  .option("--fork <sessionId>", "Fork from an existing session ID")
  .option(
    "--beta-subagent-tool",
    "Enable beta Subagent tool for invoking subagents",
  )
  .action(async (prompt, options) => {
    // Handle piped input - detect it early and decide on mode
    let stdinInput = null;

    if (!options.print) {
      // Check if there's piped input available
      stdinInput = readStdinSync();
      if (stdinInput) {
        // Use piped input as the initial prompt
        if (prompt) {
          // Combine stdin and prompt argument
          prompt = `${stdinInput}\n\n${prompt}`;
        } else {
          // Only stdin input, use as initial prompt
          prompt = stdinInput;
        }

        // We have piped input but want to use TUI mode
        // Store a flag to pass custom stdin to TUI
        (options as any).hasPipedInput = true;
      }
    }

    // Configure console overrides FIRST, before any other logging
    const isHeadless = options.print;
    configureConsoleForHeadless(isHeadless);
    logger.configureHeadlessMode(isHeadless);

    // Validate all command line flags
    const validation = validateFlags({
      print: options.print,
      format: options.format,
      silent: options.silent,
      readonly: options.readonly,
      auto: options.auto,
      config: options.config,
      resume: options.resume,
      fork: options.fork,
      allow: options.allow,
      ask: options.ask,
      exclude: options.exclude,
      isRootCommand: true,
      commandName: "arclen",
    });

    if (!validation.isValid) {
      handleValidationErrors(validation.errors);
    }

    if (options.verbose) {
      logger.setLevel("debug");
      const logPath = logger.getLogPath();
      const sessionId = logger.getSessionId();
      // In headless mode, suppress these verbose logs
      if (!isHeadless) {
        console.log(`Verbose logging enabled (session: ${sessionId})`);
        console.log(`Logs: ${logPath}`);
        console.log(
          `Filter this session: grep '\\[${sessionId}\\]' ${logPath}`,
        );
      }
      logger.debug("Verbose logging enabled");
    }

    // Handle piped input for headless mode (only if we haven't already read it)
    if (options.print && !stdinInput) {
      const headlessStdinInput = readStdinSync();
      if (headlessStdinInput) {
        if (prompt) {
          // Combine stdin and prompt argument - stdin comes first in XML block
          prompt = `<stdin>\n${headlessStdinInput}\n</stdin>\n\n${prompt}`;
        } else {
          // Only stdin input, use as-is
          prompt = headlessStdinInput;
        }
      }
    }

    // In headless mode, ensure we have a prompt unless using --agent flag or --resume flag
    // Agent files can provide their own prompts, and resume can work without new input
    if (options.print && !prompt && !options.agent && !options.resume) {
      safeStderr(
        "Error: A prompt is required when using the -p/--print flag, unless --prompt, --agent, or --resume is provided.\n\n",
      );
      safeStderr("Usage examples:\n");
      safeStderr('  arclen -p "please review my current git diff"\n');
      safeStderr('  echo "hello" | arclen -p\n');
      safeStderr('  arclen -p "analyze the code in src/"\n');
      safeStderr("  arclen -p --agent my-org/my-agent\n");
      safeStderr("  arclen -p --prompt my-org/my-prompt\n");
      safeStderr("  arclen -p --resume\n");
      await gracefulExit(1);
    }

    // Map --print to headless mode
    options.headless = options.print;
    options.print = undefined;
    await chat(prompt, options);
  });

// List sessions subcommand
program
  .command("ls")
  .description("List recent chat sessions and select one to resume")
  .option("--json", "Output in JSON format")
  .action(async (options) => {
    await listSessionsCommand({
      format: options.json ? "json" : undefined,
    });
  });

// Setup subcommand
program
  .command("setup")
  .description("Configure the LLM provider used by ArclengthContinuation")
  .action(async () => {
    await setup();
  });

// Serve subcommand
program
  .command("serve [prompt]", { hidden: true })
  .description("Start an HTTP server with /state and /message endpoints")
  .option(
    "--timeout <seconds>",
    "Inactivity timeout in seconds (default: 300)",
    "300",
  )
  .option("--port <port>", "Port to run the server on (default: 8000)", "8000")
  .option(
    "--id <storageId>",
    "Upload session snapshots to ArclengthContinuation-managed storage using the provided identifier",
  )
  .option(
    "--beta-upload-artifact-tool",
    "Enable beta UploadArtifact tool for uploading screenshots, videos, and logs",
  )
  .action(async (prompt, options) => {
    // Merge parent options with subcommand options
    const mergedOptions = mergeParentOptions(program, options);

    if (mergedOptions.verbose) {
      logger.setLevel("debug");
      logger.debug("Verbose logging enabled");
    }

    await serve(prompt, mergedOptions);
  });

// Checks subcommand
program
  .command("checks [action] [pr-url]")
  .description("Show CI check statuses for a PR")
  .action(async (action: string | undefined, prUrl: string | undefined) => {
    await checks(action, prUrl);
  });

// Ramal subcommands
const ramalCommand = program
  .command("ramal")
  .description("Dispatch and inspect Ramal worker jobs");

ramalCommand
  .command("dispatch <prompt>")
  .description("Dispatch a worker job to Ramal")
  .option("--base-url <url>", "Ramal central base URL")
  .option("--to <ramal>", "Destination ramal/job target", "ramal-worker")
  .option("--runtime <runtime>", "Worker runtime", "arclength")
  .option("--workspace <path>", "Workspace path for the worker job")
  .option("--owner <owner>", "Owner recorded in the worker job")
  .option("--job-id <id>", "Optional job id forwarded in the spawn body")
  .option("--ttl-secs <seconds>", "Worker job TTL in seconds", "1800")
  .option(
    "--sensitive",
    "Mark the dispatch as sensitive and require explicit human confirmation",
  )
  .option("-y, --yes", "Skip interactive confirmation for sensitive jobs")
  .option("--json", "Print the raw JSON response")
  .action(async (prompt: string, options) => {
    const mergedOptions = mergeParentOptions(program, options);
    await dispatchRamalJob(prompt, mergedOptions);
  });

ramalCommand
  .command("list")
  .description("List open/closed Ramal worker jobs from the status surface")
  .option("--status-base-url <url>", "Ramal docs/status base URL")
  .option("--json", "Print the raw JSON response")
  .action(async (options) => {
    const mergedOptions = mergeParentOptions(program, options);
    await listRamalJobs(mergedOptions);
  });

ramalCommand
  .command("status <jobId>")
  .description("Read worker job status from the Ramal status surface")
  .option("--status-base-url <url>", "Ramal docs/status base URL")
  .option("--json", "Print the raw JSON response")
  .action(async (jobId: string, options) => {
    const mergedOptions = mergeParentOptions(program, options);
    await getRamalJobStatus(jobId, mergedOptions);
  });

ramalCommand
  .command("poll")
  .description(
    "Opt-in Ramal poller (default off). Subcommands: status|once|on|off",
  )
  .argument("[action]", "status | once | on | off", "status")
  .option("--base-url <url>", "Ramal central base URL")
  .option("--id <ramal>", "Ramal id for register/listen", "arclen")
  .option("--drop-root <path>", "Drop-box root for poll JSON")
  .option("--json", "Print JSON")
  .action(async (action: string, options) => {
    const merged = mergeParentOptions(program, options);
    const act = (action || "status").toLowerCase();
    if (act === "status") {
      await ramalPollStatus(merged);
      return;
    }
    if (act === "once") {
      await runRamalPollOnce({
        baseUrl: merged.baseUrl,
        id: merged.id,
        dropRoot: merged.dropRoot,
        json: merged.json,
        requireEnvEnable: false,
      });
      return;
    }
    if (act === "on") {
      process.env.ARCLEN_RAMAL_POLL = "1";
      await startExternalRamalPoller();
      await ramalPollStatus(merged);
      return;
    }
    if (act === "off") {
      delete process.env.ARCLEN_RAMAL_POLL;
      await stopExternalRamalPoller();
      await ramalPollStatus(merged);
      return;
    }
    throw new Error(`Unknown ramal poll action: ${action}`);
  });

const orcaCommand = program
  .command("orca")
  .description("Control-plane helpers for Orca ADE/IDE (ARC-ORCA R2)");

orcaCommand
  .command("status")
  .description("Probe local or remote Orca reachability")
  .option("--host <host>", "Remote user@host or ramal:<id>")
  .option("--json", "Print JSON")
  .action(async (options) => {
    const merged = mergeParentOptions(program, options);
    await printOrcaStatus(merged);
  });

orcaCommand
  .command("workspaces")
  .description("List Orca workspaces / recent worktrees")
  .option("--host <host>", "Remote user@host or ramal:<id>")
  .option("--json", "Print JSON")
  .action(async (options) => {
    const merged = mergeParentOptions(program, options);
    await printOrcaWorkspaces(merged);
  });

orcaCommand
  .command("open")
  .description("Open a path/workspace in Orca (local)")
  .option("--path <path>", "Filesystem path to open")
  .option("--workspace <id>", "Workspace id")
  .option("--host <host>", "Remote (not implemented in this slice)")
  .option("--sensitive", "Require confirmation gate")
  .option("-y, --yes", "Skip confirmation")
  .action(async (options) => {
    const merged = mergeParentOptions(program, options);
    await openOrcaWorkspace(merged);
  });

const orchCommand = program
  .command("orch")
  .description("Deterministic orchestration helpers (Atomic Prompt workflow)");

orchCommand
  .command("order <file>")
  .description("Validate and print execution order for a workflow JSON file")
  .option("--json", "Print JSON")
  .action(async (file: string, options) => {
    const merged = mergeParentOptions(program, options);
    await orchOrderFromFile(file, merged);
  });

// Review subcommand
program
  .command("review")
  .description("Run AI-powered reviews on your changes")
  .option("--base <ref>", "Base git ref to diff against (default: auto-detect)")
  .option("--format <format>", "Output format")
  .option("--fix", "Automatically apply suggested fixes")
  .option("--patch", "Show patches")
  .option("--fail-fast", "Stop on first failure")
  .option("--review-agents <agents...>", "Specific review agents to run")
  .option("--verbose", "Enable verbose logging")
  .action(async (options) => {
    await review(options);
  });

// Handle unknown commands
program.on("command:*", () => {
  console.error(`Error: Unknown command '${program.args.join(" ")}'\n`);
  program.outputHelp();
  void gracefulExit(1);
});

export async function runCli(): Promise<void> {
  // Handle internal worker subprocess for arclen review
  if (process.argv.includes("--internal-review-worker")) {
    const { runReviewWorker } = await import(
      "./commands/review/reviewWorker.js"
    );
    await runReviewWorker();
    return;
  }

  // Parse arguments and handle errors
  try {
    program.parse();
  } catch (error) {
    console.error(error);
    process.exit(1);
  }

  process.on("SIGTERM", async () => {
    await gracefulExit(0);
  });
}
