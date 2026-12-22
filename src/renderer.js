// v2.0 AAA Official Character Reveal Poster Engine (HTML5 Canvas 2D, 100% Offline, 1x & 2x Crisp Output)
const _imgCache = new Map();

function loadImage(src) {
  if (!src) return Promise.resolve(null);
  if (_imgCache.has(src)) {
    const cached = _imgCache.get(src);
    if (cached.complete && cached.naturalWidth > 0) return Promise.resolve(cached);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      _imgCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getCanvasBaseSize(state) {
  if (state.mode === "oc") {
    const a = state.oc.aspect || "3:4";
    if (a === "4:3") return { w: 1600, h: 1200 };
    if (a === "16:9") return { w: 1600, h: 900 };
    return { w: 1200, h: 1600 };
  }
  if (state.mode === "friend") {
    return state.friend.aspect === "9:16" ? { w: 1080, h: 1920 } : { w: 1200, h: 1600 };
  }
  return { w: 1200, h: 1600 };
}

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawStar4(ctx, cx, cy, outerR, innerR, fill) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(ang) * r;
    const py = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

// Auto 5-Color Palette Extractor from uploaded portrait
async function extractPaletteFromDataUrl(src) {
  const img = await loadImage(src);
  if (!img) return null;
  const off = document.createElement("canvas");
  const size = 64;
  off.width = size;
  off.height = size;
  const ctx = off.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size).data;

  const buckets = new Map();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 180) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const key = (Math.round(r / 24) * 24) + "," + (Math.round(g / 24) * 24) + "," + (Math.round(b / 24) * 24);
    const e = buckets.get(key) || { r: 0, g: 0, b: 0, count: 0 };
    e.r += r; e.g += g; e.b += b; e.count++;
    buckets.set(key, e);
  }

  const candidates = Array.from(buckets.values()).map((e) => {
    const r = Math.round(e.r / e.count), g = Math.round(e.g / e.count), b = Math.round(e.b / e.count);
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const sat = max === 0 ? 0 : (max - min) / max;
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const score = e.count * (0.65 + sat * 1.4) * (lum > 0.05 && lum < 0.96 ? 1 : 0.45);
    return { r, g, b, score, lum };
  }).sort((a, b) => b.score - a.score);

  const picked = [];
  const dist = (a, b) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
  for (const minD of [72, 48, 28, 0]) {
    for (const c of candidates) {
      if (picked.length >= 5) break;
      if (picked.every((p) => dist(p, c) >= minD)) picked.push(c);
    }
    if (picked.length >= 5) break;
  }
  while (picked.length < 5) picked.push({ r: 120, g: 130, b: 155, lum: 0.5 });
  picked.sort((a, b) => a.lum - b.lum);
  const hex = (n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, "0").toUpperCase();
  return picked.map((c) => "#" + hex(c.r) + hex(c.g) + hex(c.b));
}

function wrapLines(ctx, text, maxWidth, maxLines) {
  if (!text) return [];
  const paragraphs = String(text).split(/\r?\n/);
  const lines = [];
  for (const para of paragraphs) {
    if (!para) {
      if (lines.length && (!maxLines || lines.length < maxLines)) lines.push("");
      continue;
    }
    let cur = "";
    for (let i = 0; i < para.length; i++) {
      const ch = para[i];
      const test = cur + ch;
      if (ctx.measureText(test).width > maxWidth && cur.length > 0) {
        lines.push(cur);
        cur = ch;
        if (maxLines && lines.length >= maxLines) break;
      } else {
        cur = test;
      }
    }
    if (cur && (!maxLines || lines.length < maxLines)) lines.push(cur);
    if (maxLines && lines.length >= maxLines) break;
  }
  if (maxLines && lines.length > maxLines) lines.length = maxLines;
  if (maxLines && lines.length === maxLines) {
    const joined = lines.join("");
    const cleanOrig = String(text).replace(/\r?\n/g, "");
    if (joined.length < cleanOrig.length) {
      let last = lines[maxLines - 1];
      while (last.length > 1 && ctx.measureText(last + "…").width > maxWidth) last = last.slice(0, -1);
      lines[maxLines - 1] = last + "…";
    }
  }
  return lines;
}

function drawTextBlock(ctx, text, x, y, maxWidth, lineHeight, maxLines, color, font, align) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.textAlign = align || "left";
  ctx.textBaseline = "top";
  const lines = wrapLines(ctx, text, maxWidth, maxLines);
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], x, y + i * lineHeight);
  }
  ctx.restore();
  return lines.length * lineHeight;
}

// v2.1: shrink the font (down to 62% of its size) before falling back to ellipsis,
// so long character / studio names stay readable instead of being cut off immediately.
function fitFontToWidth(ctx, text, font, maxWidth) {
  const m = /^(\s*\S+(?:\s+\S+)*?\s)(\d+(?:\.\d+)?)px\s+(.+)$/.exec(font);
  ctx.font = font;
  if (!m || !maxWidth) return font;
  const size = parseFloat(m[2]);
  const w = ctx.measureText(String(text || "")).width;
  if (w <= maxWidth || w === 0) return font;
  const fitted = Math.max(size * 0.62, Math.floor(size * maxWidth / w * 10) / 10);
  const out = m[1] + fitted + "px " + m[3];
  ctx.font = out;
  return out;
}

function drawSingleLine(ctx, text, x, y, maxWidth, color, font, align, shadow) {
  ctx.save();
  ctx.fillStyle = color;
  fitFontToWidth(ctx, text, font, maxWidth);
  ctx.textAlign = align || "left";
  ctx.textBaseline = "top";
  if (shadow) {
    ctx.shadowColor = shadow;
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;
  }
  let s = String(text || "");
  if (ctx.measureText(s).width > maxWidth) {
    while (s.length > 1 && ctx.measureText(s + "…").width > maxWidth) s = s.slice(0, -1);
    s += "…";
  }
  ctx.fillText(s, x, y);
  ctx.restore();
}

function drawImageCover(ctx, img, x, y, w, h, opts) {
  const { zoom = 1, offsetX = 0, offsetY = 0, flipX = false, radius = 0, vignette = false, bgFill = "#0D1017", alpha = 1 } = opts || {};
  ctx.save();
  ctx.globalAlpha = alpha;
  if (radius > 0) {
    roundRect(ctx, x, y, w, h, radius);
    ctx.clip();
  } else {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
  }
  if (bgFill) {
    ctx.fillStyle = bgFill;
    ctx.fillRect(x, y, w, h);
  }
  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = w / h;
    let drawW, drawH;
    if (imgRatio > boxRatio) {
      drawH = h * zoom;
      drawW = drawH * imgRatio;
    } else {
      drawW = w * zoom;
      drawH = drawW / imgRatio;
    }
    const cx = x + w / 2 + (offsetX / 100) * w;
    const cy = y + h / 2 + (offsetY / 100) * h;
    ctx.save();
    ctx.translate(cx, cy);
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }
  if (vignette) {
    const g = ctx.createRadialGradient(x + w / 2, y + h * 0.42, Math.min(w, h) * 0.25, x + w / 2, y + h * 0.5, Math.max(w, h) * 0.72);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,0.42)");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}

