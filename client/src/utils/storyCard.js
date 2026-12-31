const WIDTH = 1080;
const HEIGHT = 1920;

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const paragraphs = String(text || "").split(/\r?\n/);
  const lines = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push("");
      continue;
    }
    const words = para.split(/\s+/);
    let current = "";

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
        continue;
      }
      if (current) {
        lines.push(current);
        current = "";
      }
      // Break overly long unbroken tokens character by character
      if (ctx.measureText(word).width > maxWidth) {
        let chunk = "";
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width <= maxWidth) {
            chunk += ch;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
    if (current) lines.push(current);
  }

  return lines.length > 0 ? lines : [""];
}

function drawFloatingEnvelope(ctx, x, y, w, h, angleDeg, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((angleDeg * Math.PI) / 180);
  ctx.globalAlpha = alpha;

  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 10);
  ctx.fillStyle = "#e8e2d4";
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-w / 2, -h / 2);
  ctx.lineTo(w / 2, -h / 2);
  ctx.lineTo(0, h * 0.1);
  ctx.closePath();
  ctx.fillStyle = "#cfc6ae";
  ctx.fill();

  ctx.restore();
}

function drawWaxSeal(ctx, cx, cy, radius) {
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  const grad = ctx.createRadialGradient(
    cx - radius * 0.3,
    cy - radius * 0.3,
    radius * 0.12,
    cx,
    cy,
    radius
  );
  grad.addColorStop(0, "#d94a4a");
  grad.addColorStop(1, "#7f1d1d");
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = 8;
  ctx.strokeStyle = "#fffdf7";
  ctx.stroke();

  ctx.shadowColor = "transparent";
  ctx.fillStyle = "#ffd9d9";
  ctx.font = `700 ${Math.round(radius * 0.92)}px "Inter", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("♥", cx, cy + 3);
  ctx.restore();
}

async function ensureFonts() {
  if (typeof document === "undefined" || !document.fonts) return;
  try {
    await Promise.allSettled([
      document.fonts.load('700 92px "Dancing Script"'),
      document.fonts.load('500 44px "Inter"'),
      document.fonts.load('600 32px "Inter"'),
    ]);
  } catch {
    // Proceed with fallback fonts if font loading fails
  }
}

export async function renderStoryBlob({
  text,
  sticker = "💌",
  shareUrl = "",
  eyebrow = "SECRET MESSAGE FOR ME",
  caption = "",
  footerText = "Say it without saying who.",
  showFooterUrl = true,
}) {
  await ensureFonts();

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");

  // Warm wine radial background
  const bg = ctx.createRadialGradient(WIDTH * 0.5, HEIGHT * 0.65, 60, WIDTH * 0.5, HEIGHT * 0.5, HEIGHT * 0.72);
  bg.addColorStop(0, "#4a2430");
  bg.addColorStop(1, "#170b10");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Subtle decorative background envelopes
  drawFloatingEnvelope(ctx, 130, 290, 110, 74, -18, 0.14);
  drawFloatingEnvelope(ctx, 940, 220, 96, 64, 22, 0.12);
  drawFloatingEnvelope(ctx, 140, 1520, 120, 80, 14, 0.12);
  drawFloatingEnvelope(ctx, 950, 1610, 108, 72, -20, 0.14);
  drawFloatingEnvelope(ctx, 980, 960, 86, 58, 28, 0.08);
  drawFloatingEnvelope(ctx, 90, 1040, 92, 62, -24, 0.08);

  // Brand heading
  ctx.fillStyle = "#f5efe0";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '700 96px "Dancing Script", Georgia, serif';
  ctx.fillText("AnonMes", WIDTH / 2, 235);

  ctx.fillStyle = "#d8c8bb";
  ctx.font = '600 28px "Inter", system-ui, sans-serif';
  ctx.fillText(eyebrow, WIDTH / 2, 315);

  // Card dimensions & typography auto-fit
  const cardX = 96;
  const cardW = WIDTH - cardX * 2;
  const innerPadX = 68;
  const textMaxW = cardW - innerPadX * 2;
  const maxCardH = 1040;
  const minCardH = 480;
  const topHeaderSpace = 112;
  const stickerAreaH = 152;
  const bottomPad = 48;

  const trimmedText = String(text || "").trim();
  const captionH = caption ? 72 : 0;
  const candidates = trimmedText.length <= 24 ? [72, 60, 52, 44] : trimmedText.length <= 90 ? [54, 46, 40, 36] : [42, 38, 34, 30, 26];

  let fontSize = candidates[candidates.length - 1];
  let lineHeight = Math.round(fontSize * 1.48);
  let lines = [];

  for (const size of candidates) {
    fontSize = size;
    lineHeight = Math.round(size * 1.48);
    ctx.font = `500 ${fontSize}px "Inter", system-ui, sans-serif`;
    lines = wrapText(ctx, trimmedText, textMaxW);
    const neededH = topHeaderSpace + lines.length * lineHeight + captionH + stickerAreaH + bottomPad;
    if (neededH <= maxCardH) break;
  }

  const maxLines = Math.max(1, Math.floor((maxCardH - topHeaderSpace - captionH - stickerAreaH - bottomPad) / lineHeight));
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/\s+\S*$/, "")}…`;
  }

  const contentH = topHeaderSpace + lines.length * lineHeight + captionH + stickerAreaH + bottomPad;
  const cardH = Math.max(minCardH, Math.min(maxCardH, contentH));
  const cardY = Math.round(HEIGHT / 2 - cardH / 2 + 20);

  // Cream ruled-paper card with shadow
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 26;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fillStyle = "#fffdf7";
  ctx.fill();
  ctx.restore();

  // Clip ruled lines inside card
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.clip();
  ctx.fillStyle = "#fffdf7";
  ctx.fillRect(cardX, cardY, cardW, cardH);

  ctx.strokeStyle = "#dbe3ee";
  ctx.lineWidth = 2;
  const ruleStep = 56;
  for (let y = cardY + ruleStep; y < cardY + cardH; y += ruleStep) {
    ctx.beginPath();
    ctx.moveTo(cardX, y);
    ctx.lineTo(cardX + cardW, y);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle card border
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.strokeStyle = "rgba(207, 198, 174, 0.7)";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Overlapping top wax heart seal
  drawWaxSeal(ctx, WIDTH / 2, cardY, 64);

  // Message text centered nicely vertically when short
  const textBlockH = lines.length * lineHeight;
  const availableTextH = cardH - topHeaderSpace - stickerAreaH - bottomPad;
  const startY = cardY + topHeaderSpace + Math.max(0, (availableTextH - (textBlockH + captionH)) / 2);

  ctx.fillStyle = "#3b1f28";
  ctx.font = `500 ${fontSize}px "Inter", system-ui, sans-serif`;
  ctx.textAlign = caption || (trimmedText.length <= 60 && lines.length <= 2) ? "center" : "left";
  ctx.textBaseline = "top";
  const textX = ctx.textAlign === "center" ? WIDTH / 2 : cardX + innerPadX;

  lines.forEach((line, idx) => {
    ctx.fillText(line, textX, startY + idx * lineHeight);
  });

  if (caption) {
    let captionSize = 28;
    ctx.font = `600 ${captionSize}px "Inter", system-ui, sans-serif`;
    while (captionSize > 18 && ctx.measureText(caption).width > textMaxW) {
      captionSize -= 2;
      ctx.font = `600 ${captionSize}px "Inter", system-ui, sans-serif`;
    }
    ctx.fillStyle = "#7f1d1d";
    ctx.textAlign = "center";
    ctx.fillText(caption, WIDTH / 2, startY + textBlockH + 26);
  }

  // Tilted emoji sticker
  ctx.save();
  ctx.translate(cardX + cardW - innerPadX - 46, cardY + cardH - bottomPad - 58);
  ctx.rotate((-8 * Math.PI) / 180);
  ctx.font = '112px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(sticker || "💌", 0, 0);
  ctx.restore();

  // Footer CTA
  const footerY = Math.min(HEIGHT - 190, cardY + cardH + 130);
  ctx.fillStyle = "#f5efe0";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '600 32px "Inter", system-ui, sans-serif';
  ctx.fillText(footerText, WIDTH / 2, footerY);

  if (showFooterUrl && shareUrl) {
    const displayUrl = shareUrl.replace(/^https?:\/\//, "");
    ctx.font = '500 26px "Inter", system-ui, sans-serif';
    const pillW = Math.min(WIDTH - 140, Math.max(360, ctx.measureText(displayUrl).width + 88));
    const pillH = 66;
    const pillX = (WIDTH - pillW) / 2;
    const pillY = footerY + 46;

    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 999);
    ctx.fillStyle = "rgba(245, 239, 224, 0.14)";
    ctx.fill();
    ctx.strokeStyle = "rgba(245, 239, 224, 0.35)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#f5efe0";
    ctx.fillText(displayUrl, WIDTH / 2, pillY + pillH / 2 + 1);
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Could not generate story image."));
      },
      "image/png",
      0.95
    );
  });
}

export function triggerDownload(blob, filename = "anonmes-story.png") {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
