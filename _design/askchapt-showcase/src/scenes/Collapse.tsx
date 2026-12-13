import React from "react";
import { AbsoluteFill, Img, getStaticFiles, staticFile } from "remotion";
import { BANNERS, BANNER_OVERFLOW, COLLAPSE_PLACEHOLDER, GROUP_CHAT } from "../config/content";
import { C, COMPOSER, FONT } from "../config/theme";
import { COLLAPSE, TITLE } from "../config/timing";
import { clamp, eIn, eInOut, eOut, eSpring, lerp, prog, rng, springAt } from "../lib/anim";
import { Composer } from "../components/chrome";
import { Grain, Vignette, WarmBackground } from "../components/stage";

// 1. THE COLLAPSE: a 2am phone drowning in group-chat banners. Every banner
// flies inward and merges into one empty Ask Chapt input bar while the room
// turns from phone-glow dark to warm light.

const BW = 960; // banner width
const BH = 150; // banner height
const GAP = 16;
const TOP = 110;
/** The bar's resting place after the merge: centred on the content column. */
export const HERO = { cx: 500, cy: 960, w: 820 };

const hasHandoff = () => {
  try {
    return getStaticFiles().some((f) => f.name === "handoff-in.png");
  } catch {
    return false;
  }
};

/** A generic messages-app icon: a green tile with a white speech bubble (no trademarked artwork). */
const ChatIcon: React.FC<{ size: number; badge?: string }> = ({ size, badge }) => (
  <div style={{ position: "relative", width: size, height: size, flex: "none" }}>
    <div style={{ width: size, height: size, borderRadius: size * 0.24, background: `linear-gradient(180deg, #5FE07A, ${C.imessage})`, display: "grid", placeItems: "center" }}>
      <svg width={size * 0.66} height={size * 0.66} viewBox="0 0 24 24"><path d="M12 4C6.9 4 3 7.3 3 11.3c0 2.3 1.3 4.3 3.3 5.6-.2 1.2-.8 2.3-1.7 3.1 1.9 0 3.6-.7 4.8-1.8.8.2 1.7.3 2.6.3 5.1 0 9-3.3 9-7.2S17.1 4 12 4z" fill="#fff" /></svg>
    </div>
    {badge && (
      <div style={{ position: "absolute", right: -14, top: -12, minWidth: 44, height: 44, padding: "0 10px", borderRadius: 22, background: "#FF3B30", color: "#fff", fontFamily: FONT.ios, fontWeight: 700, fontSize: 25, display: "grid", placeItems: "center", border: "3px solid rgba(255,255,255,.9)" }}>{badge}</div>
    )}
  </div>
);