function drawScrimVertical(ctx, x, y, w, h, hexColor, stops) {
  ctx.save();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  const rgb = hexToRgb(hexColor);
  for (const [pos, a] of stops) {
    g.addColorStop(pos, "rgba(" + rgb.r + "," + rgb.g + "," + rgb.b + "," + a + ")");
  }
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function drawScrimHorizontal(ctx, x, y, w, h, hexColor, stops) {
  ctx.save();
  const g = ctx.createLinearGradient(x, y, x + w, y);
  const rgb = hexToRgb(hexColor);
  for (const [pos, a] of stops) {
    g.addColorStop(pos, "rgba(" + rgb.r + "," + rgb.g + "," + rgb.b + "," + a + ")");
  }
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function hexToRgb(hex) {
  const h = String(hex || "#0D1017").replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16) || 0;
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function drawBarcode(ctx, x, y, w, h, color) {
  ctx.save();
  ctx.fillStyle = color;
  let cx = x, idx = 0;
  const pat = [2, 1, 3, 1, 1, 2, 4, 1, 2, 2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2];
  while (cx < x + w - 4) {
    const bw = pat[idx % pat.length] * 2;
    if (idx % 2 === 0) ctx.fillRect(cx, y, Math.min(bw, x + w - cx), h);
    cx += bw + 1.5;
    idx++;
  }
  ctx.restore();
}

function drawSealStamp(ctx, x, y, text, fillColor, fgColor, font) {
  ctx.save();
  const sz = 54;
  roundRect(ctx, x - sz, y, sz, sz, 4);
  ctx.fillStyle = fillColor;
  ctx.fill();
  ctx.strokeStyle = fgColor;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x - sz + 4, y + 4, sz - 8, sz - 8);
  ctx.fillStyle = fgColor;
  ctx.font = "700 18px " + font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const chars = (text || "秘印").slice(0, 2);
  ctx.fillText(chars[0] || "秘", x - sz / 2, y + sz * 0.34);
  ctx.fillText(chars[1] || "印", x - sz / 2, y + sz * 0.69);
  ctx.restore();
}

// ============================================================
// SHARED COMPONENTS: RADAR, CHIPS, PALETTE, PROFILE SPECS
// ============================================================
function drawRadarChart(ctx, cx, cy, radius, stats, theme) {
  const c = theme.colors;
  const count = 6;
  const list = (stats && stats.length === 6) ? stats : [
    { label: "战力", value: 80 }, { label: "智力", value: 85 },
    { label: "敏捷", value: 80 }, { label: "魅力", value: 88 },
    { label: "幸运", value: 70 }, { label: "理智", value: 90 }
  ];

  ctx.save();
  for (let ring = 1; ring <= 4; ring++) {
    const r = (radius * ring) / 4;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count - Math.PI / 2;
      const px = cx + Math.cos(ang) * r, py = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = c.radarGrid;
    ctx.lineWidth = ring === 4 ? 1.8 : 1.1;
    ctx.stroke();
  }
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius);
    ctx.strokeStyle = c.radarGrid;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  const pts = [];
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count - Math.PI / 2;
    const val = Math.max(8, Math.min(100, Number(list[i].value) || 0)) / 100;
    const px = cx + Math.cos(ang) * radius * val;
    const py = cy + Math.sin(ang) * radius * val;
    pts.push([px, py]);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = c.radarFill;
  ctx.fill();
  ctx.strokeStyle = c.radarStroke;
  ctx.lineWidth = 3;
  ctx.stroke();

  for (const [px, py] of pts) {
    ctx.beginPath();
    ctx.arc(px, py, 4.8, 0, Math.PI * 2);
    ctx.fillStyle = c.radarStroke;
    ctx.fill();
    ctx.strokeStyle = c.bg;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count - Math.PI / 2;
    const cos = Math.cos(ang), sin = Math.sin(ang);
    const lx = cx + cos * (radius + 25);
    const ly = cy + sin * (radius + 25);
    ctx.textAlign = Math.abs(cos) < 0.15 ? "center" : (cos > 0 ? "left" : "right");
    ctx.textBaseline = "middle";
    ctx.fillStyle = c.ink;
    // v2.1: keep long custom dimension labels inside the chart box
    let lbl = String(list[i].label || ("属性" + (i + 1)));
    const lblMax = Math.abs(cos) < 0.15 ? radius * 1.6 : radius * 0.95;
    ctx.font = "700 16px " + theme.fonts.body;
    if (ctx.measureText(lbl).width > lblMax) {
      while (lbl.length > 1 && ctx.measureText(lbl + "…").width > lblMax) lbl = lbl.slice(0, -1);
      lbl += "…";
    }
    ctx.fillText(lbl, lx, ly - 8);
    ctx.fillStyle = c.accent;
    ctx.font = "700 14px " + theme.fonts.mono;
    ctx.fillText(String(list[i].value), lx, ly + 11);
  }
  ctx.restore();
}

function drawPaletteStrip(ctx, palette, x, y, w, theme, compact) {
  const c = theme.colors;
  const colors = (palette && palette.length === 5) ? palette : ["#0D1426", "#232F54", "#C8CEDF", "#B52A33", "#D6AF59"];
  const gap = 8;
  const sw = (w - gap * 4) / 5;
  const sh = compact ? 28 : 34;

  ctx.save();
  for (let i = 0; i < 5; i++) {
    const sx = x + i * (sw + gap);
    roundRect(ctx, sx, y, sw, sh, theme.arch === "street" ? 3 : 7);
    ctx.fillStyle = colors[i];
    ctx.fill();
    ctx.strokeStyle = c.borderSoft;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = c.inkMuted;
    ctx.font = "600 11.5px " + theme.fonts.mono;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(String(colors[i]).toUpperCase(), sx + sw / 2, y + sh + 5);
  }
  ctx.restore();
  return sh + 22;
}

function drawChipList(ctx, tagsStr, x, y, maxW, maxH, theme, fontSize) {
  const c = theme.colors;
  const tags = String(tagsStr || "").split(/[,，、\s/]+/).map((s) => s.trim()).filter(Boolean);
  if (!tags.length) return y;

  const fs = fontSize || 15;
  const chipH = fs + 16;
  ctx.save();
  ctx.font = "700 " + fs + "px " + theme.fonts.body;
  let curX = x, curY = y;
  const gapX = 8, gapY = 8;

  for (const tag of tags) {
    const label = "#" + tag;
    const cw = Math.min(maxW, ctx.measureText(label).width + 22);
    if (curX + cw > x + maxW && curX > x) {
      curX = x;
      curY += chipH + gapY;
    }
    if (curY + chipH > y + maxH) break;
    roundRect(ctx, curX, curY, cw, chipH, theme.arch === "street" ? 4 : chipH / 2);
    ctx.fillStyle = c.chipBg;
    ctx.fill();
    ctx.fillStyle = c.chipInk;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(label, curX + 11, curY + chipH / 2 + 0.5);
    curX += cw + gapX;
  }
  ctx.restore();
  return curY + chipH;
}

function drawProfileGrid(ctx, oc, x, y, w, cols, rowH, theme) {
  const c = theme.colors;
  const fields = [
    ["性别", oc.gender], ["年龄", oc.age],
    ["身高", oc.height], ["生日", oc.birthday],
    ["阵营", oc.faction], ["职业 / 物种", oc.species]
  ];
  const colW = (w - (cols - 1) * 14) / cols;
  for (let i = 0; i < fields.length; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const fx = x + col * (colW + 14);
    const fy = y + row * rowH;
    ctx.fillStyle = c.inkMuted;
    ctx.font = "600 13px " + theme.fonts.body;
    ctx.textBaseline = "top";
    ctx.fillText(fields[i][0], fx, fy);
    drawSingleLine(ctx, fields[i][1] || "—", fx, fy + 19, colW, c.ink, "700 19px " + theme.fonts.body);
    ctx.strokeStyle = c.borderSoft;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(fx, fy + rowH - 8);
    ctx.lineTo(fx + colW, fy + rowH - 8);
    ctx.stroke();
  }
}

function drawGlassBox(ctx, x, y, w, h, theme, opts) {
  const c = theme.colors;
  const isWarn = opts && opts.isWarn;
  const radius = theme.arch === "street" ? 4 : (theme.arch === "editorial" ? 6 : 14);
  ctx.save();
  if (theme.arch === "street") {
    ctx.fillStyle = theme.isDark ? c.accent : "#18181B";
    ctx.fillRect(x + 6, y + 6, w, h);
  }
  roundRect(ctx, x, y, w, h, radius);
  ctx.fillStyle = isWarn ? c.warnBg : (opts && opts.strong ? c.glassStrong : c.glass);
  ctx.fill();
  ctx.strokeStyle = isWarn ? c.warnBorder : (opts && opts.accentBorder ? c.border : c.borderSoft);
  ctx.lineWidth = theme.arch === "street" ? 2.8 : 1.5;
  ctx.stroke();

  if (theme.arch === "tactical") {
    // Glowing HUD corner ticks
    ctx.strokeStyle = isWarn ? c.warnBorder : c.accent;
    ctx.lineWidth = 2.6;
    const t = 14;
    ctx.beginPath();
    ctx.moveTo(x, y + t); ctx.lineTo(x, y); ctx.lineTo(x + t, y);
    ctx.moveTo(x + w - t, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + t);
    ctx.moveTo(x, y + h - t); ctx.lineTo(x, y + h); ctx.lineTo(x + t, y + h);
    ctx.moveTo(x + w - t, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - t);
    ctx.stroke();
  }
  ctx.restore();
}

