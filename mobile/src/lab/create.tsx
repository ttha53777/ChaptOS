/**
 * Motion Lab: Create. The real panel, + and slips in a small phone: tap, hold and slide,
 * drag it down, choose one (the drawing travels into a real sheet's heading and back), then
 * "Add it" for the flight home. The + is the last thing in the box, as on the tab bar.
 */
import { useMemo, useRef, useState, type ComponentRef } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { Button } from "~/paper/Button";
import { PaperArt, type ArtName } from "~/paper/PaperArt";
import { CreateMenu, useCreateControl, type CreateGroup, type CreateItem } from "~/shell/CreateMenu";
import { landed, land } from "~/shell/Landing";
import { Sheet, type ArtFrom } from "~/shell/sheets";
import { CREATE_CY, CreateButton } from "~/shell/TabBar";
import type { Tone } from "~/theme/palette";
import { useTheme } from "~/theme/PaperProvider";
import { Field } from "~/ui/Field";
import { Segmented } from "~/ui/Segmented";
import { T } from "~/ui/T";
import { Section } from "./sections";

const it = (key: ArtName, label: string, tone: Tone, sub?: string): CreateItem => ({ key, art: key, label, tone, sub });
const MINE = [it("reimburse", "Reimbursement", "sky", "Get paid back"), it("excuse", "Log excuse", "lilac", "Missing a meeting")];
const OFFICER: CreateGroup[] = [
  { label: "For you", items: MINE },
  { label: "Money", items: [it("expense", "Log expense", "rose"), it("revenue", "Log revenue", "mint")] },
  { label: "For the chapter", items: [it("event", "New event", "sky"), it("task", "Add task", "peach"), it("note", "Pinned note", "butter"), it("ig", "IG post", "rose")] },
];
const MEMBER: CreateGroup[] = [{ items: MINE }];
const HERO = { officer: it("checkin", "Open check-in", "lilac", "Chapter, today at 7:00 PM"), member: { ...it("excuse", "Couldn't make Chapter?", "butter", "Log an excuse for Nov 10"), key: "missed" } };
const BAR = 60, BOX = 560;

export function CreateLab() {
  const { c } = useTheme();
  const { width, height } = useWindowDimensions();
  const ctl = useCreateControl();
  const [who, setWho] = useState<"officer" | "member">("officer");
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<CreateItem | null>(null);
  const [last, setLast] = useState<CreateItem>(MINE[0]!);
  const [from, setFrom] = useState<ArtFrom | null>(null);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState("");
  const [w, setW] = useState(width - 36);
  const box = useRef<ComponentRef<typeof View>>(null);
  const home = useRef({ x: 0, up: 0 });
  const added = landed.use();

  const hero = HERO[who];
  const groups = useMemo(() => (who === "officer" ? OFFICER : MEMBER).map(g => ({ ...g, items: g.items.map(i => ({ ...i, draft: i.key === draft })) })), [who, draft]);
  const origin = useMemo(() => ({ x: w / 2, up: BAR - 6 - CREATE_CY }), [w]);

  const pick = (key: string, f: ArtFrom) => {
    const item = [...groups.flatMap(g => g.items), hero].find(i => i.key === key);
    if (!item) return;
    // the box isn't the screen: say where it is
    box.current?.measureInWindow((bx, by) => {
      const under = height - by - BOX;
      home.current = { x: bx + origin.x, up: under + origin.up };
      setFrom({ ...f, x: f.x + bx, up: f.up + under });
      setLast(item); setText(key === draft ? text : ""); setPicked(item);
    });
  };
  const back = () => { setDraft(text.trim() && picked ? picked.key : ""); setPicked(null); };
  const add = () => {
    setFrom(null); ctl.out.value = 0; setDraft(""); setPicked(null); setOpen(false);
    land({ art: last.art, tone: last.tone, title: text.trim() || last.label, meta: "Lands on its tab", to: "", at: home.current });
  };

  return (
    <Section title="Create" note="Tap the +: slips leave the button nearest first, 11ms apart, on the deal spring (340ms, damping .76). Hold it (190ms) or pull up and the same finger slides to one; letting go chooses it. Drag the panel down and it goes at the finger's speed. The chosen drawing rides the sheet's progress into the heading, so a drag back carries it home. Try interrupting: tap + twice fast, drag the form down half way. Reduced: everything fades in where it belongs and nothing flies.">
      <Segmented label="Seen by" value={who} onChange={v => { setOpen(false); setWho(v); }} options={[{ value: "officer", label: "Officer" }, { value: "member", label: "Member" }]} />
      <View ref={box} collapsable={false} onLayout={e => setW(e.nativeEvent.layout.width - 3)} style={[styles.box, { borderColor: c.line2, backgroundColor: c.paper2 }]}>
        <View style={{ padding: 18, gap: 6 }}>
          <T v="title">Evening</T>
          <T v="meta" color={c.ink3}>The page behind. Tapping it puts the choices away.</T>
        </View>
        <CreateMenu open={open} covered={!!picked} groups={groups} hero={hero} ctl={ctl} bottom={BAR} origin={origin} onClose={() => setOpen(false)} onPick={pick} />
        <View style={[styles.bar, { backgroundColor: c.paper, borderTopColor: c.line }]}>
          <CreateButton open={open} ctl={ctl} added={added} onOpen={() => setOpen(true)} onClose={() => setOpen(false)} />
        </View>
      </View>
      <Sheet open={!!picked} onClose={back} size="tall" title={last.label} kicker="Motion Lab" art={<PaperArt name={last.art} tone={last.tone} />} from={from}
        footer={<Button label="Add it" block style={{ flex: 1 }} onPress={add} />}>
        <Field label="Title" value={text} onChangeText={setText} placeholder="Back out with something typed" autoFocus />
      </Sheet>
    </Section>
  );
}

const styles = StyleSheet.create({
  box: { height: BOX, borderWidth: 1.5, borderRadius: 24, overflow: "hidden" },
  bar: { position: "absolute", left: 0, right: 0, bottom: 0, height: BAR, paddingTop: 4.5, borderTopWidth: 1.5, alignItems: "center" },
});
