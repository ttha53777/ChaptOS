// Motion for the Tasks page (_design/Tasks Page Redesign Mock.html).
//
// The order is always: save, let React draw the page, then animate from where
// things were to where they are. Nothing here is ever waited on, so an animation
// that fails, is interrupted or isn't supported can't lose a tick. Only transform
// and opacity move. A finished task leaves the page at once; the copy that gets
// stamped and peels away lives in a fixed layer above it.

const SPRING = "cubic-bezier(.2,.9,.25,1.06)", GLIDE = "cubic-bezier(.22,.8,.2,1)";
const BITS = ["#FFD5C4", "#CFE2FF", "#C7EFDA", "#FFE5A0", "#E1D8FF", "#FFD6E6"];
/** Everything on the page that can slide carries data-fk, its name across redraws. */
const PARTS = "#tks-list [data-fk]";

let layerEl: HTMLElement | null = null;
/** How long the next redraw waits before closing the gap, so the stamp is seen first. */
let hold = 0;

function layer(): HTMLElement {
  if (!layerEl) {
    layerEl = document.createElement("div");
    layerEl.className = "tks-scope tks-fx";
    layerEl.setAttribute("aria-hidden", "true");
    window.addEventListener("resize", clearFx);
    document.addEventListener("visibilitychange", () => { if (document.hidden) clearFx(); });
  }
  if (!layerEl.isConnected) document.body.appendChild(layerEl);
  return layerEl;
}
export function clearFx() { if (layerEl) layerEl.textContent = ""; }