// ============================================================
// MODE 1: OC POSTER — 4 DISTINCT AAA LAYOUT ARCHITECTURES (3:4)
// ============================================================
async function renderOCVerticalTactical(ctx, W, H, oc, theme, img) {
  const c = theme.colors;
  // 1. Carbon / Deep Tech Backdrop + Tactical Grid
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(255,255,255,0.04)";
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  // 2. Full-bleed Hero Portrait (top 68%) seamlessly melting into dark canvas
  drawImageCover(ctx, img, 0, 0, W, 1080, {
    zoom: oc.portraitZoom, offsetX: oc.portraitX, offsetY: oc.portraitY,
    flipX: oc.portraitFlip, vignette: oc.portraitVignette, bgFill: c.bg2
  });
  drawScrimVertical(ctx, 0, 0, W, 160, c.bg, [[0, 0.72], [1, 0]]);
  drawScrimVertical(ctx, 0, 560, W, 530, c.bg, [[0, 0], [0.42, 0.62], [0.78, 0.96], [1, 1]]);

  // 3. Oversized Outlined Display English Typography behind lower HUD
  ctx.save();
  ctx.font = "900 128px " + theme.fonts.mono;
  ctx.strokeStyle = c.accent;
  ctx.globalAlpha = 0.16;
  ctx.lineWidth = 2;
  ctx.textBaseline = "top";
  ctx.strokeText(String(oc.subname || "OPERATOR").toUpperCase(), 38, 632);
  ctx.restore();

  // 4. Top Tactical Telemetry Bar + Diagonal Accent Slash
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(360, 0); ctx.lineTo(334, 42); ctx.lineTo(0, 42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#0B0E14";
  ctx.font = "800 16px " + theme.fonts.mono;
  ctx.textBaseline = "middle";
  ctx.fillText("// " + theme.badge, 24, 21);

  // Top-right rarity stars + tactical ID
  const rarityText = oc.rarity || "★★★★★★";
  drawSingleLine(ctx, rarityText, W - 44, 14, 340, c.accent, "800 26px " + theme.fonts.body, "right", "rgba(0,0,0,0.8)");
  drawSingleLine(ctx, theme.enName + " // 2026", W - 44, 48, 340, c.inkMuted, "700 13px " + theme.fonts.mono, "right");

  // 5. Floating Giant Character Nameplate over Portrait Scrim
  const nameY = 742;
  ctx.fillStyle = c.accent;
  ctx.fillRect(46, nameY + 8, 8, 72);
  drawSingleLine(ctx, oc.name || "未命名角色", 70, nameY, 760, "#FFFFFF", "900 72px " + theme.fonts.title, "left", "rgba(0,0,0,0.85)");
  drawSingleLine(ctx, String(oc.subname || "").toUpperCase(), 72, nameY + 84, 720, c.accent, "700 20px " + theme.fonts.mono, "left", "rgba(0,0,0,0.7)");

  // Floating Quote Strip
  const qY = 862;
  drawGlassBox(ctx, 46, qY, W - 92, 54, theme, { strong: true });
  ctx.fillStyle = c.accent;
  ctx.fillRect(46, qY, 6, 54);
  drawSingleLine(ctx, oc.quote || "", 68, qY + 15, W - 134, c.ink, "600 20px " + theme.fonts.body);

  // 6. Floating Frosted Glass Lower Deck (Profile+Palette+Tags | Radar)
  const deckY = 934;
  const deckH = 374;
  const leftW = 544, gap = 20, rightX = 46 + leftW + gap, rightW = W - 92 - leftW - gap;

  drawGlassBox(ctx, 46, deckY, leftW, deckH, theme, { accentBorder: true });
  drawProfileGrid(ctx, oc, 68, deckY + 20, leftW - 44, 2, 58, theme);
  drawPaletteStrip(ctx, oc.palette, 68, deckY + 202, leftW - 44, theme, true);
  drawChipList(ctx, oc.tags, 68, deckY + 266, leftW - 44, 92, theme, 15);

  if (oc.showRadar) {
    drawGlassBox(ctx, rightX, deckY, rightW, deckH, theme, { accentBorder: true });
    ctx.fillStyle = c.accent;
    ctx.font = "700 14px " + theme.fonts.mono;
    ctx.textBaseline = "top";
    ctx.fillText("COMBAT PARAMETERS // 六维评估", rightX + 22, deckY + 16);
    drawRadarChart(ctx, rightX + rightW / 2, deckY + 205, 108, oc.radar, theme);
  } else {
    drawGlassBox(ctx, rightX, deckY, rightW, deckH, theme, { accentBorder: true });
    ctx.fillStyle = c.accent;
    ctx.font = "700 14px " + theme.fonts.mono;
    ctx.textBaseline = "top";
    ctx.fillText("ARCHIVE DOSSIER // 角色档案", rightX + 22, deckY + 16);
    drawTextBlock(ctx, oc.bio || "", rightX + 22, deckY + 48, rightW - 44, 34, 9, c.ink, "500 20px " + theme.fonts.body);
  }

  // 7. Bottom Lore Strip (when radar is ON)
  const loreY = 1326;
  const loreH = 186;
  if (oc.showRadar) {
    drawGlassBox(ctx, 46, loreY, W - 92, loreH, theme, { strong: true });
    ctx.fillStyle = c.accent;
    ctx.font = "700 14px " + theme.fonts.mono;
    ctx.textBaseline = "top";
    ctx.fillText("BACKGROUND LOG // 档案记录", 68, loreY + 16);
    drawTextBlock(ctx, oc.bio || "", 68, loreY + 44, W - 136, 33, 4, c.ink, "500 19.5px " + theme.fonts.body);
  }

  // 8. Footer Watermark + Barcode
  const footY = H - 62;
  if (oc.showWatermark && oc.watermark) {
    drawSingleLine(ctx, oc.watermark, 46, footY + 4, 700, c.inkMuted, "600 16px " + theme.fonts.body);
  }
  drawBarcode(ctx, W - 46 - 165, footY, 165, 24, c.accent);
}

async function renderOCVerticalAstral(ctx, W, H, oc, theme, img) {
  const c = theme.colors;
  // 1. Cosmic Night / Warm Museum Background
  const bgGrad = ctx.createRadialGradient(W * 0.5, 420, 40, W * 0.5, 580, 1250);
  bgGrad.addColorStop(0, c.bg2);
  bgGrad.addColorStop(1, c.bg);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle orbital halo arcs & starlight
  ctx.save();
  ctx.strokeStyle = c.borderSoft;
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(W / 2, 460, 490, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([6, 10]);
  ctx.beginPath(); ctx.arc(W / 2, 460, 540, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 2. Grand Luminous Framed Hero Portrait (top 63%)
  const px = 44, py = 38, pw = W - 88, ph = 940;
  drawImageCover(ctx, img, px, py, pw, ph, {
    zoom: oc.portraitZoom, offsetX: oc.portraitX, offsetY: oc.portraitY,
    flipX: oc.portraitFlip, radius: 28, vignette: oc.portraitVignette, bgFill: c.bg2
  });
  // Seamless bottom fade into background
  ctx.save();
  roundRect(ctx, px, py, pw, ph, 28);
  ctx.clip();
  drawScrimVertical(ctx, px, py + 470, pw, 475, c.bg, [[0, 0], [0.48, 0.72], [0.85, 0.98], [1, 1]]);
  ctx.restore();
  // Gold/Bronze Outer Hairline Frame
  ctx.save();
  roundRect(ctx, px, py, pw, ph, 28);
  ctx.strokeStyle = c.border;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Corner 4-point starlights
  drawStar4(ctx, px + 34, py + 34, 14, 3.5, c.accent);
  drawStar4(ctx, px + pw - 34, py + 34, 14, 3.5, c.accent);

  // 3. Centered Shimmering Serif Hero Header floating over bottom scrim
  const rarityText = oc.rarity || "★★★★★★";
  drawSingleLine(ctx, rarityText, W / 2, 728, 420, c.accent, "700 24px " + theme.fonts.body, "center");
  drawSingleLine(ctx, oc.name || "未命名角色", W / 2, 764, W - 140, c.ink, "800 72px " + theme.fonts.title, "center", theme.isDark ? "rgba(0,0,0,0.8)" : "rgba(255,255,255,0.9)");

  // Diamond hairline divider
  ctx.save();
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(W / 2 - 210, 856); ctx.lineTo(W / 2 - 16, 856); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W / 2 + 16, 856); ctx.lineTo(W / 2 + 210, 856); ctx.stroke();
  drawStar4(ctx, W / 2, 856, 9, 2.5, c.accent);
  ctx.restore();

  drawSingleLine(ctx, String(oc.subname || "").toUpperCase(), W / 2, 872, W - 180, c.accent, "600 18px " + theme.fonts.mono, "center");
  drawSingleLine(ctx, oc.quote || "", W / 2, 906, W - 160, c.ink, "500 20px " + theme.fonts.body, "center");

  // 4. Lower Translucent Deck
  const deckY = 954, deckH = 360;
  const leftW = 544, gap = 20, rightX = 46 + leftW + gap, rightW = W - 92 - leftW - gap;

  drawGlassBox(ctx, 46, deckY, leftW, deckH, theme, { accentBorder: true });
  drawProfileGrid(ctx, oc, 68, deckY + 20, leftW - 44, 2, 56, theme);
  drawPaletteStrip(ctx, oc.palette, 68, deckY + 196, leftW - 44, theme, true);
  drawChipList(ctx, oc.tags, 68, deckY + 258, leftW - 44, 88, theme, 15);

  if (oc.showRadar) {
    drawGlassBox(ctx, rightX, deckY, rightW, deckH, theme, { accentBorder: true });
    ctx.fillStyle = c.accent;
    ctx.font = "700 14px " + theme.fonts.mono;
    ctx.textBaseline = "top";
    ctx.fillText("ATTRIBUTE MATRIX // 属性星盘", rightX + 22, deckY + 16);
    drawRadarChart(ctx, rightX + rightW / 2, deckY + 198, 104, oc.radar, theme);
  } else {
    drawGlassBox(ctx, rightX, deckY, rightW, deckH, theme, { accentBorder: true });
    ctx.fillStyle = c.accent;
    ctx.font = "700 14px " + theme.fonts.mono;
    ctx.textBaseline = "top";
    ctx.fillText("CHRONICLE // 角色纪事", rightX + 22, deckY + 16);
    drawTextBlock(ctx, oc.bio || "", rightX + 22, deckY + 48, rightW - 44, 34, 9, c.ink, "500 20px " + theme.fonts.body);
  }

  // 5. Bottom Lore Card
  if (oc.showRadar) {
    const loreY = 1332, loreH = 180;
    drawGlassBox(ctx, 46, loreY, W - 92, loreH, theme, { strong: true });
    ctx.fillStyle = c.accent;
    ctx.font = "700 14px " + theme.fonts.mono;
    ctx.textBaseline = "top";
    ctx.fillText("CHRONICLE // 背景纪事", 68, loreY + 16);
    drawTextBlock(ctx, oc.bio || "", 68, loreY + 44, W - 136, 32, 4, c.ink, "500 19.5px " + theme.fonts.body);
  }

  // Footer
  const footY = H - 58;
  if (oc.showWatermark && oc.watermark) {
    drawSingleLine(ctx, oc.watermark, 48, footY, 720, c.inkMuted, "600 15px " + theme.fonts.body);
  }
  drawSingleLine(ctx, theme.enName + " // " + theme.badge, W - 48, footY, 360, c.inkMuted, "600 14px " + theme.fonts.mono, "right");
}

async function renderOCVerticalEditorial(ctx, W, H, oc, theme, img) {
  const c = theme.colors;
  // 1. Baroque Espresso / Warm Xuan Paper Background
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);

  if (theme.isDark) {
    // Subtle diamond filigree texture
    ctx.strokeStyle = "rgba(212, 175, 55, 0.05)";
    ctx.lineWidth = 1;
    for (let x = -H; x < W + H; x += 68) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + H, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + H, 0); ctx.stroke();
    }
  } else {
    // Soft ink wash mist for Guofeng
    const m1 = ctx.createRadialGradient(W * 0.85, 200, 10, W * 0.85, 200, 320);
    m1.addColorStop(0, "rgba(43, 106, 90, 0.10)"); m1.addColorStop(1, "rgba(43, 106, 90, 0)");
    ctx.fillStyle = m1; ctx.fillRect(0, 0, W, H);
  }

  // Ornate Double Outer Border
  ctx.strokeStyle = c.border;
  ctx.lineWidth = 2.2;
  ctx.strokeRect(24, 24, W - 48, H - 48);
  ctx.strokeStyle = c.borderSoft;
  ctx.lineWidth = 1;
  ctx.strokeRect(34, 34, W - 68, H - 68);

  // 2. Magazine Masthead
  drawSingleLine(ctx, theme.badge + "  //  " + theme.enName, 56, 52, 760, c.accent, "700 17px " + theme.fonts.mono);
  drawSealStamp(ctx, W - 54, 44, theme.seal || "秘印", theme.isDark ? c.accent2 : c.accent, theme.isDark ? c.accent : "#FCF8EF", theme.fonts.title);

  // 3. Grand Ornate Framed Hero Portrait
  const px = 56, py = 108, pw = W - 112, ph = 840;
  drawImageCover(ctx, img, px, py, pw, ph, {
    zoom: oc.portraitZoom, offsetX: oc.portraitX, offsetY: oc.portraitY,
    flipX: oc.portraitFlip, radius: 6, vignette: oc.portraitVignette, bgFill: c.bg2
  });
  drawScrimVertical(ctx, px, py + 430, pw, 412, c.bg, [[0, 0], [0.46, 0.72], [0.85, 0.96], [1, 1]]);
  // Double Gold / Jade Frame around portrait
  ctx.strokeStyle = c.border;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(px, py, pw, ph);
  ctx.strokeStyle = c.borderSoft;
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 8, py + 8, pw - 16, ph - 16);

  // 4. Dramatic Magazine-Cover Overlapping Title Block (bottom-left of portrait)
  const rarityText = oc.rarity || "SSR";
  ctx.save();
  ctx.font = "800 16px " + theme.fonts.mono;
  const rw = ctx.measureText(rarityText).width + 26;
  ctx.fillStyle = c.accent;
  ctx.fillRect(82, 732, rw, 30);
  ctx.fillStyle = theme.isDark ? "#120C10" : "#FFFFFF";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(rarityText, 82 + rw / 2, 747);
  ctx.restore();

  drawSingleLine(ctx, oc.name || "未命名角色", 82, 772, W - 180, c.ink, "800 74px " + theme.fonts.title, "left", theme.isDark ? "rgba(0,0,0,0.9)" : "rgba(255,255,255,0.9)");
  drawSingleLine(ctx, String(oc.subname || "").toUpperCase(), 84, 862, W - 180, c.accent, "600 19px " + theme.fonts.mono);
  drawSingleLine(ctx, oc.quote || "", 84, 896, W - 170, c.ink, "500 20px " + theme.fonts.body);

  // 5. Lower Editorial Magazine Spread (Asymmetric 60% Left / 40% Right)
  const spY = 974, spH = 540;
  const leftW = 636, gap = 22, rightX = 56 + leftW + gap, rightW = W - 112 - leftW - gap;

  // Left Editorial Column: Profile + Swatches + Rich Lore
  drawGlassBox(ctx, 56, spY, leftW, spH, theme, { accentBorder: true });
  ctx.fillStyle = c.accent;
  ctx.font = "700 14px " + theme.fonts.mono;
  ctx.textBaseline = "top";
  ctx.fillText("01 // DOSSIER PROFILE", 78, spY + 18);
  drawProfileGrid(ctx, oc, 78, spY + 46, leftW - 44, 3, 62, theme);

  ctx.fillStyle = c.accent;
  ctx.font = "700 14px " + theme.fonts.mono;
  ctx.fillText("02 // COLOR PALETTE", 78, spY + 186);
  drawPaletteStrip(ctx, oc.palette, 78, spY + 212, leftW - 44, theme, false);

  ctx.fillStyle = c.accent;
  ctx.font = "700 14px " + theme.fonts.mono;
  ctx.fillText("03 // CHRONICLE & LORE", 78, spY + 286);
  drawTextBlock(ctx, oc.bio || "", 78, spY + 314, leftW - 44, 34, 6, c.ink, "500 19.5px " + theme.fonts.body);

  // Right Editorial Column: Ornate Radar + Keyword Tags
  drawGlassBox(ctx, rightX, spY, rightW, spH, theme, { accentBorder: true });
  if (oc.showRadar) {
    ctx.fillStyle = c.accent;
    ctx.font = "700 14px " + theme.fonts.mono;
    ctx.textBaseline = "top";
    ctx.fillText("04 // ARCANE MATRIX", rightX + 22, spY + 18);
    drawRadarChart(ctx, rightX + rightW / 2, spY + 200, 98, oc.radar, theme);

    ctx.strokeStyle = c.borderSoft;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(rightX + 22, spY + 356); ctx.lineTo(rightX + rightW - 22, spY + 356); ctx.stroke();

    ctx.fillStyle = c.accent;
    ctx.font = "700 14px " + theme.fonts.mono;
    ctx.fillText("05 // TRAITS", rightX + 22, spY + 372);
    drawChipList(ctx, oc.tags, rightX + 22, spY + 402, rightW - 44, 124, theme, 15);
  } else {
    ctx.fillStyle = c.accent;
    ctx.font = "700 14px " + theme.fonts.mono;
    ctx.textBaseline = "top";
    ctx.fillText("04 // TRAITS & KEYWORDS", rightX + 22, spY + 18);
    drawChipList(ctx, oc.tags, rightX + 22, spY + 54, rightW - 44, 460, theme, 17);
  }

  // Footer (safely indented inside outer double frame)
  const footY = H - 62;
  if (oc.showWatermark && oc.watermark) {
    drawSingleLine(ctx, oc.watermark, 58, footY, 680, c.inkMuted, "600 15px " + theme.fonts.body);
  }
  drawSingleLine(ctx, theme.enName + " // " + theme.badge, W - 58, footY, 360, c.inkMuted, "600 14px " + theme.fonts.mono, "right");
}

