/**
 * On your plate (web plate/PlateCard.tsx), the officer queue plus the viewer's own,
 * from lib/dashboard/plate.ts derivePlate, the same rows the web card draws:
 *
 *   header   flag tile, "On your plate", a peach "N left" chip (mint "all clear")
 *   scope    You / All tabs when someone else's rows are in the list
 *   lanes    Late · Today · Coming up, each with its count
 *   rows     tile, title, meta (late parts in peach), "for you" / "as Treasurer" tag,
 *            and the row's one action:
 *              task           Mark done (the Tasks tab's tick: toast + Undo)
 *              poll           Vote → options open under the row → Cast vote
 *              wrap-up        Wrap up → Programming
 *              fundraiser     Wrap up → Fundraisers
 *              reimbursement  Review → each request with Reject / Approve, Approve all
 *              dues           Open dues → Treasury
 *              my-dues        See dues → Yours → Dues
 *   empty    ALL CLEAR stamp, or the mug hello on an org with nothing recorded yet
 *   cap      five rows, then "Show N more" (the web rail's cap)
 *
 * Motion: Mark done turns into a mint "Done" with its tick (a small press-in, 180ms) and
 * the title is struck, then ~380ms later the row leaves by sliding left and fading while
 * the rest glide up (layout transition). The write goes out on the tap. A toast Undo or a
 * refusal puts the row straight back (it fades in and the others make room), without
 * waiting for the next read. An opened row's drawer fades in. A vote works the
 * same way: the X is penned into the box you pick, Cast vote sends it on the tap and the
 * row leaves with a "Voted" pill; a refusal brings the row back open, your pick still
 * marked, with the reason under it. Decided reimbursements fold away (./ReviewLines). Reduced: no glide or
 * press-in; the same states, held for the same beat. Haptics: success on a tick, a cast
 * vote and an approval, select on the You/All switch, error on refusal.
 */
import type { DashboardResponse } from "@/lib/api-types";
import type { PlateItem, PlateLane, PlatePerm } from "@/lib/dashboard/plate";
import { router, type Href } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { Easing, FadeIn, FadeOutLeft, ReduceMotion, withTiming } from "react-native-reanimated";
import { errorMessage } from "~/api/errors";
import { refreshHome } from "~/data/home";
import { reviewReimbursement } from "~/data/money";
import { patchPollInCache, postVote } from "~/data/tasks";
import { Icon, type IconName } from "~/icons/Icon";
import { PenX } from "~/moments/Vote";
import { haptics } from "~/motion/haptics";
import { Tile } from "~/paper/bits";
import { toast } from "~/shell/toast";
import { onTickReverted, tickTask } from "~/tasks/tick";
import type { Tone } from "~/theme/palette";
import { useMotion, useTheme } from "~/theme/PaperProvider";
import { T } from "~/ui/T";
import { CountChip, DashCard, useCardGlide } from "./Card";
import { pressedDim } from "~/motion/press";
import { ReviewLines } from "./ReviewLines";

