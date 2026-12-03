/**
 * Motion Lab: U8 Ask Chapt. The working line carrying a whole turn (guessed chips, a
 * parallel read, a guess dropped, the answer writing into its placeholder) and an answer
 * block entering once. Nothing here calls the API; the stream is timers and the answer
 * a hand-made tally.
 */
import type { AnswerData } from "@/lib/api-types";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { AssistantTurn } from "~/chat/Answer";
import { planFor, intentFor, reconcileStep, dropProvisional, settleLedger, settleHalted } from "~/chat/intent";
import { freshIds } from "~/chat/thread";
import type { ChatMsg, LedgerStep } from "~/chat/types";
import { MarkedQuestion } from "~/chat/WorkingLine";
import { Button } from "~/paper/Button";
import { Section } from "./sections";

const PLAN: { id: string; verb: string; source: string; finding: string }[] = [
  { id: "0:0", verb: "Scanning the calendar", source: "Events", finding: "3 events" },
  { id: "0:1", verb: "Pulling attendance", source: "Attendance", finding: "28 of 34 attended" },
];
const Q = "Who missed the last meeting?";

export function LedgerLab() {
  const [msg, setMsg] = useState<ChatMsg | null>(null);
  const [live, setLive] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => clear, []);
  const at = (ms: number, f: (m: ChatMsg) => ChatMsg) => timers.current.push(setTimeout(() => setMsg(m => (m ? f(m) : m)), ms));
  const steps = (m: ChatMsg, f: (s: LedgerStep[]) => LedgerStep[]) => ({ ...m, steps: f(m.steps ?? []) });
  const run = (halt?: boolean) => {
    clear();
    const id = `lab-wl-${Date.now()}`;
    freshIds.add(id);
    setLive(true);
    setMsg({ id, role: "assistant", content: "", steps: planFor(Q), intent: intentFor(Q), startedAt: Date.now() });
    PLAN.forEach((p, i) => at(2400 + i * 120, m => steps(m, s => reconcileStep(s, { id: p.id, verb: p.verb, source: p.source, status: "pending" }))));
    at(2700, m => steps(m, s => dropProvisional(s).map(x => ({ ...x, status: "active" as const }))));
    at(3600, m => steps(m, s => s.map(x => (x.id === PLAN[0]!.id ? { ...x, status: "done" as const, finding: PLAN[0]!.finding } : x))));
    if (halt) {
      timers.current.push(setTimeout(() => {
        setMsg(m => (m ? { ...m, stopped: true, steps: settleHalted(m.steps), elapsedMs: Date.now() - (m.startedAt ?? Date.now()) } : m));
        setLive(false);
      }, 4200));
      return;
    }
    at(4700, m => steps(m, s => s.map(x => (x.id === PLAN[1]!.id ? { ...x, status: "done" as const, finding: PLAN[1]!.finding } : x))));
    at(5000, m => ({ ...m, composing: true }));
    timers.current.push(setTimeout(() => {
      setMsg(m => (m ? { ...m, answer: MISSED, steps: settleLedger(m.steps), composing: false, elapsedMs: Date.now() - (m.startedAt ?? Date.now()) } : m));
      setLive(false);
    }, 6600));
  };
  return (
    <Section title="Working line" note="Status rolls in place (260ms rise) with a 0.1s timer; chips: dashed guess → sweep while reading (1.25s) → mint with the finding. A dropped guess fades out (200ms) and neighbours glide over (220ms). The placeholder breathes once writing and the verdict lands in its space. Reduced: no spin, sweep or breathing; 180ms fades.">
      <View style={{ alignSelf: "flex-end", maxWidth: "85%" }}><MarkedQuestion text={Q} live={live} /></View>
      {msg ? <AssistantTurn msg={msg} streaming={live} /> : null}
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button label="Run a turn" size="sm" variant="ghost" onPress={() => run()} />
        <Button label="Run and stop" size="sm" variant="ghost" onPress={() => run(true)} />
      </View>
    </Section>
  );
}

const MISSED: AnswerData = {
  verdict: "*6 members* missed Monday's chapter meeting, 28 of 34 made it.",
  rows: [
    { kind: "person", title: "Ben Walsh", subtitle: "Absent · Mon 23 Nov" },
    { kind: "person", title: "Hugo Park", subtitle: "Absent · Mon 23 Nov" },
  ],
  follows: [],
  sources: ["Events", "Attendance"],
};

const ANSWER: AnswerData = {
  verdict: "Six members *still owe dues*, $740 in all.",
  tone: "watch",
  rows: [
    { kind: "person", title: "Rob Chen", subtitle: "Treasurer", value: "$120" },
    { kind: "person", title: "Sam Ortiz", subtitle: "Member", value: "$95" },
  ],
  shape: {
    type: "tally", metric: "owes_dues", hit: 6, of: 42, hitWord: "owe", hitLegend: "Owes", restLegend: "Paid up", topLabel: "$100+",
    marks: Array.from({ length: 42 }, (_, i) => ({ id: 900000 + i, name: `Member ${i + 1}`, state: i < 2 ? "top" : i < 6 ? "hit" : "rest", value: i < 6 ? "$95" : null })),
  },
  follows: [{ label: "Who paid this week?", ask: "Who paid dues this week?" }],
  sources: ["Dues", "Roster"],
};

export function AnswerLab() {
  const [n, setN] = useState(0);
  const id = `lab-${n}`;
  if (n) freshIds.add(id);
  const msg: ChatMsg = { id, role: "assistant", content: "", answer: ANSWER, steps: [{ id: "d", verb: "Reading the roster", source: "Roster", status: "done", finding: "6 owe · $740" }], elapsedMs: 5400 };
  return (
    <Section title="Answer entrance" note="Verdict, body, footing rise 8pt + fade (280ms) on a 70ms stagger, once: only turns born this session animate, so reopening the sheet never replays them. Reduced: 180ms fade, no travel.">
      <View key={id}><AssistantTurn msg={msg} streaming={false} /></View>
      <Button label="Play the entrance" size="sm" variant="ghost" style={{ alignSelf: "flex-start" }} onPress={() => setN(x => x + 1)} />
    </Section>
  );
}
