import type { NextRequest } from "next/server";
import OpenAI from "openai";
import { buildContext } from "@/lib/context";
import { checkMutationRate } from "@/lib/rate-limit";
import { aiEnabled, getOpenAI, CHAT_MODEL, CHAT_REASONING_EFFORT } from "@/lib/ai";
import { chatToolsFor, TOOL_UI, runTool, isReadTool, runProposal, isProposalTool, isSelfServiceProposal, isAnswerTool, parseComposeAnswer, SCREEN_PATHS, type Proposal, type ToolAccess, type AnswerRow, type WireAnswerRow } from "@/lib/ai-tools";
import { createRefIndex, attachRefs, noteRefs } from "@/lib/ai-refs";
import { createShapeEvidence, buildShape, attachPeople, checkVerdict } from "@/lib/ai-shapes";
import { resolveTone } from "@/lib/ai-tone";
import { buildSystemPrompt } from "@/lib/ai-prompt";
import { getPeek } from "@/lib/services/peek-service";
import { tryFastPath, matchIntent } from "@/lib/ai-fastpath";
import { isScreenKey, screenForPage, withPage, SCREEN_PATHS as SCREENS } from "@/lib/ai-screens";
import { helpPreseed, guideFor, guideForSlug } from "@/lib/ai-help";
import { playbookSlug, playbookFits, PLAYBOOK_KEYS } from "@/lib/ai-howto";
import { kitEnabled } from "@/lib/ai-shape-request";
import { takeChatTurn, recordChatTokens, capReply, type ChatTurn } from "@/lib/services/ai-usage-service";
import { buildBrief, briefMessages, BRIEF_STEP, type Brief } from "@/lib/ai-brief";
import { withIdleTimeout, StreamIdleTimeoutError, STREAM_IDLE_MS } from "@/lib/ai-stream";
import { assembleToolCalls, stepId, stepNameSettled } from "@/lib/ai-ledger";
import { draftVerdict } from "@/lib/ai-verdict-draft";
import { logError, logTiming } from "@/lib/observability";
import type { AnswerCitation, ChatAvailability, ChatStreamEventName, ChatStreamEvents } from "@/lib/api-types";
import { filesEnabled, FILE_MAX_BYTES, FILES_PER_THREAD, FILE_EXTENSIONS, CHAT_FILE_CHARS_BUDGET, FILE_ANSWER_MAX_ROWS } from "@/lib/files/limits";
import { chatAttachmentIds } from "@/lib/validation/ai";
import { listActiveByPublicIds, loadAttachmentContent, touchAttachments, type ChatAttachmentMeta } from "@/lib/services/chat-attachment-service";
import { createFileContext, shouldBlockProposal, resolveCites, BLOCKED_FILE_CONTEXT, type FileToolContext } from "@/lib/ai-files";
import { buildPreseed } from "@/lib/ai-file-tools";
import { MAX_ITERS, roundOptions, isToolRound, LAST_ROUND_NOTE, CUT_OFF_NOTE, CUT_SHORT_TEXT, NO_ANSWER_TEXT } from "@/lib/ai-answer-guard";

// Force the Node runtime — Edge would buffer SSE differently and we want full
// control over the stream lifecycle. (NOT setting runtime = "edge".)
export const dynamic = "force-dynamic";

const MAX_HISTORY_MSGS = 12;  // bound input size — fewer prior turns = fewer input tokens = faster
const MAX_PRIOR_CONTENT_CHARS = 600; // trim long prior messages; recent turns matter more than verbatim history

interface ClientMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

// ── SSE protocol ─────────────────────────────────────────────────────────────
// open       {}                             — flushed immediately (paint "thinking")
// step       { id, verb, source? }          — a tool call the model has NAMED; renders PENDING.
//                                             Emitted mid-stream, the moment the name is final
//                                             (see the delta loop) — not when the batch dispatches.
// step_start { id }                         — that step is now executing; renders ACTIVE
// step_done  { id, finding? }               — that step settled; finding derived from the REAL
//                                             result, sent as each tool resolves (not per batch)
// step_drop  { ids }                        — named steps that will never run (truncated turn);
//                                             the client removes them rather than spinning forever
// composing  {}                             — the model is writing the answer, not calling tools
// verdict_draft { verdict }                 — the verdict, read out of compose_answer the moment its
//                                             string closes, while the rows are still being written
//                                             (lib/ai-verdict-draft). PROVISIONAL: `answer` is final.
// verdict_drop  {}                          — that draft was sent back or abandoned; remove it
// proposal   Proposal                       — writ card (see lib/ai-tools.ts)
// answer     { verdict, rows, follows, sources, askback? } — structured final answer; sources are
//                                             server-derived from the read tools actually run.
//                                             Advisory rows additionally carry a `tier` and a
//                                             `screen` resolved from a closed enum (see resolveScreen).
// text       { delta }                      — plain-prose fallback (refusals, how-to, fast-path, errors)
// notice     { kind }                       — the turn ended in a status (timeout/error/cut_short); sent
//                                             just before that status's text, which older clients show
// note_refs  { refs: [{ text, ref }] }      — after a plain-text reply: names in it that are records
//                                             this turn read (lib/ai-refs noteRefs)
// done       {}
// The client renders steps as the working line (chat/WorkingLine.tsx): one chip
// per record, pending → reading → read with its finding, under a status line
// that says "Writing the answer" once `composing` arrives.
//
// Step ids are `${iter}:${rawDeltaIndex}` — the RAW tool_calls delta index, never
// a position in a filtered array. A compacted index would drift the instant any
// index streamed without a usable name, and every later step_done would miss.

function sseEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

/**
 * Swap an advisory row's model-supplied screen KEY for the label+path the
 * client can navigate to. The lookup is the whole point: the key is model
 * output, so mapping it through a closed table here is what guarantees the
 * client never receives a link target the model authored. Paths are relative to
 * the org — the client prefixes its own `/[slug]`, which it already knows, so
 * the answer payload never carries a tenant identifier it could get wrong.
 * A key that isn't in the table was already dropped by parseComposeAnswer.
 */
function resolveScreen(row: AnswerRow): WireAnswerRow {
  // `cite` is a request the route already resolved into `citations`, and `date`
  // only helped a shape find its records; neither ships.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { screen, cite, date, ...rest } = row;
  if (!isScreenKey(screen)) return rest;
  const hit = SCREEN_PATHS[screen];
  return { ...rest, screen: { label: hit.label, path: hit.path } };
}

export async function POST(req: NextRequest) {
  // buildContext gates on an active Membership (not just a resolvable org), which
  // requireUser() did NOT — a member removed from their only org could still
  // resolve their stale home org and reach these read tools. ctx.db is org-scoped
  // for every tool query. Rate limiting is handled explicitly below (20/min), so
  // skip buildContext's default writer limit.
  const { ctx, error } = await buildContext({ rateLimit: false });
  if (error) return error;

  if (!aiEnabled()) return Response.json({ enabled: false });

  // Rate-limit: 20 chat messages per minute per brother.
  const limited = checkMutationRate(ctx.actorId, 20, 60_000);
  if (limited) return limited;

  const body = await req.json().catch(() => null) as { messages?: ClientMessage[]; attachmentIds?: unknown; page?: unknown } | null;
  if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
    return Response.json({ error: "Invalid request: messages required" }, { status: 400 });
  }
  // Every file currently attached to the thread, by public id. Ignored entirely
  // while the feature flag is off; otherwise a malformed list is a 400.
  let attachmentIds: string[] = [];
  if (filesEnabled() && body.attachmentIds !== undefined) {
    const parsed = chatAttachmentIds.safeParse(body.attachmentIds);
    if (!parsed.success) return Response.json({ error: "Invalid request: attachmentIds" }, { status: 400 });
    attachmentIds = parsed.data;
  }

  // The page Ask Chapt was opened on, as a screen key — the client's string is
  // only matched against lib/ai-screens, never passed on. Unknown → null.
  const pageScreen = screenForPage(body.page);

  // Truncate to last N for safety; the client also caps but trust nothing.
  // Also trim long prior message content — exact verbatim history rarely matters,
  // and inflating context with old verbose assistant replies adds input tokens
  // and parse time before the first new token streams. The latest user message
  // is preserved in full (it's what the model is answering right now).
  const raw = body.messages.slice(-MAX_HISTORY_MSGS).filter(m =>
    (m.role === "user" || m.role === "assistant") && typeof m.content === "string"
  );
  const lastIdx = raw.length - 1;
  const history = raw.map((m, i) => {
    if (i === lastIdx) return m; // keep the new user message untouched
    if (m.content.length <= MAX_PRIOR_CONTENT_CHARS) return m;
    return { ...m, content: m.content.slice(0, MAX_PRIOR_CONTENT_CHARS) + "…" };
  });

  const openai = getOpenAI();
  if (!openai) return Response.json({ enabled: false });

  // Kick off the prompt build but don't await it here — awaiting before
  // constructing the Response delays the SSE headers (and the client's
  // "thinking" state) by a DB round trip on cache miss. The stream awaits it.
  // Who's asking, for the read tools whose app screens are permission-gated
  // and for proposal authority.
  const access: ToolAccess = {
    actorId: ctx.actorId,
    permissions: ctx.permissions,
    isOrgAdmin: ctx.isOrgAdmin,
    isPlatformAdmin: ctx.isPlatformAdmin,
  };

  // What the user actually typed, for the self-service builders' figure check
  // (a card's $ or hours must be a number the member said, not one the model
  // supplied). Assistant turns are excluded — the model can't vouch for itself.
  const userText = history.filter(m => m.role === "user").map(m => m.content).join("\n");

  // The caller's own live files among the ids sent — unknown, removed, expired,
  // another member's or another org's simply don't come back (forOwner). Started
  // now, awaited in the stream, like the prompt.
  const attachmentsPromise: Promise<ChatAttachmentMeta[]> = attachmentIds.length
    ? listActiveByPublicIds(ctx, attachmentIds).catch(() => [])
    : Promise.resolve([]);
  // Today's brief (lib/ai-brief): the reads most questions start with, run now
  // so the first model call can usually answer. Not on file turns (the
  // question is about the file) nor when the fast path will answer without
  // the model at all.
  const latestText = history.at(-1)?.content ?? "";
  const briefStart = performance.now();
  let briefMs: number | null = null;
  const briefPromise: Promise<Brief | null> = attachmentsPromise.then(files =>
    files.length || matchIntent(latestText)
      ? null
      : buildBrief(ctx.db, ctx.orgId, access).catch(() => null).finally(() => { briefMs = performance.now() - briefStart; }));
  const systemPromptPromise = Promise.all([attachmentsPromise, briefPromise]).then(([files, brief]) =>
    buildSystemPrompt(ctx.db, ctx.orgId, { id: ctx.actorId, name: ctx.actorName }, undefined, {
      ...(files.length ? { files: true } : {}),
      ...(brief ? { brief: true } : {}),
    }));

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      // enqueue throws once the client disconnects (controller closed) — and a
      // disconnect can land mid-loop, between tool results, or inside the catch
      // block itself. Swallow it: the work is already done or abandoned either
      // way, and throwing from here just turns a hangup into a logged error.
      let closed = false;
      // Typed against the shared stream protocol (lib/api-types/chat.ts), so an
      // event the web and native clients don't know about can't be emitted.
      const send = <E extends ChatStreamEventName>(event: E, data: ChatStreamEvents[E]) => {
        if (closed) return;
        try { controller.enqueue(encoder.encode(sseEvent(event, data))); }
        catch { closed = true; }
      };

      // ── Latency telemetry ──────────────────────────────────────────────
      // The dominant cost here is the LLM round-trips (one call per loop
      // iteration), not the DB tools. Capture per-iteration LLM ms, a TTFT
      // proxy (first streamed delta of the WHOLE request), and per-tool ms so
      // we can find the real p50/p95 hotspots and measure changes objectively.
      const reqStart = performance.now();
      const perIterMs: number[] = [];
      const toolMs: Record<string, number> = {};
      let ttftMs: number | null = null; // first visible token/tool-call across the request
      // When the first verdict draft and the final answer reached the client:
      // answerMs − draftMs is how much sooner the headline showed than before.
      let draftMs: number | null = null;
      let answerMs: number | null = null;
      // A draft is on the client's screen that no `answer` has confirmed yet.
      let draftPending = false;
      // Characters of brief handed to the model (0 = no brief this turn).
      let briefChars = 0;
      // True once a read tool other than the brief runs this turn.
      let ranTools = false;
      // The help article this turn read, for the "Read the guide" link under the
      // answer. Set only from search_help results (lib/ai-help guideFor), never
      // from anything the model wrote.
      let guide: { slug: string; title: string; path: string } | null = null;
      let totalIters = 0;
      let fastPathPattern: string | null = null;
      // The daily allowance (lib/services/ai-usage-service): this turn's count,
      // whether it was refused, and whether the help centre was consulted.
      let usage: ChatTurn | null = null;
      let capped = false;
      let askedHelp = false;
      let answeredStructured = false;
      let answeredProposal = false;
      let answeredNone = false;
      // Sources actually consulted this request (TOOL_UI labels, ordered dedup) —
      // attached to the structured answer server-side, never model-claimed.
      const consulted: string[] = [];
      // Records seen in this turn's tool results, so answer rows can carry the id
      // of what they stand for and open a peek instead of asking a follow-up.
      const refIndex = createRefIndex();
      // What the model read this turn, so a shape it names is only drawn from
      // data it actually consulted (lib/ai-shapes).
      const evidence = createShapeEvidence();
      let shapeType: string | null = null;
      let shapeMs: number | null = null;
      // Token usage summed over the request's model calls (stream_options.include_usage).
      let promptTokens = 0, cachedTokens = 0, completionTokens = 0;
      let fileCtx: FileToolContext | undefined;
      let attachmentCount = 0;
      // A file answer that cites nothing goes back to the model once.
      let citeRetried = false;
      // So does a verdict that contradicts the picture drawn under it (§2.3).
      let verdictRetried = false;
      // The answer guard (lib/ai-answer-guard): a turn always ends with something
      // the user can read. `forceAnswer` makes the next round compose_answer;
      // `salvaged` spends the one extra round a silent turn gets.
      let forceAnswer = false;
      let salvaged = false;
      let anyVisible = false;

      try {
        // Flush a tiny event before awaiting the system prompt. buildSystemPrompt
        // can cost a DB round trip on cache miss; sending "open" first lets the
        // client paint its "thinking" state immediately instead of waiting on it.
        send("open", {});

        // The caller's attached files, already validated as their own. A request
        // about files never takes the fast path below: a canned answer can't know
        // what the file says.
        const attachments = await attachmentsPromise;
        attachmentCount = attachments.length;
        if (attachments.length) {
          fileCtx = createFileContext(attachments, id => loadAttachmentContent(ctx, id));
          access.files = fileCtx;
        }

        // ── Deterministic fast-path ─────────────────────────────────────────
        // A large fraction of questions map to exactly one DB query with no
        // params to infer ("who hasn't paid dues?", "treasury balance?"). For
        // those, skip BOTH model round-trips: answer straight from the DB. Any
        // non-match / error returns null and we fall through to the LLM loop
        // unchanged, so the worst case is "no faster than before," never wrong.
        const latest = history.at(-1);
        const fast = latest && !fileCtx ? await tryFastPath(latest.content, ctx.db, ctx.orgId, ctx.actorId, access) : null;
        if (fast) {
          fastPathPattern = fast.pattern;
          ttftMs = performance.now() - reqStart;
          // One-step ledger so the thinking state never looks dead, then the text.
          const ui = TOOL_UI[fast.tool];
          if (ui) {
            send("step", { id: "fast:0", verb: ui.verb, ...(ui.source ? { source: ui.source } : {}) });
            send("step_done", { id: "fast:0" });
          }
          if (fast.answer) {
            const { verdict, shape, rows } = fast.answer;
            const tone = resolveTone(undefined, shape);
            send("answer", { verdict, rows: rows.map(resolveScreen), follows: [], ...(shape ? { shape } : {}), ...(tone ? { tone } : {}), sources: ui?.source ? [ui.source] : [] });
            shapeType = shape?.type ?? null;
          } else {
            send("text", { delta: fast.text });
          }
          send("done", {});
          return; // finally{} still runs: emits the timing line + closes the stream
        }

        // ── Daily allowance ─────────────────────────────────────────────────
        // Only turns that reach the model count, so the instant answers above
        // stay free and keep working past the cap. A counting failure lets the
        // turn through: the cap guards spend, it must never take chat down.
        try {
          usage = await takeChatTurn(ctx);
        } catch (err) {
          console.error("[ai-usage] couldn't count the turn; letting it through", err);
        }
        if (usage && !usage.ok && usage.limit !== null) {
          capped = true;
          send("text", { delta: capReply(usage.limit, usage.timeZone) });
          send("done", {});
          return;
        }

        const [systemPrompt, brief] = await Promise.all([systemPromptPromise, briefPromise]);
        const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
          { role: "system", content: systemPrompt },
          // Ahead of the conversation, so system prompt + brief is one prefix a
          // follow-up repeats byte for byte (the brief is cached per asker).
          ...(brief ? briefMessages(brief) : []),
          ...history.map(m => ({ role: m.role, content: m.content }) as OpenAI.Chat.Completions.ChatCompletionMessageParam),
        ];
        if (brief) {
          briefChars = brief.chars;
          // The brief's reads count as this turn's reads: rows resolve to its
          // records and pictures may draw from it, as if the model had called them.
          for (const c of brief.calls) {
            refIndex.add(c.name, c.result);
            evidence.add(c.name, c.args, c.result);
          }
        }
        const tools = chatToolsFor(!!fileCtx);

        // Files: the list (and, on the turn a small file arrives, its text) go in
        // as already-answered tool calls after the latest user message — always
        // in the tool role, inside the untrusted-content envelope.
        if (fileCtx) {
          const preseed = await buildPreseed(fileCtx);
          messages.push(...preseed.messages);
          for (const step of preseed.steps) {
            send("step", { id: step.id, verb: step.verb, ...(step.source ? { source: step.source } : {}) });
            send("step_done", { id: step.id, ...(step.finding ? { finding: step.finding } : {}) });
            if (step.source && !consulted.includes(step.source)) consulted.push(step.source);
          }
          await touchAttachments(ctx, fileCtx.files.map(f => f.id)).catch(() => {});
        }

        // A how-to ("how do I make someone treasurer") gets its help article
        // with the question, as an already-answered search_help call: grounded
        // in the real screens, and answered in one round instead of two. Local
        // search, no model call; a miss adds nothing and the model can still
        // call search_help itself.
        // Where they are, so "how do I add one?" on Treasury means a transaction.
        // A screen label from our own table, after the question: the cached
        // prefix (system prompt, brief, history) doesn't move.
        if (pageScreen) {
          messages.push({ role: "system", content: `PAGE: the user has Ask Chapt open on the ${SCREENS[pageScreen].label} page. Use it only to resolve 'this', 'here', 'one' or a missing subject; don't mention it otherwise.` });
        }
        const help = !fileCtx && latest ? helpPreseed(withPage(latest.content, pageScreen)) : null;
        if (help && kitEnabled() && latest) {
          // The playbooks this question fits, worked out here rather than left
          // to the model: with a matching article in hand it sometimes wrote
          // rows of its own instead of the steps drawn from the screen.
          const q = withPage(latest.content, pageScreen);
          const fits = PLAYBOOK_KEYS.filter(k => playbookFits(k, q)).slice(0, 3);
          if (fits.length) {
            help.result.playbooks = fits;
            help.result.note = fits.length === 1
              ? `A playbook covers this: answer with compose_answer shape steps, playbook ${fits[0]}. Keep the verdict to one line that agrees with its steps, and name no path or button the steps don't.`
              : `Playbooks that may cover this: ${fits.join(", ")}. If one is what was asked, answer with shape steps and that playbook; keep the verdict to one line and name no path or button the steps don't.`;
          }
        }
        if (help) {
          const id = "help_preseed";
          messages.push(
            { role: "assistant", content: null, tool_calls: [{ id, type: "function", function: { name: "search_help", arguments: JSON.stringify(help.args) } }] },
            { role: "tool", tool_call_id: id, content: JSON.stringify(help.result) },
          );
          const ui = TOOL_UI.search_help;
          const finding = ui.finding?.(help.result, help.args) ?? null;
          send("step", { id: "help", verb: ui.verb, ...(ui.source ? { source: ui.source } : {}) });
          send("step_done", { id: "help", ...(finding ? { finding } : {}) });
          if (ui.source && !consulted.includes(ui.source)) consulted.push(ui.source);
          ranTools = true;
          guide = guideFor(help.result);
          askedHelp = true;
        }

        // One round past MAX_ITERS exists only for the salvage of a silent turn.
        for (let iter = 0; iter <= MAX_ITERS; iter++) {
          if (iter === MAX_ITERS && !forceAnswer) break;
          totalIters = iter + 1;
          // The last regular round reads nothing more: it answers from what's in hand.
          if (iter === MAX_ITERS - 1 && !forceAnswer) {
            forceAnswer = true;
            messages.push({ role: "system", content: LAST_ROUND_NOTE });
          }
          const round = roundOptions(forceAnswer);
          const iterStart = performance.now();
          // Accumulate one assistant turn from the streamed deltas
          const assistantContent: string[] = [];
          // OpenAI tool_calls stream as separate deltas keyed by index → assemble them.
          const toolCallsByIndex = new Map<number, { id: string; name: string; argsBuf: string }>();
          // Raw delta indices we've already announced to the client as pending steps,
          // so the batch-dispatch pass below doesn't announce them twice and the
          // truncated-turn path knows exactly what to retract.
          const sentSteps = new Set<number>();
          let composingSent = false;
          let finishReason: string | null = null;

          // The model has results from the previous round and is now writing —
          // truthful the moment we ask for iteration 2+, before a token lands.
          if (iter > 0) { send("composing", {}); composingSent = true; }
          // A new round means last round's draft was sent back (or never
          // finished): take it off the screen before this round writes another.
          if (draftPending) { send("verdict_drop", {}); draftPending = false; }
          // Draft at most one verdict per round, from the first compose_answer.
          let draftIdx: number | null = null;

          const completion = await openai.chat.completions.create({
            model: CHAT_MODEL,
            messages,
            tools,
            tool_choice: round.tool_choice,
            // Parallel tool calls let the model emit several calls in one turn
            // instead of round-tripping for each — big latency win on questions
            // that need two or three lookups (e.g. "how are dues and attendance?").
            parallel_tool_calls: true,
            // Low reasoning effort: tool-selection turns don't benefit from deep
            // reasoning, and fewer reasoning tokens = faster first visible token.
            // NOTE: setting reasoning_effort makes gpt-5.2 reject any non-default
            // temperature (400: "only the default (1) value is supported"), so no
            // temperature here — terseness comes from the system prompt.
            reasoning_effort: CHAT_REASONING_EFFORT,
            // Sticky cache routing: the tools + system prompt prefix is ~5k
            // tokens and identical across an org's chat turns (the date line
            // changes daily, thresholds/semester every 5 min at most). Keying
            // by org routes repeat requests to the same cache shard, so the
            // prefix is served from OpenAI's prompt cache — lower TTFT on
            // every model call, including the per-tool-loop iterations.
            // File turns key separately: their tools and prompt differ, and
            // sharing a key would split the ordinary chats' cache shard.
            prompt_cache_key: fileCtx ? `chat-org-${ctx.orgId}-files` : `chat-org-${ctx.orgId}`,
            // Cap output length. Chat answers are short by design; on gpt-5.x this
            // is max_completion_tokens (counts reasoning tokens too — see lib/ai),
            // so it's higher than the old gpt-4o cap to leave reasoning headroom.
            // A forced answer round gets double: it has no later round to finish in.
            max_completion_tokens: round.max_completion_tokens,
            stream: true,
            // One final chunk carries the token counts, so cost is measurable per request.
            stream_options: { include_usage: true },
          });

          // Idle watchdog: the client `timeout` bounds the connect, not the gap
          // between streamed chunks. Abort the upstream stream if it stalls so the
          // SSE response can't hang indefinitely; the throw lands in the catch below.
          for await (const chunk of withIdleTimeout(completion, STREAM_IDLE_MS, () => completion.controller.abort())) {
            if (chunk.usage) {
              promptTokens += chunk.usage.prompt_tokens ?? 0;
              cachedTokens += chunk.usage.prompt_tokens_details?.cached_tokens ?? 0;
              completionTokens += chunk.usage.completion_tokens ?? 0;
            }
            const choice = chunk.choices[0];
            if (!choice) continue;
            const delta = choice.delta;

            if (typeof delta.content === "string" && delta.content.length > 0) {
              if (ttftMs === null) ttftMs = performance.now() - reqStart;
              assistantContent.push(delta.content);
              anyVisible = true;
              send("text", { delta: delta.content });
            }
            if (delta.tool_calls) {
              if (ttftMs === null) ttftMs = performance.now() - reqStart;
              for (const tc of delta.tool_calls) {
                const idx = tc.index;
                let slot = toolCallsByIndex.get(idx);
                if (!slot) {
                  slot = { id: tc.id ?? "", name: tc.function?.name ?? "", argsBuf: "" };
                  toolCallsByIndex.set(idx, slot);
                }
                if (tc.id) slot.id = tc.id;
                if (tc.function?.name) slot.name = tc.function.name;
                if (tc.function?.arguments) slot.argsBuf += tc.function.arguments;

                // The verdict is done long before the rows: send it now as a
                // draft. Cheap — one scan of a buffer of a few KB, stopping
                // once the draft is out.
                if (draftIdx === null && tc.function?.arguments && isAnswerTool(slot.name)) {
                  const v = draftVerdict(slot.argsBuf);
                  if (v) {
                    draftIdx = idx;
                    draftPending = true;
                    if (draftMs === null) draftMs = performance.now() - reqStart;
                    send("verdict_draft", { verdict: v });
                  }
                }

                // Announce the step the moment the NAME is final, mid-turn —
                // ahead of the batch dispatching, and staggered by real timing
                // because each name lands after the previous call's arguments.
                // See lib/ai-ledger for why "final" needs more than a non-empty
                // name. Anything failing the gate falls through to dispatch.
                if (!sentSteps.has(idx) && stepNameSettled(slot, TOOL_UI)) {
                  if (isAnswerTool(slot.name)) {
                    // compose_answer never gets a step — the call IS the answer.
                    if (!composingSent) { send("composing", {}); composingSent = true; }
                  } else {
                    const ui = TOOL_UI[slot.name];
                    send("step", { id: stepId(iter, idx), verb: ui.verb, ...(ui.source ? { source: ui.source } : {}) });
                    sentSteps.add(idx);
                  }
                }
              }
            }
            if (choice.finish_reason) finishReason = choice.finish_reason;
          }

          perIterMs.push(Math.round(performance.now() - iterStart));

          const fullText = assistantContent.join("");
          const toolCalls = assembleToolCalls(toolCallsByIndex);

          if (!isToolRound(finishReason, toolCalls.length)) {
            // Done — model returned a final assistant message. Any step already
            // announced mid-stream will never run (a turn truncated by
            // max_completion_tokens can strand a half-streamed call), so retract
            // it rather than leave the client spinning on it forever.
            if (sentSteps.size > 0) {
              send("step_drop", { ids: [...sentSteps].map(i => stepId(iter, i)) });
            }
            // Nothing visible came of this round — cut off mid-answer, or empty.
            // One more round, forced to answer, with room and a note to be brief.
            if (!fullText.trim() && !salvaged) {
              salvaged = true;
              forceAnswer = true;
              messages.push({ role: "system", content: CUT_OFF_NOTE });
              continue;
            }
            if (finishReason === "length" && fullText.trim()) {
              send("notice", { kind: "cut_short" });
              send("text", { delta: CUT_SHORT_TEXT });
            }
            // Records the reply names, so they can be tapped like rows.
            const named = fullText.trim() ? noteRefs(fullText, refIndex) : [];
            if (named.length) send("note_refs", { refs: named });
            break;
          }

          // Append the assistant turn (with its tool_calls) to message history.
          messages.push({
            role: "assistant",
            content: fullText || null,
            tool_calls: toolCalls.map(t => ({
              id: t.id,
              type: "function" as const,
              function: { name: t.name, arguments: t.argsBuf || "{}" },
            })),
          });

          // Each non-terminal call in this batch flips to ACTIVE as it dispatches.
          // Most were already announced pending from the delta loop above; the
          // fallback `step` covers anything that missed that gate (unknown tool
          // name, or a name that never got arguments). compose_answer gets no
          // step: the call IS the final answer (handled below); the client shows
          // its own standing "Composing the answer" line.
          const prepared = toolCalls.map(tc => {
            const id = stepId(iter, tc.idx);
            const ui = TOOL_UI[tc.name];
            if (!isAnswerTool(tc.name)) {
              if (!sentSteps.has(tc.idx)) {
                send("step", { id, verb: ui?.verb ?? tc.name, ...(ui?.source ? { source: ui.source } : {}) });
                sentSteps.add(tc.idx);
              }
              send("step_start", { id });
            }
            let argsObj: Record<string, unknown> = {};
            try { argsObj = tc.argsBuf ? JSON.parse(tc.argsBuf) : {}; }
            catch { argsObj = { _parse_error: tc.argsBuf }; }
            return { tc, argsObj, stepId: id };
          });

          const answerCall = prepared.find(p => isAnswerTool(p.tc.name));
          const execCalls = prepared.filter(p => !isAnswerTool(p.tc.name));
          // Decided before anything in the batch runs: a file read in this same
          // batch blocks a proposal in it, not just reads from earlier turns.
          const blockProposals = shouldBlockProposal(fileCtx, execCalls.map(p => p.tc.name));

          // Run tool calls CONCURRENTLY when the model emitted more than one in
          // this turn. Sequential awaits would add ~1 DB round trip per extra
          // tool; Promise.all collapses them. Tool messages must still appear
          // back in the SAME order as the tool_calls array, so we map → await all.
          const results = await Promise.all(execCalls.map(async ({ tc, argsObj, stepId }) => {
            const toolStart = performance.now();
            let resultPayload: unknown;
            let proposalEvent: Proposal | null = null;
            if (isReadTool(tc.name)) {
              resultPayload = await runTool(tc.name, argsObj, ctx.db, ctx.orgId, undefined, access);
            } else if (isProposalTool(tc.name) && blockProposals) {
              resultPayload = BLOCKED_FILE_CONTEXT;
            } else if (isProposalTool(tc.name)) {
              const proposal = await runProposal(tc.name, argsObj, ctx.db, { orgId: ctx.orgId, ...access, userText });
              if ("error" in proposal) {
                resultPayload = proposal;
              } else {
                proposalEvent = proposal;
                // The permission gates BOTH proposing and approving: a holder's
                // draft awaits their confirm; a non-holder's draft is BLOCKED
                // (not routed) and the model must say who does hold it.
                resultPayload = proposal.perm.canApprove
                  ? {
                      status: "awaiting_user_confirmation",
                      summary: proposal.summary,
                      note: "A confirm card has been shown to the user. Do not claim the action is complete. Reply briefly (≤1 short sentence) acknowledging the proposal.",
                    }
                  : {
                      status: "blocked_missing_permission",
                      summary: proposal.summary,
                      requiredPermission: proposal.perm.label,
                      heldBy: proposal.perm.holders ?? null,
                      note: "The user does NOT hold the permission this action requires, so the draft is blocked — they cannot approve it, and it will not be routed to anyone. A blocked card is shown. In ≤2 short sentences, tell them which permission it needs and who holds it. Do not claim anything was done.",
                    };
              }
            } else {
              resultPayload = { error: `Unknown tool: ${tc.name}` };
            }
            // Sum by tool name — the same tool can be called twice in one batch.
            toolMs[tc.name] = (toolMs[tc.name] ?? 0) + Math.round(performance.now() - toolStart);
            // Settle THIS step the moment ITS OWN result lands, rather than
            // waiting on the slowest tool in the batch — a batch that settled
            // all at once read as one pop instead of a ledger being posted.
            // Only the step event moves: tool results, consulted[] order and
            // proposals all stay in tool_calls order in the loop below.
            // The finding fn is pure and already error-boxed, so it's safe here.
            let finding: string | null = null;
            try { finding = TOOL_UI[tc.name]?.finding?.(resultPayload, argsObj) ?? null; }
            catch { finding = null; }
            send("step_done", { id: stepId, ...(finding ? { finding } : {}) });
            return { tc, argsObj, stepId, resultPayload, proposalEvent };
          }));

          // Emit results in tool_calls order so client step states stay aligned.
          for (const { tc, argsObj, resultPayload, proposalEvent } of results) {
            if (proposalEvent) { anyVisible = true; send("proposal", proposalEvent); }
            if (isReadTool(tc.name)) {
              ranTools = true;
              const ui = TOOL_UI[tc.name];
              let src: string | null | undefined;
              try { src = ui?.sourceOf ? ui.sourceOf(resultPayload, argsObj) : ui?.source; } catch { src = null; }
              if (src && !consulted.includes(src)) consulted.push(src);
              // Fold this payload's ids in while it's already in hand. In-memory
              // only — no query, nothing added to the wait before the answer.
              refIndex.add(tc.name, resultPayload);
              evidence.add(tc.name, argsObj, resultPayload);
              if (tc.name === "search_help") { guide = guideFor(resultPayload) ?? guide; askedHelp = true; }
            }
            messages.push({
              role: "tool",
              tool_call_id: tc.id,
              content: JSON.stringify(resultPayload),
            });
          }

          // Terminal structured answer: the compose_answer call IS the final
          // answer — emit it with the server-derived sources and stop, no extra
          // model round trip. A malformed call is fed back as its tool result so
          // the model retries next iteration; the abandoned message history is
          // fine on success because no further completion is requested.
          if (answerCall) {
            const parsed = parseComposeAnswer(answerCall.argsObj, { maxRows: fileCtx ? FILE_ANSWER_MAX_ROWS : undefined });
            if ("error" in parsed) {
              messages.push({ role: "tool", tool_call_id: answerCall.tc.id, content: JSON.stringify(parsed) });
            } else {
              // The shape the model named is drawn from org reads here, after the
              // model is done — DB time, not another model round trip. Its rows
              // replace the model's, which stay the fallback if the build fails.
              const { shapeRequest, cites, ...answer } = parsed;

              // Citations: keep only units served to the model this request.
              let verdictCitations: AnswerCitation[] = [];
              let rowCitations: AnswerCitation[][] = [];
              if (fileCtx) {
                const fc = fileCtx;
                [verdictCitations, rowCitations] = await Promise.all([
                  resolveCites(fc, cites, 4),
                  Promise.all(answer.rows.map(r => resolveCites(fc, r.cite, 3))),
                ]);
                const cited = verdictCitations.length > 0 || rowCitations.some(c => c.length > 0);
                if (fc.tainted && !cited && !citeRetried) {
                  citeRetried = true;
                  messages.push({
                    role: "tool",
                    tool_call_id: answerCall.tc.id,
                    content: JSON.stringify({
                      error:
                        "compose_answer: this answer draws on the attached files but cites none of the passages you read. Re-send it with `cite` on each row that comes from a file " +
                        "(the tags from the tool results, e.g. f1:p4 or f2:sh1!B2:D9) and `cites` for the verdict. If the files don't cover the question, say so and cite what you checked.",
                    }),
                  });
                  continue;
                }
              }
              const citedRows = answer.rows.map((r, i) => (rowCitations[i]?.length ? { ...r, citations: rowCitations[i] } : r));
              // A shape replaces the rows, and with them their file citations —
              // so an answer whose rows cite a file keeps its own rows.
              const drawShape = shapeRequest && !rowCitations.some(c => c.length > 0) ? shapeRequest : undefined;
              const shapeStart = performance.now();
              const [built, askback] = await Promise.all([
                drawShape ? buildShape(drawShape, evidence, ctx.db, ctx.orgId, {
                  // With refs, so a record can be drawn from the row's own record.
                  rows: attachRefs(answer.rows, refIndex),
                  access,
                  peek: (type, id) => getPeek(ctx, type, id),
                  question: history[history.length - 1]?.role === "user" ? withPage(history[history.length - 1].content, pageScreen) : undefined,
                }) : Promise.resolve(null),
                answer.askback ? attachPeople(answer.askback, refIndex, ctx.db, ctx.orgId) : Promise.resolve(undefined),
              ]);
              if (shapeRequest || answer.askback) shapeMs = Math.round(performance.now() - shapeStart);
              if (built) {
                // A "Yes" over a NO stamp, or "six" over a logbook of five: one
                // retry with the computed result, then the server's own sentence.
                const vc = checkVerdict(answer.verdict, built.shape, built.rows);
                if (!vc.ok && !verdictRetried) {
                  verdictRetried = true;
                  messages.push({ role: "tool", tool_call_id: answerCall.tc.id, content: JSON.stringify({ error: vc.feedback }) });
                  continue;
                }
                if (!vc.ok) answer.verdict = vc.fallback;
                shapeType = built.shape.type;
                // A playbook's steps carry their own article: link it.
                if (built.shape.type === "steps") guide = guideForSlug(playbookSlug(built.shape.playbook)) ?? guide;
              }
              // Answered from the brief alone: the ledger says so — one chip
              // for what was read before the question, not an empty trace.
              if (brief && !ranTools) {
                send("step", { id: "brief", verb: BRIEF_STEP.verb, source: BRIEF_STEP.source });
                send("step_done", { id: "brief" });
                if (!consulted.includes(BRIEF_STEP.source)) consulted.push(BRIEF_STEP.source);
              }
              // The shape's own reading of the data beats the model's tone.
              const tone = resolveTone(answer.tone, built?.shape);
              const { tone: _modelTone, ...rest } = answer;
              send("answer", {
                ...rest,
                ...(tone ? { tone } : {}),
                ...(askback ? { askback } : {}),
                rows: (built ? built.rows : attachRefs(citedRows, refIndex)).map(resolveScreen),
                ...(built ? { shape: built.shape } : {}),
                ...(verdictCitations.length ? { citations: verdictCitations } : {}),
                sources: consulted,
              });
              draftPending = false;
              answerMs = performance.now() - reqStart;
              answeredStructured = true;
              break;
            }
          }
          // A batch that was nothing but self-service cards, all drafted: the
          // card IS the reply (Submit / Discard), so skip the round trip the
          // model would spend acknowledging it. A refusal still loops back —
          // the model has to relay the question or the reason.
          if (!answerCall && results.length > 0 && results.every(r => r.proposalEvent && isSelfServiceProposal(r.tc.name))) {
            answeredProposal = true;
            break;
          }
          // Loop back: the model now sees the tool results and writes its answer.
        }

        // A draft the loop ran out before confirming is not an answer.
        if (draftPending) { send("verdict_drop", {}); draftPending = false; }
        // The last resort of the answer guard: never an empty bubble.
        if (!answeredStructured && !answeredProposal && !anyVisible) {
          answeredNone = true;
          send("text", { delta: NO_ANSWER_TEXT });
        }
        // The article behind a how-to, linked under the answer. Not under a
        // decline or the fallback sentence, which it didn't inform.
        if (guide && !answeredNone && shapeType !== "decline") send("guide", guide);
        send("done", {});
      } catch (e) {
        // Whatever went wrong, a draft on screen is not the answer.
        if (draftPending) { send("verdict_drop", {}); draftPending = false; }
        if (e instanceof StreamIdleTimeoutError) {
          // A stalled upstream stream — not an app bug. Tell the client the
          // response timed out rather than the generic error copy.
          logError(e, { route: "/api/ai/chat", method: "POST", userId: ctx.actorId, extra: { reason: "stream-idle-timeout" } });
          send("notice", { kind: "timeout" });
          send("text", { delta: "\n\n_(The response timed out. Please try again.)_" });
        } else {
          logError(e, { route: "/api/ai/chat", method: "POST", userId: ctx.actorId });
          send("notice", { kind: "error" });
          send("text", { delta: "\n\n_(Sorry — I hit an error. Try again in a moment.)_" });
        }
        send("done", {});
      } finally {
        if (usage) {
          await recordChatTokens(ctx, usage.day, { prompt: promptTokens, cached: cachedTokens, completion: completionTokens })
            .catch(err => console.error("[ai-usage] couldn't record tokens", err));
        }
        // One structured timing line per request. iters/perIterMs expose the
        // LLM round-trip cost (the dominant latency); toolMs the DB cost.
        logTiming({
          route: "/api/ai/chat",
          method: "POST",
          userId: ctx.actorId,
          message: "chat-timing",
          extra: {
            orgId: ctx.orgId,
            // On a fast-path hit there are no LLM iterations; the pattern name
            // tells us which deterministic answer served it.
            fastPath: fastPathPattern,
            // What kind of question it was, for seeing where the spend goes.
            kind: capped ? "capped"
              : fastPathPattern?.startsWith("nav") ? "navigate"
              : fastPathPattern ? "fastpath"
              : attachmentCount ? "files"
              : askedHelp ? "howto"
              : answeredNone ? "none"
              : ranTools ? "data"
              : "brief",
            // Model turns the asker has used today, this one included (null: not counted).
            turnsToday: usage?.used ?? null,
            // How the request resolved: structured compose_answer, fast-path, or prose.
            // "none": the answer guard's fallback sentence was all the user got.
            answered: answeredStructured ? "structured" : answeredProposal ? "proposal" : fastPathPattern ? "fastpath" : answeredNone ? "none" : "text",
            iters: totalIters,
            perIterMs,
            toolMs,
            // The picture drawn (null = rows only) and the DB time spent drawing it.
            shape: shapeType,
            shapeMs,
            ttftMs: ttftMs === null ? null : Math.round(ttftMs),
            // The verdict draft vs the finished answer: the gap is the headline's head start.
            draftMs: draftMs === null ? null : Math.round(draftMs),
            // Today's brief: its size, time to build (≈0 on a cache hit), and
            // whether the answer needed nothing beyond it (the one-round win).
            briefChars,
            briefMs: briefMs === null ? null : Math.round(briefMs),
            briefOnly: briefChars > 0 && answeredStructured && !ranTools,
            answerMs: answerMs === null ? null : Math.round(answerMs),
            promptTokens,
            cachedTokens,
            completionTokens,
            // Attachments in play and the file characters handed to the model.
            attachments: attachmentCount,
            fileChars: fileCtx ? CHAT_FILE_CHARS_BUDGET - fileCtx.remaining() : 0,
            totalMs: Math.round(performance.now() - reqStart),
          },
        });
        try { controller.close(); } catch { /* already closed by a disconnect */ }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-store, no-transform",
      Connection: "keep-alive",
      // Vercel/proxies: don't buffer
      "X-Accel-Buffering": "no",
    },
  });
}

export async function GET() {
  // Lightweight enabled probe so the client can hide the floating button when no
  // key, and the paperclip when attachments are off.
  const enabled = aiEnabled();
  const files = enabled && filesEnabled();
  const body: ChatAvailability = files
    ? { enabled, files, fileLimits: { maxBytes: FILE_MAX_BYTES, maxFiles: FILES_PER_THREAD, extensions: FILE_EXTENSIONS } }
    : { enabled };
  return Response.json(body);
}