const LANES: [PlateLane, string][] = [["late", "Late"], ["today", "Today"], ["soon", "Coming up"]];
const CAP = 5;
/** The pills draw ~30pt tall; the touch area reaches 44pt+. */
const HIT = { top: 8, bottom: 8, left: 6, right: 6 };
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fmt$ = (n: number) => `$${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const first = (name: string) => name.split(" ")[0] ?? name;

/** The web's when(): "today", "tomorrow", "Sat", "Nov 28", "yesterday". */
function when(iso: string, today: string): string {
  const a = new Date(`${today}T00:00:00`), b = new Date(`${iso}T00:00:00`);
  const d = Math.round((b.getTime() - a.getTime()) / 86_400_000);
  if (d === 0) return "today";
  if (d === 1) return "tomorrow";
  if (d === -1) return "yesterday";
  if (d > 1 && d < 7) return b.toLocaleDateString("en-US", { weekday: "short" });
  return `${MON[b.getMonth()]} ${b.getDate()}`;
}

/** A ticked row's button settling in: from .9 and faint to rest. */
function pressIn(duration: number) {
  return () => {
    "worklet";
    const cfg = { duration, easing: Easing.bezier(0.16, 0.9, 0.3, 1.02) };
    return {
      initialValues: { opacity: 0.4, transform: [{ scale: 0.9 }] },
      animations: { opacity: withTiming(1, cfg), transform: [{ scale: withTiming(1, cfg) }] },
    };
  };
}

/** The tick as it lands: mint, a check, no shadow (pressed into the paper). */
function DoneBtn({ label }: { label: string }) {
  const { c } = useTheme();
  const m = useMotion();
  const mint = c.pastel.mint;
  return (
    <Animated.View entering={m.reduced ? undefined : pressIn(m.t(180))}
      style={[styles.btn, { backgroundColor: mint.soft, borderColor: mint.border }]} accessibilityLabel={label}>
      <Icon name="check" size={13} color={mint.ink} />
      <T v="buttonSm" size={12.6} color={mint.ink}>{label}</T>
    </Animated.View>
  );
}

function Btn({ label, icon, onPress, ghost, solid, disabled, after }: { label: string; icon?: IconName; onPress: () => void; ghost?: boolean; solid?: boolean; disabled?: boolean; after?: IconName }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} hitSlop={HIT}
      style={({ pressed }) => [styles.btn, {
        backgroundColor: solid ? c.ink : ghost ? "transparent" : c.card,
        borderColor: ghost ? c.line2 : c.ink,
        boxShadow: ghost || pressed ? undefined : `2px 2px 0 ${c.pastel.butter.fill}`,
        opacity: disabled ? 0.55 : 1,
      }, pressed && { transform: [{ translateX: 1 }, { translateY: 1 }] }]}>
      {icon ? <Icon name={icon} size={13} color={solid ? c.paper : c.ink} /> : null}
      <T v="buttonSm" size={12.6} color={solid ? c.paper : c.ink}>{label}</T>
      {after ? <Icon name={after} size={12} color={solid ? c.paper : c.ink} /> : null}
    </Pressable>
  );
}

export function PlateCard({ items, today, data, hasData, roleNames, duesWord, memberWord, i }: {
  items: PlateItem[]; today: string; data: DashboardResponse;
  /** The web's hasAnyData: anything measured at all (ALL CLEAR vs the mug hello). */
  hasData: boolean;
  roleNames: Partial<Record<PlatePerm, string>>;
  duesWord: string; memberWord: (plural: boolean) => string;
  i: number;
}) {
  const { c } = useTheme();
  const m = useMotion();
  const [scope, setScope] = useState<"mine" | "all">("mine");
  const [open, setOpen] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [pick, setPick] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [rowErr, setRowErr] = useState<{ key: string; msg: string } | null>(null);
  // Rows showing their tick for a beat before they leave.
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const leaving = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => () => leaving.current.forEach(clearTimeout), []);

  // Votes the server hasn't answered yet: a re-read that lands first can't bring them back.
  const casting = useRef(new Set<string>());
  // Requests decided here; they stay gone even if an older read arrives late.
  const [decided, setDecided] = useState<Set<number>>(new Set());

  /** Show the row as finished for a beat, then let it go. */
  const finish = (key: string) => {
    setTicked(s => new Set(s).add(key));
    leaving.current.set(key, setTimeout(() => {
      leaving.current.delete(key);
      setTicked(s => { const n = new Set(s); n.delete(key); return n; });
      leave(key);
    }, m.t(380)));
  };
  const putBack = (key: string) => {
    const t = leaving.current.get(key);
    if (t) { clearTimeout(t); leaving.current.delete(key); }
    setTicked(s => { if (!s.has(key)) return s; const n = new Set(s); n.delete(key); return n; });
    setGone(g => { if (!g.has(key)) return g; const n = new Set(g); n.delete(key); return n; });
  };

  // A refused tick, or the toast's Undo, puts the row back at once.
  useEffect(() => onTickReverted(id => putBack(`task-${id}`)), []); // only refs and setters inside
  // A fresh read is the truth again.
  useEffect(() => { setGone(g => new Set([...g].filter(k => casting.current.has(k)))); }, [data]);

  const live = items.filter(x => !gone.has(x.key) && !(x.kind === "reimbursement" && x.requests.every(r => decided.has(r.id))));
  const hasOthers = live.some(x => !x.mine);
  const mineCount = live.filter(x => x.mine).length;
  const scoped = scope === "mine" && hasOthers ? live.filter(x => x.mine) : live;
  const capped = !more && scoped.length > CAP + 1;
  const visible = capped ? scoped.slice(0, CAP) : scoped;

  const leave = (key: string) => { setOpen(o => (o === key ? null : o)); setRowErr(e => (e?.key === key ? null : e)); setGone(g => new Set(g).add(key)); };
  const layout = useCardGlide();
  const exit = FadeOutLeft.duration(m.t(m.reduced ? 160 : 260)).reduceMotion(ReduceMotion.Never);
  const enter = FadeIn.duration(m.t(220)).reduceMotion(ReduceMotion.Never);


  function row(it: PlateItem) {
    const isOpen = open === it.key;
    let icon: IconName, tone: Tone, title: string, meta: { text: string; late?: boolean }[], action: React.ReactNode = null, drawer: React.ReactNode = null;
    const toggle = (label: string) => <Btn label={isOpen ? "Close" : label} icon={isOpen ? "x" : undefined} ghost={isOpen} onPress={() => { setRowErr(null); setOpen(isOpen ? null : it.key); }} />;
    switch (it.kind) {
      case "task": {
        icon = "box"; tone = it.lane === "late" ? "peach" : "mint"; title = it.title;
        meta = it.dueDate == null ? [{ text: "No due date" }]
          : it.lane === "late" ? [{ text: `Due ${when(it.dueDate, today)} · ` }, { text: `${plural(it.daysLate, "day")} late`, late: true }]
          : [{ text: `Due ${when(it.dueDate, today)}` }];
        const task = data.tasks.find(t => t.id === it.id);
        action = !task ? null : ticked.has(it.key) ? <DoneBtn label="Done" /> : (
          <Btn label="Mark done" icon="check" onPress={() => {
            finish(it.key);
            tickTask(task, true);
          }} />
        );
        break;
      }
      case "poll": {
        icon = "chat"; tone = "lilac"; title = `Vote: ${it.question}`;
        meta = it.closeDate ? (it.lane === "today" ? [{ text: "Closes today", late: true }] : [{ text: `Closes ${when(it.closeDate, today)}` }]) : [{ text: "Open until it's closed" }];
        action = ticked.has(it.key) ? <DoneBtn label="Voted" /> : toggle("Vote");
        const chosen = pick[it.id];
        const cast = async () => {
          if (chosen == null || casting.current.has(it.key)) return;
          casting.current.add(it.key);
          setRowErr(null);
          haptics.tap();
          setOpen(null);
          finish(it.key);
          try {
            patchPollInCache(it.id, await postVote(it.id, chosen));
            haptics.success();
            toast.show("Vote cast", { detail: it.question });
            await refreshHome();
          } catch (e) {
            haptics.error();
            putBack(it.key);
            setOpen(it.key);
            const msg = errorMessage(e, "That vote didn't go through. Try again.");
            setRowErr({ key: it.key, msg });
            toast.error("Couldn't cast your vote", { detail: msg });
          } finally { casting.current.delete(it.key); }
        };
        drawer = (
          <View style={styles.dr}>
            <T v="meta" color={c.ink2}>Pick one. Your vote counts once you cast it.</T>
            <View style={styles.opts} accessibilityRole="radiogroup">
              {it.options.map(o => {
                const on = chosen === o.id;
                return (
                  <Pressable key={o.id} onPress={() => { if (on) return; haptics.tap(); setPick(p => ({ ...p, [it.id]: o.id })); }} accessibilityRole="radio" accessibilityState={{ checked: on }}
                    style={[styles.opt, { borderColor: on ? c.ink : c.line, backgroundColor: on ? c.pastel.lilac.soft : c.card }]}>
                    <View style={[styles.box, { borderColor: c.ink, backgroundColor: c.card }]}><PenX drawn={on} instant size={20} /></View>
                    <T v="callout" size={13.6} style={{ flex: 1 }}>{o.label}</T>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.acts}>
              <Btn label="Not now" ghost onPress={() => setOpen(null)} />
              <Btn label="Cast vote" icon="check" solid disabled={chosen == null} onPress={() => void cast()} />
            </View>
          </View>
        );
        break;
      }
      case "wrap-up": {
        icon = "clip"; tone = "rose"; title = `Wrap up ${it.title}`;
        meta = [{ text: `${it.dueDate ? `Happened ${when(it.dueDate, today)}` : "Happened"} · ` }, { text: "not wrapped up yet", late: true }];
        action = <Btn label="Wrap up" after="arrow-r" onPress={() => router.push("/more/programming" as Href)} />;
        break;
      }
      case "fundraiser": {
        icon = "jar"; tone = "butter"; title = `Count up ${it.name}`;
        meta = it.daysAgo === 0 ? [{ text: "Today · type in what came in once it's over" }] : [{ text: `Happened ${when(it.date, today)} · ` }, { text: "not counted yet", late: true }];
        action = <Btn label="Wrap up" after="arrow-r" onPress={() => router.push(`/more/fundraiser/${it.id}?wrap=1` as Href)} />;
        break;
      }
      case "reimbursement": {
        const open_ = it.requests.filter(r => !decided.has(r.id));
        const total = open_.length === it.requests.length ? it.total : open_.reduce((a, r) => a + r.amount, 0);
        icon = "receipt"; tone = "sky"; title = `${plural(open_.length, "reimbursement")} to review · ${fmt$(total)}`;
        meta = [{ text: open_.slice(0, 3).map(r => `${first(r.name)} ${fmt$(r.amount)}`).join(" · ") + (open_.length > 3 ? " · …" : "") }];
        action = toggle("Review");
        const act = async (ids: number[], status: "approved" | "rejected") => {
          setBusy(it.key); setRowErr(null);
          let ok = 0;
          for (const id of ids) {
            try {
              await reviewReimbursement(id, status);
              ok++;
              setDecided(s => new Set(s).add(id)); // the last one takes the whole row with it
            } catch (e) { setRowErr({ key: it.key, msg: errorMessage(e, "Some of those didn't save. Try again.") }); }
          }
          setBusy(null);
          if (ok < ids.length) haptics.error();
          else {
            if (status === "approved") haptics.success(); else haptics.tap();
            const who = ids.length === 1 ? first(it.requests.find(r => r.id === ids[0])?.name ?? "") : `All ${ids.length}`;
            toast.show(`${who} ${status}`);
          }
          if (ok) void refreshHome();
        };
        drawer = (
          <View style={styles.dr}>
            <T v="meta" color={c.ink2}>Approving records it as an expense in Treasury.</T>
            <ReviewLines busy={busy === it.key} onDecide={(id, status) => void act([id], status)}
              lines={open_.map(r => ({ id: r.id, name: r.name, title: `${r.name} · ${fmt$(r.amount)}`, sub: `${r.description} · ${when(r.date, today)}` }))} />
            <View style={styles.acts}>
              <Btn label="Close" ghost onPress={() => setOpen(null)} />
              {open_.length > 1 ? <Btn label={busy === it.key ? "Approving…" : `Approve all ${open_.length}`} icon="check" disabled={busy === it.key} onPress={() => void act(open_.map(r => r.id), "approved")} /> : null}
            </View>
          </View>
        );
        break;
      }
      case "dues": {
        icon = "wallet"; tone = "butter"; title = `${fmt$(it.total)} in ${duesWord.toLowerCase()} outstanding`;
        meta = [
          { text: `${it.count} ${memberWord(it.count !== 1).toLowerCase()}` },
          ...(it.overdue > 0 ? [{ text: " · " }, { text: `${it.overdue} overdue`, late: true }] : []),
          { text: ` · ${it.top.map(b => `${first(b.name)} ${fmt$(b.amount)}`).join(", ")}${it.count > 3 ? "…" : ""}` },
        ];
        action = <Btn label={`Open ${duesWord.toLowerCase()}`} after="arrow-r" onPress={() => router.push("/more/treasury" as Href)} />;
        break;
      }
      case "my-dues": {
        icon = "wallet"; tone = "butter"; title = `You owe ${fmt$(it.amount)} in ${duesWord.toLowerCase()}`;
        meta = it.lateDays > 0 ? [{ text: `${plural(it.lateDays, "day")} overdue`, late: true }] : [{ text: "Unpaid balance" }];
        action = <Btn label={`See ${duesWord.toLowerCase()}`} after="arrow-r" onPress={() => router.push("/more/dues" as Href)} />;
        break;
      }
      default: return null;
    }

    const tag = it.mine
      ? (hasOthers && scope === "all" ? "for you" : null)
      : it.kind === "task" ? (it.assignees === "Unassigned" ? "unassigned" : `${it.assignees}'s`)
      : `as ${it.as ? roleNames[it.as] ?? "officer" : "officer"}`;

    return (
      <Animated.View key={it.key} layout={layout} entering={enter} exiting={exit}
        style={[styles.it, { borderColor: isOpen ? c.ink : c.line, backgroundColor: c.card }]}>
        <View style={styles.r}>
          <Tile icon={icon} tone={tone} size={32} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <T v="bodyStrong" size={14.1} numberOfLines={2} style={ticked.has(it.key) ? { textDecorationLine: "line-through", color: c.ink3 } : undefined}>{title}</T>
            <T v="meta" size={12} color={c.ink3} numberOfLines={2}>
              {meta.map((p, k) => <T key={k} v="meta" size={12} color={p.late ? c.pastel.peach.ink : c.ink3}>{p.text}</T>)}
            </T>
            {tag ? <T v="kicker" size={9.5} color={it.mine ? c.pastel.mint.ink : c.ink3}>{tag}</T> : null}
          </View>
        </View>
        {action ? <View style={styles.actRow}>{action}</View> : null}
        {isOpen ? <Animated.View entering={enter}>{drawer}</Animated.View> : null}
        {isOpen && rowErr?.key === it.key ? <T v="meta" color={c.pastel.rose.ink} accessibilityRole="alert">{rowErr.msg}</T> : null}
      </Animated.View>
    );
  }

  const left = scoped.length;
  return (
    <DashCard icon="flag" tone="peach" title="On your plate" i={i}
      right={left > 0 ? <CountChip label={`${left} left`} /> : hasData ? <CountChip label="all clear" tone="mint" /> : null}>
      {!live.length ? (
        hasData ? (
          <View style={styles.clear}>
            <View style={[styles.stamp, { borderColor: c.pastel.mint.ink }]}><T v="kicker" size={11} color={c.pastel.mint.ink}>All clear</T></View>
            <T v="meta" color={c.ink2}>Nothing's waiting on you right now.</T>
          </View>
        ) : (
          <View style={styles.hello}>
            <Tile icon="mug" tone="peach" size={36} />
            <View style={{ flex: 1 }}>
              <T v="bodyStrong">Nothing here yet.</T>
              <T v="meta" color={c.ink2}>Tasks, votes and anything else waiting on you will show up here.</T>
            </View>
          </View>
        )
      ) : (
        <>
          {hasOthers ? (
            <View style={[styles.scope, { backgroundColor: c.paper2, borderColor: c.line }]} accessibilityRole="tablist">
              {(["mine", "all"] as const).map(s => {
                const on = scope === s;
                return (
                  <Pressable key={s} onPress={() => { if (!on) { haptics.select(); setScope(s); } }} accessibilityRole="tab" accessibilityState={{ selected: on }} hitSlop={{ top: 9, bottom: 9 }}
                    style={[styles.scopeB, on && { backgroundColor: c.card, borderColor: c.line2 }]}>
                    <T v="buttonSm" size={12.6} color={on ? c.ink : c.ink3}>{s === "mine" ? "You" : "All"}</T>
                    <T v="mono" size={11} color={c.ink3}>{String(s === "mine" ? mineCount : live.length)}</T>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          {!scoped.length ? (
            <View style={styles.clear}>
              <View style={[styles.stamp, { borderColor: c.pastel.mint.ink }]}><T v="kicker" size={11} color={c.pastel.mint.ink}>All clear</T></View>
              <T v="meta" color={c.ink2}>{`Nothing's waiting on you. ${live.length} more across the chapter ${live.length === 1 ? "is" : "are"} under All.`}</T>
              <Btn label={`Show all ${live.length}`} after="arrow-r" onPress={() => setScope("all")} />
            </View>
          ) : (
            <Animated.View layout={layout} style={{ gap: 14 }}>
              {LANES.map(([lane, label]) => {
                const rows = visible.filter(x => x.lane === lane);
                if (!rows.length) return null;
                const n = scoped.filter(x => x.lane === lane).length;
                const ink = lane === "late" ? c.pastel.peach.ink : lane === "today" ? c.pastel.butter.ink : c.pastel.sky.ink;
                return (
                  <Animated.View key={lane} layout={layout} style={{ gap: 8 }}>
                    <View style={styles.laneH}>
                      <View style={[styles.laneRule, { backgroundColor: ink }]} />
                      <T v="kicker" size={10.2} color={ink}>{label}</T>
                      <T v="kicker" size={10.2} color={c.ink3}>{String(n)}</T>
                    </View>
                    {rows.map(row)}
                  </Animated.View>
                );
              })}
            </Animated.View>
          )}
          {scoped.length > CAP + 1 ? (
            <Pressable onPress={() => setMore(v => !v)} style={({ pressed }) => [styles.more, pressed && pressedDim]} accessibilityRole="button">
              <T v="buttonSm" size={12.6} color={c.ink2}>{more ? "Show less" : `Show ${scoped.length - CAP} more`}</T>
            </Pressable>
          ) : null}
        </>
      )}
    </DashCard>
  );
}

const styles = StyleSheet.create({
  it: { borderWidth: 1.5, borderRadius: 16, padding: 12, gap: 10 },
  r: { flexDirection: "row", alignItems: "flex-start", gap: 11 },
  actRow: { flexDirection: "row", paddingLeft: 43 },
  btn: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1.5, alignSelf: "flex-start" },
  dr: { gap: 10, paddingTop: 2 },
  opts: { gap: 6 },
  box: { width: 22, height: 22, borderRadius: 5, borderWidth: 1.6 },
  opt: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 46, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1.5 },
  acts: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
  scope: { flexDirection: "row", alignSelf: "flex-start", padding: 3, gap: 2, borderRadius: 999, borderWidth: 1.5 },
  scopeB: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 5, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1.5, borderColor: "transparent" },
  laneH: { flexDirection: "row", alignItems: "center", gap: 8 },
  laneRule: { width: 14, height: 2, borderRadius: 1 },
  clear: { alignItems: "flex-start", gap: 8 },
  stamp: { paddingVertical: 3, paddingHorizontal: 9, borderWidth: 2, borderRadius: 6, transform: [{ rotate: "-3deg" }] },
  hello: { flexDirection: "row", alignItems: "center", gap: 12 },
  more: { alignSelf: "center", paddingVertical: 6 },
});