const Banner: React.FC<{ sender: string; text: string; badge?: string; style?: React.CSSProperties; inner?: number }> = ({ sender, text, badge, style, inner = 1 }) => (
  <div style={{
    position: "absolute", width: BW, height: BH, boxSizing: "border-box", borderRadius: 44, padding: "0 34px", display: "flex", alignItems: "center", gap: 26,
    background: C.bannerGlass, backdropFilter: "blur(28px) saturate(1.6)", WebkitBackdropFilter: "blur(28px) saturate(1.6)",
    boxShadow: "0 18px 50px rgba(0,0,0,.35)", ...style,
  }}>
    <div style={{ opacity: inner, display: "flex", alignItems: "center", gap: 26, width: "100%" }}>
      <ChatIcon size={78} badge={badge} />
      <div style={{ flex: 1, minWidth: 0, fontFamily: FONT.ios, color: C.bannerText }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
          <span style={{ fontWeight: 650, fontSize: 33 }}>{GROUP_CHAT}</span>
          <span style={{ flex: 1 }} />
          <span style={{ fontSize: 27, color: C.bannerMuted }}>now</span>
        </div>
        <div style={{ fontSize: 33, marginTop: 3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {badge ? <span style={{ color: C.bannerMuted }}>{text}</span> : <><b style={{ fontWeight: 600 }}>{sender}:</b> {text}</>}
        </div>
      </div>
    </div>
  </div>
);

export const Collapse: React.FC<{ t: number }> = ({ t }) => {
  const C0 = COLLAPSE;
  const all = [
    ...BANNERS.map((b, i) => ({ ...b, at: C0.banners[i], badge: undefined as string | undefined })),
    ...BANNER_OVERFLOW.map((n, i) => ({ sender: "", text: `${n.slice(1)} more messages`, at: C0.overflow[i], badge: n })),
  ];
  const arrived = all.filter((b) => t >= b.at);
  const n = arrived.length;
  const r = rng(42);
  const jitter = all.map(() => ({ x: (r() - 0.5) * 2, y: (r() - 0.5) * 2, rot: (r() - 0.5) * 2 }));

  // Phone shake: builds with the flood, then stops dead at the merge.
  const shakeAmp = 7 * clamp(prog(t, 0.3, 0.6)) * (1 - clamp(prog(t, C0.mergeStart - 0.05, 0.12)));
  const shakeX = Math.sin(t * 61) * shakeAmp + Math.sin(t * 37) * shakeAmp * 0.5;
  const shakeY = Math.cos(t * 53) * shakeAmp * 0.6;

  // The merge
  const m = prog(t, C0.mergeStart, C0.mergeEnd - C0.mergeStart);
  const light = eInOut(prog(t, C0.lightStart, C0.lightEnd - C0.lightStart));
  const bloomR = lerp(0, 1500, eInOut(prog(t, C0.lightStart, 0.75)));

  // The hero bar: the newest banner morphs into the composer.
  const hm = eInOut(prog(t, C0.mergeStart + 0.12, C0.mergeEnd - C0.mergeStart - 0.08));
  const settle = springAt(t, C0.mergeEnd - 0.04, { damping: 11, stiffness: 220 });
  const barScale = t >= C0.mergeEnd - 0.04 ? lerp(0.965, 1, settle) : 1;
  const barOut = eInOut(prog(t, TITLE.barOut + 0.28, 0.32)); // dissolves as the title arrives

  const handoff = hasHandoff();

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      {/* the 2am phone */}
      <AbsoluteFill style={{ background: C.night }}>
        {handoff ? (
          <Img src={staticFile("handoff-in.png")} style={{ width: "100%", height: "100%", objectFit: "cover", filter: `blur(${lerp(0, 14, eOut(prog(t, 0, 1.1)))}px) brightness(${lerp(1, 0.55, eOut(prog(t, 0, 1.1)))})`, transform: `scale(${lerp(1, 1.06, eOut(prog(t, 0, 1.6)))})` }} />
        ) : (
          <>
            <AbsoluteFill style={{ background: `radial-gradient(ellipse 70% 50% at 50% 42%, ${C.nightGlow} 0%, #0D1120 45%, ${C.night} 100%)` }} />
            <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 38%, rgba(140,170,255,.18), transparent 55%)", filter: "blur(40px)" }} />
          </>
        )}
        <Grain opacity={0.14} />
      </AbsoluteFill>

      {/* the banners */}
      <AbsoluteFill style={{ transform: `translate(${shakeX}px, ${shakeY}px)` }}>
        {arrived.map((b, k) => {
          // k = arrival index. The newest is on top (slot 0); older ones push down.
          const idx = k;
          const slot = (t2: number) => all.filter((x) => t2 >= x.at).length - 1 - idx;
          const drop = springAt(t, b.at, { damping: 16, stiffness: 240 });
          const s = slot(t);
          // Smooth push-down: ease between the previous slot and the current one.
          const lastArrival = all.filter((x) => t >= x.at).slice(-1)[0]?.at ?? 0;
          const push = springAt(t, lastArrival, { damping: 18, stiffness: 260 });
          const slotY = (s - (b.at === lastArrival ? 0 : 1 - push)) * (BH + GAP);
          let y = TOP + slotY - (1 - drop) * 200;
          let x = 540 - BW / 2;
          let scale = lerp(0.92, 1, drop) * (1 - s * 0.004);
          let op = clamp(prog(t, b.at, 0.08)) * (s > 10 ? 0 : 1);
          let blur = 0;
          let sy = 1;
          // The merge: everyone flies to the bar's centre with a stagger. The ones furthest away leave first.
          if (m > 0) {
            const dist = Math.abs(y + BH / 2 - HERO.cy);
            const delay = clamp(1 - dist / 1100) * 0.32; // close ones arrive last, to land "into" the bar
            const u = eIn(prog(m, delay * 0.6, 0.62));
            const cy = y + BH / 2;
            const ty = lerp(cy, HERO.cy, u);
            y = ty - BH / 2;
            x = lerp(x, HERO.cx - BW / 2, u);
            scale = lerp(scale, 0.62, u);
            sy = 1 + Math.sin(u * Math.PI) * 0.25; // streak while in flight
            blur = Math.sin(u * Math.PI) * 10;
            op *= 1 - clamp((u - 0.72) / 0.28);
          }
          const j = jitter[k];
          return (
            <Banner key={k} sender={b.sender} text={b.text} badge={b.badge}
              style={{ left: x + j.x * 4, top: y + j.y * 3, transform: `scale(${scale}) scaleY(${sy}) rotate(${j.rot * 0.4}deg)`, opacity: op, filter: blur > 0.3 ? `blur(${blur}px)` : undefined, zIndex: 100 + k }} />
          );
        })}
      </AbsoluteFill>

      <Vignette strength={0.55 * clamp(prog(t, 0.2, 0.8)) * (1 - light)} />

      {/* warm light blooms out from the bar */}
      {t >= C0.lightStart && (
        <AbsoluteFill style={{ clipPath: `circle(${bloomR}px at ${HERO.cx}px ${HERO.cy}px)`, opacity: clamp(light * 1.6) }}>
          <WarmBackground t={t} />
        </AbsoluteFill>
      )}

      {/* the bar */}
      {t >= C0.mergeStart + 0.12 && barOut < 1 && (
        <div style={{
          position: "absolute", left: HERO.cx - lerp(BW * 0.62, HERO.w, hm) / 2, top: HERO.cy - lerp(BH * 0.62, COMPOSER.h, hm) / 2,
          transform: `scale(${barScale * lerp(1, 0.94, barOut)}) translateY(${barOut * 60}px)`, opacity: clamp(hm * 3) * (1 - barOut),
          filter: barOut > 0.01 ? `blur(${barOut * 10}px)` : undefined, zIndex: 300,
        }}>
          <Composer
            width={lerp(BW * 0.62, HERO.w, hm)}
            height={lerp(BH * 0.62, COMPOSER.h, hm)}
            text=""
            placeholder={COLLAPSE_PLACEHOLDER}
            t={t - C0.blinks}
            focused={t >= C0.mergeEnd}
            caret={t >= C0.blinks && t < C0.blinks + 0.8}
            caretPeriod={0.4}
            inner={eOut(prog(t, C0.mergeEnd - 0.12, 0.25))}
            style={{
              background: hm < 1 ? `color-mix(in srgb, ${C.paper2} ${hm * 100}%, rgba(245,245,250,.85))` : C.paper2,
              boxShadow: t >= C0.mergeEnd ? `5px 5px 0 ${C.lilac}` : `0 ${lerp(18, 4, hm)}px ${lerp(50, 14, hm)}px rgba(0,0,0,${lerp(0.35, 0.08, hm)})`,
              borderColor: t >= C0.mergeEnd ? C.ink : `rgba(38,33,27,${hm})`,
            }}
          />
        </div>
      )}
    </AbsoluteFill>
  );
};

export { eSpring };
