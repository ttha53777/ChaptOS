/**
 * The intent line, the guessed chips shown before the model names a tool, and the
 * rules that settle a turn's steps. These used to be a hand-kept port of the web's;
 * they now come from the one shared module (lib/chat/intent.ts, on the mobile import
 * whitelist), so the phone and the web guess, reconcile and settle identically.
 */
export {
  dropProvisional,
  intentFor,
  keywordsFor,
  planFor,
  reconcileStep,
  settleHalted,
  settleLedger,
} from "@/lib/chat/intent";
