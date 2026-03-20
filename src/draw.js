/**
 * draw.js — Shared canvas drawing utilities.
 * Imported by screen modules to avoid copy-paste of common primitives.
 */

/** Draw a rounded rectangle path (call fill/stroke after). */
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** Fill the full canvas with a dark semi-transparent overlay. */
export function overlay(ctx, W, H, alpha = 0.88) {
  ctx.fillStyle = `rgba(5,8,16,${alpha})`;
  ctx.fillRect(0, 0, W, H);
}

/** Draw a filled+stroked panel rectangle with rounded corners. */
export function panel(ctx, x, y, w, h, borderColor = '#4a5568', fillAlpha = 0.92) {
  ctx.fillStyle = `rgba(10,15,30,${fillAlpha})`;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth   = 1.5;
  ctx.stroke();
}
