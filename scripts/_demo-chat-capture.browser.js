(async () => {
    const strip = (s) => s.replace(/::?[a-zA-Z-]+(\((?:[^()]|\([^()]*\))*\))?/g, m => (/^:(is|where|not|has)\(/.test(m) ? m : ""));
    const keepSel = (sel) => {
      for (const part of sel.split(",")) {
        const s = strip(part).trim();
        if (!s || /^(html|body|:root|\*)(\[[^\]]*\]|\.[\w-]+)*$/.test(s)) return true;
        try { if (document.querySelector(s)) return true; } catch { return true; }
      }
      return false;
    };
    const fontUrls = new Set();
    const walk = (rules, base) => {
      const out = [];
      for (const r of Array.from(rules)) {
        if (r instanceof CSSStyleRule) { if (keepSel(r.selectorText)) out.push(r.cssText); }
        else if (r instanceof CSSMediaRule || r instanceof CSSSupportsRule) {
          const inner = walk(r.cssRules, base);
          if (inner.length) out.push(`@${r instanceof CSSMediaRule ? "media " + r.conditionText : "supports " + r.conditionText}{${inner.join("\n")}}`);
        } else if (r instanceof CSSFontFaceRule) {
          const ur = r.style.getPropertyValue("unicode-range");
          if (ur && !/U\+0000|U\+0-/i.test(ur)) continue;
          const m = /url\(["']?([^"')]+)["']?\)/.exec(r.cssText);
          if (m) fontUrls.add(new URL(m[1], base).href);
          out.push(r.cssText.replace(/url\(["']?([^"')]+)["']?\)/g, (_, u) => `url("${new URL(u, base).href}")`));
        } else if (r instanceof CSSLayerBlockRule) {
          const inner = walk(r.cssRules, base);
          if (inner.length) out.push(`@layer ${r.name}{${inner.join("\n")}}`);
        } else out.push(r.cssText);
      }
      return out;
    };
    const css = [];
    for (const s of Array.from(document.styleSheets)) {
      try { css.push(...walk(s.cssRules, s.href || location.href)); } catch { /* cross-origin */ }
    }
    const fonts = {};
    for (const u of fontUrls) fonts[u] = "";
    const attrs = (el) => Object.fromEntries(Array.from(el.attributes).map(a => [a.name, a.value]));
    const spot = document.querySelector(".chat-root").outerHTML;
        return { css: css.join("\n"), fonts, html: attrs(document.documentElement), body: attrs(document.body), spot };
})()