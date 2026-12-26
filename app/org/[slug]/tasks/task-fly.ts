// The "filing" animation: when a new task saves, its preview lifts off the sheet,
// arcs across the page and lands where it now lives, as a note or a row.
//
// Two halves, because the sheet and the list never share a render: the Tasks
// page calls armTaskFlight(id) the moment the POST succeeds (the sheet is still
// on screen, so the preview's rect is real), and the list calls
// takeTaskFlight(id) once the new task has mounted. The others slide aside for
// it in task-motion.ts; the flyer itself is transform-only, with X and Y on
// separate layers so their easings bend the path into one arc.

import { canAnimate, lift } from "./task-motion";

type Armed = { id: number; from: DOMRect; at: number };
let armed: Armed | null = null;

/** Remember where the sheet's preview row sits, for the task about to land. */
export function armTaskFlight(id: number): void {
  const el = document.querySelector<HTMLElement>("[data-task-preview]");
  armed = el ? { id, from: el.getBoundingClientRect(), at: performance.now() } : null;
}
/** The task about to fly in, if any, so the list doesn't also drop it in. */
export const flyingTask = (): number | null => armed?.id ?? null;

/** Fly the armed preview into `li` (the new task). False when nothing was armed for it. */
export function takeTaskFlight(id: number, li: HTMLElement | null): boolean {
  const a = armed;
  armed = null;
  // A flight armed long ago (the save raced a navigation) is stale.
  if (!a || a.id !== id || !li || performance.now() - a.at > 4000) return false;
  const r = li.getBoundingClientRect();
  if (r.top < 80 || r.bottom > window.innerHeight - 90) li.scrollIntoView({ block: "center" });
  try { fly(li, a.from); } catch { li.style.visibility = ""; land(li); }
  return true;
}

const TOTAL = 860;

function fly(li: HTMLElement, r0: DOMRect) {
  const copy = canAnimate() ? lift(li) : null;
  if (!copy) { land(li); return; }
  const box = copy.parentElement!;
  const r1 = li.getBoundingClientRect();
  const dx = (r0.left + r0.right - r1.left - r1.right) / 2, dy = (r0.top + r0.bottom - r1.top - r1.bottom) / 2;
  const s0 = Math.min(1, r0.width / r1.width);
  li.style.visibility = "hidden";

  let landed = false;
  const done = () => {
    if (landed) return;
    landed = true;
    box.remove();
    li.style.visibility = "";
    if (li.isConnected) { puffs(r1); land(li); }
  };
  box.animate([{ transform: `translateX(${dx}px)` }, { transform: `translateX(${dx}px)`, offset: .18, easing: "cubic-bezier(.5,0,.3,1)" }, { transform: "none" }],
    { duration: TOTAL, fill: "both" });
  copy.animate([
    { transform: `translateY(${dy}px) scale(${s0})`, opacity: 0, easing: "cubic-bezier(.3,.7,.4,1)" },
    { transform: `translateY(${dy - 12}px) rotate(-3deg) scale(${s0 * 1.04})`, opacity: 1, offset: .18, easing: dy > 0 ? "cubic-bezier(.25,.1,.25,1)" : "cubic-bezier(.55,-0.3,.6,1)" },
    { transform: "none", opacity: 1 },
  ], { duration: TOTAL, fill: "both" }).finished.then(done, done);
  window.setTimeout(done, TOTAL + 300);   // whatever happens to the copy, the task itself shows
}

/** The landed task: a marker swipe under the title and a NEW tape. */
function land(li: HTMLElement) {
  li.classList.add("tsh-landed");
  const tape = document.createElement("span");
  tape.className = "tsh-tape";
  tape.textContent = "NEW";
  tape.setAttribute("aria-hidden", "true");
  li.appendChild(tape);
  window.setTimeout(() => { tape.remove(); li.classList.remove("tsh-landed"); }, 3100);
}

function puffs(r: DOMRect) {
  const cols = ["#FFE5A0", "#CFE2FF", "#FFD5C4", "#C7EFDA", "#E1D8FF", "#FFD6E6"];
  for (let i = 0; i < 10; i++) {
    const p = document.createElement("i");
    p.className = "tsh-puff";
    p.style.background = cols[i % cols.length];
    const left = i < 5;
    p.style.left = `${left ? r.left + 6 : r.right - 6}px`;
    p.style.top = `${r.top + r.height * (0.25 + Math.random() * 0.5)}px`;
    document.body.appendChild(p);
    const dx = (left ? -1 : 1) * (26 + Math.random() * 40), dy = (Math.random() - 0.6) * 56;
    p.animate([
      { transform: "translate(0,0) scale(.4)", opacity: 0 },
      { transform: `translate(${dx * 0.35}px,${dy * 0.35}px) scale(1)`, opacity: 1, offset: 0.2 },
      { transform: `translate(${dx}px,${dy}px) scale(.3) rotate(${dx * 4}deg)`, opacity: 0 },
    ], { duration: 620 + Math.random() * 220, delay: Math.random() * 60, easing: "cubic-bezier(.22,.72,.24,1)", fill: "backwards" })
      .finished.then(() => p.remove(), () => p.remove());
  }
}