export function canAnimate(): boolean {
  return typeof window !== "undefined" && typeof Element.prototype.animate === "function" && !document.hidden
    && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function safe<T>(fn: () => T): T | null { try { return fn(); } catch { clearFx(); return null; } }
/** Play once; `gone` is removed however it ends. */
function run(el: Element, frames: Keyframe[], opts: KeyframeAnimationOptions, gone?: Element) {
  const a = el.animate(frames, opts);
  if (gone) a.onfinish = a.oncancel = () => gone.remove();
  return a;
}

// ── sliding what stayed ───────────────────────────────────────────────────────
export type Snap = Map<string, { r: DOMRect; text: string }>;

export function holdNext(ms: number) { hold = ms; }

export function snap(): Snap | null {
  if (!canAnimate()) return null;
  const m: Snap = new Map();
  document.querySelectorAll<HTMLElement>(PARTS).forEach(el => {
    const k = el.dataset.fk!;
    m.set(k, { r: el.getBoundingClientRect(), text: k === "digest" ? el.textContent ?? "" : "" });
  });
  return m;
}

/** Slide everything that moved, drop in what's new. `skip` is a task arriving by its own flight. */
export function settle(was: Snap | null, skip: number | null) {
  const wait = hold; hold = 0;
  if (!was || !canAnimate()) return;
  safe(() => {
    const els = [...document.querySelectorAll<HTMLElement>(PARTS)];
    // An earlier slide still running would be measured as if it were layout.
    els.forEach(el => el.getAnimations().forEach(a => a.finish()));
    const jobs: [Element, Keyframe[], KeyframeAnimationOptions][] = [];
    let box: { dx: number; dy: number; isNew: boolean } | null = null;
    for (const el of els) {
      const k = el.dataset.fk!, a = was.get(k), b = el.getBoundingClientRect();
      if (k === "digest") {
        if (a && a.text !== el.textContent) jobs.push([el, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" }]);
        continue;
      }
      if (skip != null && k === `t${skip}`) continue;
      // Notes sit at a tilt, so follow their centres; everything else by its corner.
      const paper = el.matches(".nt,.tks-ballot");
      let dx = !a ? 0 : paper ? (a.r.left + a.r.right - b.left - b.right) / 2 : a.r.left - b.left;
      let dy = !a ? 0 : paper ? (a.r.top + a.r.bottom - b.top - b.bottom) / 2 : a.r.top - b.top;
      if (k === "fins") box = { dx, dy, isNew: !a };
      const inBox = k.startsWith("f") && k !== "fins" && box;
      if (inBox) { if (inBox.isNew) continue; dx -= inBox.dx; dy -= inBox.dy; }   // its box is already sliding
      const seen = (b.bottom > 0 && b.top < window.innerHeight) || (a && a.r.bottom > 0 && a.r.top < window.innerHeight);
      if (!seen) continue;
      if (!a) jobs.push([el, [{ opacity: 0, transform: paper ? "translateY(-20px) rotate(-3deg) scale(1.03)" : "translateY(-8px)" }, { opacity: 1, transform: "none" }],
        { duration: 420, delay: wait ? wait + 120 : 0, easing: paper ? SPRING : GLIDE, fill: "backwards" }]);
      else if (Math.abs(dx) > .5 || Math.abs(dy) > .5) jobs.push([el, [{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }],
        { duration: 440, delay: wait, easing: GLIDE, fill: "backwards" }]);
    }
    jobs.forEach(j => run(...j));   // every read first, then every write
  });
}

// ── the goodbye ───────────────────────────────────────────────────────────────
/** Lift a copy of a task or ballot off the page, exactly where it lies. */
export function lift(el: HTMLElement): HTMLElement | null {
  if (!canAnimate()) return null;
  return safe(() => {
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) return null;
    const cs = getComputedStyle(el), w = el.offsetWidth, h = el.offsetHeight;
    const copy = el.cloneNode(true) as HTMLElement;
    copy.removeAttribute("id");
    copy.removeAttribute("data-fk");
    copy.classList.remove("swiping", "armed", "fresh", "tsh-landed");
    copy.inert = true;
    copy.style.cssText = `width:${w}px;height:${h}px;transform:none;rotate:${cs.rotate}`;
    // The page's column rules are container queries, so the copy gets a container the page's width.
    const box = document.createElement("div");
    box.className = "tks-lift";
    box.style.cssText = `left:${(r.left + r.right - w) / 2}px;top:${(r.top + r.bottom - h) / 2}px;width:${el.closest<HTMLElement>(".tks-scope")?.clientWidth ?? w}px`;
    box.appendChild(copy);
    const l = layer();
    while (l.childElementCount > 60) l.firstElementChild!.remove();
    l.appendChild(box);
    return copy;
  });
}

/** Tick, then stamp and peel a note or ballot, or slide a row away. */
export function goodbye(copy: HTMLElement | null, swiped = false) {
  if (!copy) return;
  safe(() => {
    const box = copy.parentElement!;
    copy.classList.add("ticked");
    const o = copy.querySelector(".picked .bx, .o, .tks-ck");
    if (o) {
      run(o, [{ transform: "scale(.7)" }, { transform: "scale(1.16)", offset: .5 }, { transform: "scale(1)" }], { duration: 300, easing: "ease-out" });
      const b = o.getBoundingClientRect();
      burst(b.left + b.width / 2, b.top + b.height / 2);
    }
    if (swiped) {
      run(copy, [{ transform: "none", opacity: 1 }, { transform: `translateX(-${window.innerWidth * .9}px) rotate(-3deg)`, opacity: 0 }],
        { duration: 340, easing: "cubic-bezier(.4,0,.8,.6)", fill: "forwards" }, box);
      return;
    }
    const stamp = copy.querySelector(".tks-stamp");
    if (!stamp) {
      run(copy, [{ transform: "none", opacity: 1 }, { transform: "none", opacity: 1, offset: .42, easing: "cubic-bezier(.5,0,.75,.4)" }, { transform: "translateX(44px)", opacity: 0 }],
        { duration: 560, fill: "forwards" }, box);
      return;
    }
    run(stamp, [{ opacity: 0, transform: "scale(1.9)" }, { opacity: 1, transform: "scale(.94)", offset: .62 }, { opacity: 1, transform: "scale(1)" }],
      { duration: 260, delay: 70, easing: "cubic-bezier(.5,0,.3,1)", fill: "both" });
    run(copy, [
      { transform: "none", opacity: 1 }, { transform: "none", opacity: 1, offset: .22, easing: "ease-out" },
      { transform: "scale(.985)", opacity: 1, offset: .27, easing: "ease-out" }, { transform: "none", opacity: 1, offset: .36 },
      { transform: "none", opacity: 1, offset: .58, easing: "cubic-bezier(.5,0,.75,.4)" },
      { transform: "translateY(-84px) rotate(8deg) scale(1.03)", opacity: 0 },
    ], { duration: 940, fill: "forwards" }, box);
  });
}

/** A small puff of paper: up and out, then over and down. */
export function burst(x: number, y: number) {
  if (!canAnimate()) return;
  safe(() => {
    const l = layer();
    for (let i = 0; i < 12; i++) {
      const e = document.createElement("i");
      const a = (i / 12) * Math.PI * 2 + Math.random() * .4, d = 34 + Math.random() * 46;
      const dx = Math.cos(a) * d, dy = Math.sin(a) * d - 26, spin = Math.random() * 420 - 210;
      e.className = "bit";
      e.style.cssText = `left:${x - 4}px;top:${y - 6}px;background:${BITS[i % 6]}`;
      l.appendChild(e);
      run(e, [
        { transform: "scale(.3)", opacity: 1, easing: "cubic-bezier(.1,.7,.3,1)" },
        { transform: `translate(${dx}px,${dy}px) rotate(${spin * .6}deg)`, opacity: 1, offset: .5, easing: "cubic-bezier(.5,0,.9,.6)" },
        { transform: `translate(${dx * 1.25}px,${dy + 62}px) rotate(${spin}deg)`, opacity: 0 },
      ], { duration: 720 + Math.random() * 180, fill: "forwards" }, e);
    }
  });
}

// ── swipe left to finish (phones) ─────────────────────────────────────────────
const LINE = 96;

/**
 * One set of listeners on the page. The card follows the finger once a frame, a
 * cancelled touch puts it back, and past the line (or a quick flick) finishes it.
 * Only cards with a .tks-swipe strip, which are the ones the viewer may tick, move.
 */
export function listenForSwipes(root: HTMLElement, onDone: (taskId: number) => void): () => void {
  let s: { li: HTMLElement; id: number; x: number; y: number; dx: number; v: number; lx: number; lt: number; on: boolean; raf: number } | null = null;
  let swallowUntil = 0;
  const down = (e: PointerEvent) => {
    if (s || !e.isPrimary || e.button > 0 || !window.matchMedia("(max-width: 600px)").matches) return;
    const li = (e.target as Element).closest<HTMLElement>(".tks-tk[data-task]");
    if (!li?.querySelector(".tks-swipe")) return;
    s = { li, id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, v: 0, lx: e.clientX, lt: e.timeStamp, on: false, raf: 0 };
  };
  const move = (e: PointerEvent) => {
    const c = s;
    if (!c || e.pointerId !== c.id) return;
    const dx = e.clientX - c.x, dy = e.clientY - c.y;
    if (!c.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { s = null; return; }
      if (dx > -8) return;
      c.on = true;
      c.li.classList.add("swiping");
      try { c.li.setPointerCapture(e.pointerId); } catch { /* the pointer already let go */ }
    }
    const dt = e.timeStamp - c.lt;
    if (dt > 0) c.v = .6 * c.v + .4 * (e.clientX - c.lx) / dt;
    c.lx = e.clientX; c.lt = e.timeStamp;
    c.dx = Math.min(0, dx);
    if (c.dx < -150) c.dx = -150 + (c.dx + 150) * .25;   // rubber band
    if (!c.raf) c.raf = requestAnimationFrame(() => {
      c.raf = 0;
      if (s !== c) return;
      c.li.style.transform = `translateX(${c.dx}px)`;
      c.li.classList.toggle("armed", c.dx < -LINE);
    });
  };
  const end = (e: PointerEvent) => {
    const c = s;
    if (!c || e.pointerId !== c.id) return;
    s = null;
    cancelAnimationFrame(c.raf);
    if (!c.on) return;
    swallowUntil = performance.now() + 60;
    if (e.type === "pointerup" && (c.dx < -LINE || (c.dx < -36 && c.v < -.55))) {
      c.li.style.transform = `translateX(${c.dx}px)`;
      onDone(Number(c.li.dataset.task));
    }
    // The page lifts its copy during onDone, so the row itself can always reset.
    c.li.classList.remove("swiping", "armed");
    c.li.style.transform = "";
  };
  const click = (e: MouseEvent) => {
    if (performance.now() < swallowUntil) { swallowUntil = 0; e.stopPropagation(); e.preventDefault(); }
  };
  root.addEventListener("pointerdown", down);
  root.addEventListener("pointermove", move);
  root.addEventListener("pointerup", end);
  root.addEventListener("pointercancel", end);
  root.addEventListener("click", click, true);
  return () => {
    root.removeEventListener("pointerdown", down);
    root.removeEventListener("pointermove", move);
    root.removeEventListener("pointerup", end);
    root.removeEventListener("pointercancel", end);
    root.removeEventListener("click", click, true);
  };
}