async function renderOCVerticalStreet(ctx, W, H, oc, theme, img) {
  const c = theme.colors;
  // 1. Bold Graphic Backdrop + Slanted Diagonal Acid/Pastel Slash Bands
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.moveTo(0, 120); ctx.lineTo(W, 20); ctx.lineTo(W, 210); ctx.lineTo(0, 310);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = c.accent2;
  ctx.beginPath();
  ctx.moveTo(0, 820); ctx.lineTo(W, 730); ctx.lineTo(W, 880); ctx.lineTo(0, 970);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Ben-Day halftone dots in bottom-right & top-left
  ctx.fillStyle = theme.isDark ? "rgba(255,255,255,0.08)" : "rgba(74,50,46,0.07)";
  for (let x = 20; x < W; x += 26) {
    for (let y = 940; y < H; y += 26) {
      ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
    }
  }

  // 2. Punchy Offset-Shadow Hero Portrait Panel breaking across the diagonal slash bands
  const px = 48, py = 66, pw = W - 96, ph = 852;
  ctx.fillStyle = theme.isDark ? c.accent : "#18181B";
  ctx.fillRect(px + 10, py + 10, pw, ph);
  drawImageCover(ctx, img, px, py, pw, ph, {
    zoom: oc.portraitZoom, offsetX: oc.portraitX, offsetY: oc.portraitY,
    flipX: oc.portraitFlip, radius: 0, vignette: oc.portraitVignette, bgFill: c.bg2
  });
  drawScrimVertical(ctx, px, py + 520, pw, 334, theme.isDark ? "#111218" : "#2B1E1C", [[0, 0], [0.55, 0.72], [1, 0.94]]);
  ctx.strokeStyle = theme.isDark ? "#FFFFFF" : "#18181B";
  ctx.lineWidth = 4.5;
  ctx.strokeRect(px, py, pw, ph);

  // Pinned Corner Sticker Badges
  const rarityText = oc.rarity || "S-RANK";
  ctx.save();
  ctx.translate(76, 46);
  ctx.rotate(-0.04);
  ctx.font = "900 22px " + theme.fonts.mono;
  const sw = ctx.measureText(rarityText).width + 34;
  ctx.fillStyle = theme.isDark ? "#111218" : "#18181B";
  ctx.fillRect(4, 4, sw, 44);
  ctx.fillStyle = c.accent;
  ctx.fillRect(0, 0, sw, 44);
  ctx.fillStyle = "#111218";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(rarityText, sw / 2, 23);
  ctx.restore();

  ctx.save();
  ctx.font = "800 16px " + theme.fonts.mono;
  const bw = ctx.measureText(theme.badge).width + 28;
  ctx.fillStyle = c.accent2;
  ctx.fillRect(W - 48 - bw, 46, bw, 36);
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(theme.badge, W - 48 - bw / 2, 64);
  ctx.restore();

  // 3. Bold Street Nameplate over Bottom Portrait Scrim
  drawSingleLine(ctx, oc.name || "未命名角色", 76, 738, W - 160, "#FFFFFF", "900 72px " + theme.fonts.title, "left", "rgba(0,0,0,0.85)");
  drawSingleLine(ctx, String(oc.subname || "").toUpperCase(), 78, 824, W - 160, c.accent, "800 20px " + theme.fonts.mono);
  drawSingleLine(ctx, oc.quote || "", 78, 858, W - 160, "#F8FAFC", "600 19.5px " + theme.fonts.body);

  // 4. Lower Street Zine Offset Cards
  const deckY = 946, deckH = 366;
  const leftW = 540, gap = 24, rightX = 48 + leftW + gap, rightW = W - 96 - leftW - gap;

  drawGlassBox(ctx, 48, deckY, leftW, deckH, theme, { accentBorder: true });
  drawProfileGrid(ctx, oc, 70, deckY + 20, leftW - 44, 2, 56, theme);
  drawPaletteStrip(ctx, oc.palette, 70, deckY + 196, leftW - 44, theme, true);
  drawChipList(ctx, oc.tags, 70, deckY + 260, leftW - 44, 92, theme, 15);

  if (oc.showRadar) {
    drawGlassBox(ctx, rightX, deckY, rightW, deckH, theme, { accentBorder: true });
    ctx.fillStyle = c.accent;
    ctx.font = "800 15px " + theme.fonts.mono;
    ctx.textBaseline = "top";
    ctx.fillText("STATS // 能力雷达", rightX + 22, deckY + 16);
    drawRadarChart(ctx, rightX + rightW / 2, deckY + 200, 104, oc.radar, theme);
  } else {
    drawGlassBox(ctx, rightX, deckY, rightW, deckH, theme, { accentBorder: true });
    ctx.fillStyle = c.accent;
    ctx.font = "800 15px " + theme.fonts.mono;
    ctx.textBaseline = "top";
    ctx.fillText("BIO // 档案记录", rightX + 22, deckY + 16);
    drawTextBlock(ctx, oc.bio || "", rightX + 22, deckY + 48, rightW - 44, 34, 9, c.ink, "500 20px " + theme.fonts.body);
  }

  // Bottom Lore Banner
  if (oc.showRadar) {
    const loreY = 1332, loreH = 180;
    drawGlassBox(ctx, 48, loreY, W - 96, loreH, theme, { strong: true });
    ctx.fillStyle = c.accent2;
    ctx.fillRect(48, loreY, 10, loreH);
    ctx.fillStyle = c.accent;
    ctx.font = "800 14px " + theme.fonts.mono;
    ctx.textBaseline = "top";
    ctx.fillText("PROFILE STORY // 设定补充", 76, loreY + 16);
    drawTextBlock(ctx, oc.bio || "", 76, loreY + 44, W - 144, 32, 4, c.ink, "500 19.5px " + theme.fonts.body);
  }

  // Footer
  const footY = H - 56;
  if (oc.showWatermark && oc.watermark) {
    drawSingleLine(ctx, oc.watermark, 48, footY, 700, c.inkMuted, "600 15px " + theme.fonts.body);
  }
  drawSingleLine(ctx, theme.enName + " // " + theme.badge, W - 48, footY, 360, c.inkMuted, "700 14px " + theme.fonts.mono, "right");
}

