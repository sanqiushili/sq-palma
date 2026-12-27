import type { PalmaState } from "./types.js";

export interface VercelAiStateInput {
  /** Vercel AI SDK `useChat().status` ("submitted" | "streaming" | "ready" | "error") */
  status?: "submitted" | "streaming" | "ready" | "error" | string;
  /** Optional active tool calls / tool invocations on the latest assistant message */
  toolInvocations?: Array<{
    toolName?: string;
    state?: "partial-call" | "call" | "result" | "approval-requested" | string;
  }>;
  /** True when the user's microphone / voice input is actively capturing */
  isListening?: boolean;
  /** True when waiting in a queue for scheduling / compute slots */
  isQueued?: boolean;
  /** True when waiting on an explicit Human-in-the-Loop confirmation */
  needsApproval?: boolean;
  /** True briefly right after a generation completes (triggers finger snap) */
  justFinished?: boolean;
  /** True when the model is currently emitting reasoning / chain-of-thought tokens */
  isReasoning?: boolean;
}

const SEARCH_TOOL_PATTERN = /search|web|browse|fetch|query|lookup|retriev|rag|grep|read|find/i;

/**
 * Maps Vercel AI SDK / generic Agent lifecycle state into a semantic `PalmaState`
 * in one line of code.
 */
export function mapVercelAiState(input: VercelAiStateInput): PalmaState {
  if (input.status === "error") return "error";
  if (input.needsApproval) return "approval";
  if (input.isListening) return "listening";
  if (input.isQueued || input.status === "queued") return "queued";

  const activeTool = input.toolInvocations?.find(
    (t) => t.state !== "result"
  );
  if (activeTool) {
    if (activeTool.state === "approval-requested") return "approval";
    if (activeTool.toolName && SEARCH_TOOL_PATTERN.test(activeTool.toolName)) {
      return "searching";
    }
    return "tool";
  }

  if (input.isReasoning || input.status === "submitted") return "thinking";
  if (input.status === "streaming") return "streaming";
  if (input.justFinished) return "done";
  return "idle";
}