// Horizontal OC Poster (4:3 1600x1200 & 16:9 1600x900) — Full-Bleed Left Hero fading into Right Dossier
async function renderOCHorizontal(ctx, W, H, oc, theme, img) {
  const c = theme.colors;
  const isWide = oc.aspect === "16:9";
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);

  // Full-bleed left 50% Hero Portrait fading horizontally into right canvas
  const portW = Math.round(W * 0.52);
  drawImageCover(ctx, img, 0, 0, portW, H, {
    zoom: oc.portraitZoom, offsetX: oc.portraitX, offsetY: oc.portraitY,
    flipX: oc.portraitFlip, vignette: oc.portraitVignette, bgFill: c.bg2
  });
  drawScrimHorizontal(ctx, portW - 220, 0, 222, H, c.bg, [[0, 0], [0.65, 0.78], [1, 1]]);
  drawScrimVertical(ctx, 0, H - 240, portW, 240, c.bg, [[0, 0], [1, 0.92]]);

  // Oversized ghost EN text on right background
  ctx.save();
  ctx.font = "900 110px " + theme.fonts.mono;
  ctx.fillStyle = c.ghostText;
  ctx.textBaseline = "top";
  fitFontToWidth(ctx, String(oc.subname || "ARCHIVE").toUpperCase(), "900 110px " + theme.fonts.mono, W * 0.56 - 24);
  ctx.fillText(String(oc.subname || "ARCHIVE").toUpperCase(), W * 0.44, 24);
  ctx.restore();

  // Bottom-left floating palette over portrait fade
  drawPaletteStrip(ctx, oc.palette, 40, H - 102, 420, theme, true);
  if (oc.showWatermark && oc.watermark) {
    drawSingleLine(ctx, oc.watermark, 40, H - 36, 500, c.inkMuted, "600 14px " + theme.fonts.body);
  }

  // Right Dossier Column
  const rx = Math.round(W * 0.46);
  const rw = W - rx - 44;
  let cy = isWide ? 34 : 46;

  drawSingleLine(ctx, (oc.rarity || "★★★★★★") + "  //  " + theme.badge, rx, cy, rw, c.accent, "800 18px " + theme.fonts.mono);
  cy += 28;
  drawSingleLine(ctx, oc.name || "未命名角色", rx, cy, rw, c.ink, (isWide ? "900 54px " : "900 64px ") + theme.fonts.title, "left", theme.isDark ? "rgba(0,0,0,0.7)" : null);
  cy += isWide ? 66 : 78;
  drawSingleLine(ctx, String(oc.subname || "").toUpperCase(), rx, cy, rw, c.accent, "700 17px " + theme.fonts.mono);
  cy += 30;

  // Quote bar
  drawGlassBox(ctx, rx, cy, rw, 46, theme, { strong: true });
  ctx.fillStyle = c.accent;
  ctx.fillRect(rx, cy, 5, 46);
  drawSingleLine(ctx, oc.quote || "", rx + 18, cy + 12, rw - 32, c.ink, "600 18px " + theme.fonts.body);
  cy += 62;

  // Profile + Tags
  const midH = isWide ? 236 : 292;
  const pfW = Math.round(rw * 0.60), tgX = rx + pfW + 18, tgW = rw - pfW - 18;
  drawGlassBox(ctx, rx, cy, pfW, midH, theme, { accentBorder: true });
  drawProfileGrid(ctx, oc, rx + 18, cy + 18, pfW - 36, 2, isWide ? 68 : 84, theme);

  drawGlassBox(ctx, tgX, cy, tgW, midH, theme, { accentBorder: true });
  ctx.fillStyle = c.accent;
  ctx.font = "700 13px " + theme.fonts.mono;
  ctx.textBaseline = "top";
  ctx.fillText("TAGS // 关键词", tgX + 16, cy + 14);
  drawChipList(ctx, oc.tags, tgX + 16, cy + 40, tgW - 32, midH - 52, theme, 14);

  cy += midH + 18;
  const botH = H - cy - (isWide ? 34 : 46);
  if (oc.showRadar) {
    const radW = isWide ? 330 : 380;
    const bioX = rx + radW + 18, bioW = rw - radW - 18;
    drawGlassBox(ctx, rx, cy, radW, botH, theme, { accentBorder: true });
    drawRadarChart(ctx, rx + radW / 2, cy + botH / 2 + 4, Math.min(radW * 0.28, botH * 0.36, 108), oc.radar, theme);

    drawGlassBox(ctx, bioX, cy, bioW, botH, theme, { strong: true });
    ctx.fillStyle = c.accent;
    ctx.font = "700 13px " + theme.fonts.mono;
    ctx.textBaseline = "top";
    ctx.fillText("LORE // 背景设定", bioX + 18, cy + 14);
    const lh = isWide ? 28 : 32;
    drawTextBlock(ctx, oc.bio || "", bioX + 18, cy + 40, bioW - 36, lh, Math.floor((botH - 52) / lh), c.ink, "500 18px " + theme.fonts.body);
  } else {
    drawGlassBox(ctx, rx, cy, rw, botH, theme, { strong: true });
    ctx.fillStyle = c.accent;
    ctx.font = "700 13px " + theme.fonts.mono;
    ctx.textBaseline = "top";
    ctx.fillText("LORE // 背景设定", rx + 18, cy + 14);
    const lh = isWide ? 30 : 34;
    drawTextBlock(ctx, oc.bio || "", rx + 18, cy + 42, rw - 36, lh, Math.floor((botH - 54) / lh), c.ink, "500 19px " + theme.fonts.body);
  }
}

async function renderOCMode(ctx, W, H, state, theme) {
  const oc = state.oc;
  const img = await loadImage(oc.portrait);
  if (oc.aspect !== "3:4") {
    return renderOCHorizontal(ctx, W, H, oc, theme, img);
  }
  if (theme.arch === "astral") return renderOCVerticalAstral(ctx, W, H, oc, theme, img);
  if (theme.arch === "editorial") return renderOCVerticalEditorial(ctx, W, H, oc, theme, img);
  if (theme.arch === "street") return renderOCVerticalStreet(ctx, W, H, oc, theme, img);
  return renderOCVerticalTactical(ctx, W, H, oc, theme, img);
}

// ============================================================
// MODE 2: FRIEND CARD (二次元扩列条 — Dynamic Zero-Whitespace Poster)
// ============================================================
async function renderFriendMode(ctx, W, H, state, theme) {
  const fr = state.friend;
  const c = theme.colors;
  const [avImg, bnImg] = await Promise.all([loadImage(fr.avatar), loadImage(fr.banner)]);
  const isTall = fr.aspect === "9:16";
  const pad = isTall ? 44 : 52;

  // Full-bleed background
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);

  // Full-bleed atmospheric top hero banner
  const banH = isTall ? 460 : 440;
  drawImageCover(ctx, bnImg, 0, 0, W, banH, {
    zoom: fr.bannerZoom || 1.05, offsetY: fr.bannerY || 0, bgFill: c.bg2
  });
  drawScrimVertical(ctx, 0, 0, W, banH, c.bg, [[0, 0.25], [0.55, 0.45], [1, 1]]);

  // Oversized faint background display text
  ctx.save();
  ctx.font = "900 116px " + theme.fonts.mono;
  ctx.fillStyle = c.ghostText;
  ctx.textBaseline = "top";
  ctx.fillText("FRIEND CARD", pad - 8, 52);
  ctx.restore();

  // Top badge
  drawSingleLine(ctx, "PROFILE // " + theme.badge, W - pad, 34, 360, c.accent, "800 16px " + theme.fonts.mono, "right");

  // Avatar overlapping banner bottom
  const avSize = isTall ? 204 : 196;
  const avX = isTall ? (W - avSize) / 2 : pad + 12;
  const avY = banH - avSize * 0.62;

  ctx.save();
  roundRect(ctx, avX - 7, avY - 7, avSize + 14, avSize + 14, theme.arch === "street" ? 10 : 38);
  ctx.fillStyle = c.bg;
  ctx.fill();
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  drawImageCover(ctx, avImg, avX, avY, avSize, avSize, {
    zoom: fr.avatarZoom || 1, offsetX: fr.avatarX || 0, offsetY: fr.avatarY || 0,
    radius: theme.arch === "street" ? 6 : 32, bgFill: c.bg2
  });

  let curY;
  if (isTall) {
    curY = avY + avSize + 24;
    drawSingleLine(ctx, fr.nickname || "未命名同好", W / 2, curY, W - pad * 2, c.ink, "900 50px " + theme.fonts.title, "center");
    curY += 66;
    drawSingleLine(ctx, fr.meta || "", W / 2, curY, W - pad * 2, c.accent, "700 21px " + theme.fonts.body, "center");
    curY += 44;
    drawGlassBox(ctx, pad, curY, W - pad * 2, 82, theme, { strong: true });
    drawTextBlock(ctx, fr.signature || "", W / 2, curY + 18, W - pad * 2 - 48, 32, 2, c.ink, "600 20px " + theme.fonts.body, "center");
    curY += 108;
  } else {
    const tx = avX + avSize + 30, tw = W - pad - tx;
    drawSingleLine(ctx, fr.nickname || "未命名同好", tx, avY + 34, tw, c.ink, "900 50px " + theme.fonts.title);
    drawSingleLine(ctx, fr.meta || "", tx, avY + 102, tw, c.accent, "700 21px " + theme.fonts.body);
    curY = avY + avSize + 28;
    drawGlassBox(ctx, pad, curY, W - pad * 2, 66, theme, { strong: true });
    ctx.fillStyle = c.accent;
    ctx.fillRect(pad, curY, 7, 66);
    drawSingleLine(ctx, fr.signature || "", pad + 26, curY + 19, W - pad * 2 - 48, c.ink, "600 21px " + theme.fonts.body);
    curY += 90;
  }

  // Dynamic Section Heights — Eliminate ALL dead empty space!
  const contactH = fr.showContact ? 114 : 0;
  const bottomMargin = 72;
  const remainH = H - curY - contactH - (fr.showContact ? 26 : 0) - bottomMargin;

  // Section 1: Fandoms (fit tightly to chip rows, ~24% of remaining space)
  const fanH = Math.round(remainH * (isTall ? 0.22 : 0.25));
  drawGlassBox(ctx, pad, curY, W - pad * 2, fanH, theme, { accentBorder: true });
  ctx.fillStyle = c.accent;
  ctx.font = "800 17px " + theme.fonts.mono;
  ctx.textBaseline = "top";
  ctx.fillText("01 // 成分 / 坑单 FANDOMS", pad + 26, curY + 20);
  drawChipList(ctx, fr.fandoms, pad + 26, curY + 56, W - pad * 2 - 52, fanH - 70, theme, 19);
  curY += fanH + 24;

  // Section 2 & 3: Preferences & Dislikes (rich large typography filling remaining height cleanly!)
  const bodyH = H - curY - contactH - (fr.showContact ? 26 : 0) - bottomMargin;
  if (isTall) {
    const eachH = Math.floor((bodyH - 24) / 2);
    drawGlassBox(ctx, pad, curY, W - pad * 2, eachH, theme, { accentBorder: true });
    ctx.fillStyle = c.accent;
    ctx.font = "800 17px " + theme.fonts.mono;
    ctx.fillText("02 // 偏好 / 扩列要求", pad + 26, curY + 22);
    drawTextBlock(ctx, fr.likes || "", pad + 26, curY + 60, W - pad * 2 - 52, 42, Math.floor((eachH - 78) / 42), c.ink, "500 23px " + theme.fonts.body);

    const dY = curY + eachH + 24;
    drawGlassBox(ctx, pad, dY, W - pad * 2, eachH, theme, { isWarn: true });
    ctx.fillStyle = c.warnBorder;
    ctx.font = "800 17px " + theme.fonts.mono;
    ctx.fillText("03 // 雷点 / 避雷 WARNING", pad + 26, dY + 22);
    drawTextBlock(ctx, fr.dislikes || "", pad + 26, dY + 60, W - pad * 2 - 52, 42, Math.floor((eachH - 78) / 42), c.ink, "500 23px " + theme.fonts.body);
    curY = dY + eachH + 24;
  } else {
    const halfW = (W - pad * 2 - 24) / 2;
    drawGlassBox(ctx, pad, curY, halfW, bodyH, theme, { accentBorder: true });
    ctx.fillStyle = c.accent;
    ctx.font = "800 17px " + theme.fonts.mono;
    ctx.fillText("02 // 偏好 / 扩列要求", pad + 24, curY + 22);
    drawTextBlock(ctx, fr.likes || "", pad + 24, curY + 60, halfW - 48, 42, Math.floor((bodyH - 78) / 42), c.ink, "500 22px " + theme.fonts.body);

    const dX = pad + halfW + 24;
    drawGlassBox(ctx, dX, curY, halfW, bodyH, theme, { isWarn: true });
    ctx.fillStyle = c.warnBorder;
    ctx.font = "800 17px " + theme.fonts.mono;
    ctx.fillText("03 // 雷点 / 避雷 WARNING", dX + 24, curY + 22);
    drawTextBlock(ctx, fr.dislikes || "", dX + 24, curY + 60, halfW - 48, 42, Math.floor((bodyH - 78) / 42), c.ink, "500 22px " + theme.fonts.body);
    curY += bodyH + 24;
  }

  // Contact Bar
  if (fr.showContact) {
    drawGlassBox(ctx, pad, curY, W - pad * 2, contactH, theme, { strong: true, accentBorder: true });
    ctx.fillStyle = c.accent;
    ctx.font = "800 15px " + theme.fonts.mono;
    ctx.fillText("CONTACT // 扩列方式", pad + 26, curY + 20);
    drawSingleLine(ctx, fr.contact || "", pad + 26, curY + 54, W - pad * 2 - 52, c.ink, "700 24px " + theme.fonts.body);
  }

  // Footer
  drawSingleLine(ctx, "FRIEND CARD // " + theme.enName, W - pad, H - 52, 420, c.inkMuted, "600 14px " + theme.fonts.mono, "right");
}

// ============================================================
// MODE 3: COMMISSION SHEET (画师约稿价目表 — Studio Showcase Poster)
// ============================================================
async function renderCommissionMode(ctx, W, H, state, theme) {
  const cm = state.commission;
  const c = theme.colors;
  const pad = 50;
  const tiers = (cm.tiers || []).slice(0, 6);
  const thumbs = await Promise.all(tiers.map((t) => loadImage(t.thumb)));

  // Background
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);
  // Subtle glow accent at top
  const topGlow = ctx.createRadialGradient(W * 0.5, 0, 20, W * 0.5, 100, 760);
  const acRgb = hexToRgb(c.accent);
  topGlow.addColorStop(0, "rgba(" + acRgb.r + "," + acRgb.g + "," + acRgb.b + ",0.16)");
  topGlow.addColorStop(1, "rgba(" + acRgb.r + "," + acRgb.g + "," + acRgb.b + ",0)");
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, W, 420);

  // Ghost typography
  ctx.save();
  ctx.font = "900 112px " + theme.fonts.mono;
  ctx.fillStyle = c.ghostText;
  ctx.textBaseline = "top";
  ctx.fillText("COMMISSION", pad - 6, 16);
  ctx.restore();

  // Header
  drawSingleLine(ctx, "COMMISSION PRICE SHEET // " + theme.enName, pad, 46, 700, c.accent, "700 16px " + theme.fonts.mono);

  const statusMap = {
    OPEN: { text: "● 接稿中 OPEN", bg: "#10B981", fg: "#FFFFFF" },
    WAITLIST: { text: "◐ 排单中 WAITLIST", bg: "#F59E0B", fg: "#111827" },
    CLOSED: { text: "✕ 暂不接稿 CLOSED", bg: "#EF4444", fg: "#FFFFFF" }
  };
  const st = statusMap[cm.status] || statusMap.OPEN;
  ctx.save();
  ctx.font = "800 16px " + theme.fonts.body;
  const stW = ctx.measureText(st.text).width + 32;
  roundRect(ctx, W - pad - stW, 40, stW, 36, 18);
  ctx.fillStyle = st.bg;
  ctx.fill();
  ctx.fillStyle = st.fg;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(st.text, W - pad - stW / 2, 58);
  ctx.restore();

  drawSingleLine(ctx, cm.studioName || "画师约稿价目表", pad, 82, W - pad * 2, c.ink, "900 50px " + theme.fonts.title);
  drawSingleLine(ctx, cm.intro || "", pad, 146, W - pad * 2, c.inkMuted, "600 19px " + theme.fonts.body);

  // Full-Bleed Showcase Tier Cards
  const gridY = 194;
  const cols = 2;
  const rows = Math.max(1, Math.ceil(tiers.length / cols));
  const gapX = 24, gapY = rows <= 2 ? 24 : 18;
  const flowH = 104, noticeH = rows <= 2 ? 212 : 182;
  const gridH = H - gridY - flowH - noticeH - 96;
  const cardW = (W - pad * 2 - gapX) / 2;
  const cardH = (gridH - gapY * (rows - 1)) / rows;

  for (let i = 0; i < tiers.length; i++) {
    const t = tiers[i];
    const col = i % cols, row = Math.floor(i / cols);
    const cx = pad + col * (cardW + gapX);
    const cy = gridY + row * (cardH + gapY);

    drawGlassBox(ctx, cx, cy, cardW, cardH, theme, { accentBorder: true });
    const rad = theme.arch === "street" ? 2 : 12;

    if (rows <= 2) {
      const imgH = Math.round(cardH * 0.69);
      drawImageCover(ctx, thumbs[i], cx + 8, cy + 8, cardW - 16, imgH, { radius: rad, bgFill: c.bg2 });
      drawScrimVertical(ctx, cx + 8, cy + 8 + imgH - 80, cardW - 16, 80, "#0A0C14", [[0, 0], [1, 0.85]]);

      // Turnaround pill on bottom-left of image
      if (t.turnaround) {
        ctx.save();
        ctx.font = "700 13px " + theme.fonts.body;
        const tw = ctx.measureText("工期 " + t.turnaround).width + 20;
        roundRect(ctx, cx + 18, cy + imgH - 30, tw, 26, 13);
        ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("工期 " + t.turnaround, cx + 18 + tw / 2, cy + imgH - 17);
        ctx.restore();
      }
      // Bold price tag on bottom-right of image
      drawSingleLine(ctx, t.price || "", cx + cardW - 20, cy + imgH - 42, 180, c.accent, "900 34px " + theme.fonts.mono, "right", "rgba(0,0,0,0.85)");

      // Tier Name & Description below image
      const infoY = cy + imgH + 22;
      drawSingleLine(ctx, t.name || "未命名档位", cx + 20, infoY, cardW - 40, c.ink, "800 24px " + theme.fonts.body);
      drawTextBlock(ctx, t.desc || "", cx + 20, infoY + 36, cardW - 40, 26, 2, c.inkMuted, "500 16.5px " + theme.fonts.body);
    } else {
      const imgW = Math.round((cardW - 24) * 0.44);
      drawImageCover(ctx, thumbs[i], cx + 10, cy + 10, imgW, cardH - 20, { radius: rad, bgFill: c.bg2 });
      const tx = cx + 10 + imgW + 16, tw = cardW - 26 - imgW - 10;
      drawSingleLine(ctx, t.name || "未命名档位", tx, cy + 16, tw, c.ink, "800 21px " + theme.fonts.body);
      drawSingleLine(ctx, t.price || "", tx, cy + 48, tw, c.accent, "900 28px " + theme.fonts.mono);
      if (t.turnaround) drawSingleLine(ctx, "工期 " + t.turnaround, tx, cy + 84, tw, c.inkMuted, "600 14px " + theme.fonts.body);
      drawTextBlock(ctx, t.desc || "", tx, cy + 108, tw, 24, 3, c.inkMuted, "500 15px " + theme.fonts.body);
    }
  }

  // Workflow Process Bar
  const flowY = gridY + gridH + 22;
  drawGlassBox(ctx, pad, flowY, W - pad * 2, flowH, theme, { strong: true, accentBorder: true });
  ctx.fillStyle = c.accent;
  ctx.font = "800 14px " + theme.fonts.mono;
  ctx.textBaseline = "top";
  ctx.fillText("WORKFLOW // 约稿流程", pad + 22, flowY + 14);

  const steps = String(cm.steps || "沟通需求 → 付定金排单 → 草稿确认 → 成图付尾款")
    .split(/→|->|＞|>/).map((s) => s.trim()).filter(Boolean).slice(0, 5);
  if (steps.length) {
    const innerW = W - pad * 2 - 44;
    const stepW = innerW / steps.length;
    for (let i = 0; i < steps.length; i++) {
      const sx = pad + 22 + i * stepW, sy = flowY + 50;
      roundRect(ctx, sx, sy, 28, 28, 14);
      ctx.fillStyle = c.accent;
      ctx.fill();
      ctx.fillStyle = theme.isDark ? "#0B0E14" : "#FFFFFF";
      ctx.font = "800 13px " + theme.fonts.mono;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("0" + (i + 1), sx + 14, sy + 14.5);
      ctx.textAlign = "left";
      drawSingleLine(ctx, steps[i], sx + 36, sy + 4, stepW - 62, c.ink, "700 18px " + theme.fonts.body);
      if (i < steps.length - 1) {
        ctx.fillStyle = c.inkMuted;
        ctx.font = "700 18px " + theme.fonts.body;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("→", sx + stepW - 22, sy + 14);
        ctx.textAlign = "left";
      }
    }
  }

  // Terms Footer
  const noticeY = flowY + flowH + 20;
  drawGlassBox(ctx, pad, noticeY, W - pad * 2, noticeH, theme, { strong: true });
  ctx.fillStyle = c.accent;
  ctx.font = "800 14px " + theme.fonts.mono;
  ctx.textBaseline = "top";
  ctx.fillText("TERMS & COMMERCIAL // 约稿须知与商用说明", pad + 22, noticeY + 16);
  drawTextBlock(ctx, cm.notice || "", pad + 22, noticeY + 46, W - pad * 2 - 44, 34, Math.floor((noticeH - 58) / 34), c.ink, "500 18.5px " + theme.fonts.body);

  // Footer
  drawSingleLine(ctx, "COMMISSION SHEET // " + theme.badge, W - pad, H - 46, 360, c.inkMuted, "600 14px " + theme.fonts.mono, "right");
}

// ============================================================
// MAIN ENTRYPOINT
// ============================================================
async function renderCard(canvas, state, scale) {
  const s = scale || 1;
  const { w, h } = getCanvasBaseSize(state);
  canvas.width = Math.round(w * s);
  canvas.height = Math.round(h * s);
  const ctx = canvas.getContext("2d");
  ctx.save();
  ctx.scale(s, s);

  const theme = getThemeById(state.theme);
  if (state.mode === "oc") {
    await renderOCMode(ctx, w, h, state, theme);
  } else if (state.mode === "friend") {
    await renderFriendMode(ctx, w, h, state, theme);
  } else {
    await renderCommissionMode(ctx, w, h, state, theme);
  }
  ctx.restore();
}
