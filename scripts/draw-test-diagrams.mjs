// Draws the 9 test diagrams (start, final, mistake for each test) as SVG
// into assets/tests/<test>/. One shared style keeps them consistent:
// dark limbs, light outlined torso, far-side limbs in grey, yellow tape or
// ruler, green labels for key points and red with an X for mistakes.
//
// Run: npm run draw:diagrams   (overwrites the .svg files)

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const W = 400, H = 300;

const C = {
  ink: "#334155", far: "#9aa6b6", body: "#e2e8f0", good: "#15803d", bad: "#dc2626",
  note: "#475569", tape: "#facc15", tapeEdge: "#a16207", wall: "#e5e7eb", wallEdge: "#9ca3af",
  floor: "#94a3b8", ground: "#f1f5f9", box: "#d6c4a8", boxEdge: "#8b7355",
};
const LIMB = 12;
const FONT = 'font-family="system-ui, -apple-system, Segoe UI, Roboto, sans-serif"';

// ---------- geometry ----------
const r1 = (n) => Math.round(n * 10) / 10;
const pts = (list) => list.map(([x, y]) => `${r1(x)},${r1(y)}`).join(" ");

/** Joint (knee or elbow) between a and b, given the two segment lengths. side = +1 or -1 picks the bend. */
function joint(a, b, l1, l2, side) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(l1 * l1 - along * along, 0));
  const ux = dx / Math.hypot(dx, dy), uy = dy / Math.hypot(dx, dy);
  return [a[0] + ux * along - side * uy * h, a[1] + uy * along + side * ux * h];
}

// ---------- drawing pieces ----------
const limb = (list, color = C.ink, w = LIMB) =>
  `<polyline points="${pts(list)}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** Side-view torso: a light capsule with a dark outline. */
const torso = (hip, shoulder) =>
  limb([hip, shoulder], C.ink, 30) + limb([hip, shoulder], C.body, 22);

const head = ([x, y], r = 16, color = C.ink) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="${color}"/>`;

/** Foot drawn ankle -> heel -> toe. */
const foot = (ankle, heel, toe, color = C.ink) => limb([ankle, heel, toe], color, 10);

function label({ lines, x, y, to, tone = "good", anchor = "start", from }) {
  const color = C[tone];
  const lh = 17;
  const text = `<text x="${x}" y="${y}" fill="${color}" font-size="14.5" font-weight="650" text-anchor="${anchor}" ${FONT} stroke="#fff" stroke-width="4" stroke-linejoin="round" paint-order="stroke">` +
    lines.map((l, i) => `<tspan x="${x}" dy="${i ? lh : 0}">${l}</tspan>`).join("") + "</text>";
  if (!to) return text;
  const start = from ?? [anchor === "end" ? x + 4 : x - 4, y - 5];
  return `<line x1="${r1(start[0])}" y1="${r1(start[1])}" x2="${r1(to[0])}" y2="${r1(to[1])}" stroke="${color}" stroke-width="2"/>` +
    `<circle cx="${r1(to[0])}" cy="${r1(to[1])}" r="4.5" fill="${color}" stroke="#fff" stroke-width="1.5"/>` + text;
}

/** Corner badge: green tick for the correct final position, red X for a mistake. */
function badge(kind) {
  const [cx, cy] = [376, 24];
  const mark = kind === "good"
    ? `<polyline points="${cx - 8},${cy} ${cx - 2},${cy + 6} ${cx + 9},${cy - 6}" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`
    : `<path d="M${cx - 7} ${cy - 7}L${cx + 7} ${cy + 7}M${cx + 7} ${cy - 7}L${cx - 7} ${cy + 7}" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`;
  return `<circle cx="${cx}" cy="${cy}" r="17" fill="${kind === "good" ? C.good : C.bad}"/>` + mark;
}

/** A red X drawn on the body at the fault. */
const redX = ([x, y], s = 10) =>
  `<path d="M${x - s} ${y - s}L${x + s} ${y + s}M${x + s} ${y - s}L${x - s} ${y + s}" stroke="#fff" stroke-width="9" stroke-linecap="round"/>` +
  `<path d="M${x - s} ${y - s}L${x + s} ${y + s}M${x + s} ${y - s}L${x - s} ${y + s}" stroke="${C.bad}" stroke-width="5" stroke-linecap="round"/>`;

/** Horizontal tape or ruler. zero = x of the 0 mark; step = units per 5 cm; dir = +1 counts rightwards. */
function scaleStrip({ x0, x1, y, h = 7, zero, step, dir, numbers }) {
  let s = `<rect x="${x0}" y="${y}" width="${x1 - x0}" height="${h}" fill="${C.tape}" stroke="${C.tapeEdge}" stroke-width="1"/>`;
  for (let i = -20; i <= 40; i++) {
    const x = zero + dir * i * step;
    if (x < x0 + 0.5 || x > x1 - 0.5) continue;
    const big = i % 2 === 0;
    s += `<line x1="${r1(x)}" y1="${y}" x2="${r1(x)}" y2="${y + (big ? h : h * 0.55)}" stroke="${C.tapeEdge}" stroke-width="1"/>`;
  }
  for (const [value, text] of numbers) {
    const x = zero + dir * (value / 5) * step;
    s += `<text x="${r1(x)}" y="${y + h + 11}" font-size="10" font-weight="600" fill="${C.tapeEdge}" text-anchor="middle" ${FONT}>${text}</text>`;
  }
  return s;
}

/** Dimension line with arrow heads between x1 and x2 at height y. */
function dimension(x1, x2, y, color) {
  const a = 4;
  return `<g stroke="${color}" stroke-width="2" fill="none" stroke-linecap="round">` +
    `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}"/>` +
    `<line x1="${x1}" y1="${y - 6}" x2="${x1}" y2="${y + 6}"/><line x1="${x2}" y1="${y - 6}" x2="${x2}" y2="${y + 6}"/>` +
    `<polyline points="${x1 + a},${y - a} ${x1},${y} ${x1 + a},${y + a}"/><polyline points="${x2 - a},${y - a} ${x2},${y} ${x2 - a},${y + a}"/></g>`;
}

function svg(title, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t">` +
    `<title id="t">${title}</title><rect width="${W}" height="${H}" fill="#fff"/>${body}</svg>\n`;
}

// ---------- knee-to-wall (side view, facing the wall on the right) ----------
// Scale about 1.4 units per cm. The tape uses the same scale.
const K = { floor: 258, wall: 318, cm: 1.4, shin: 60, thigh: 63, trunk: 70, upper: 42, fore: 50 };

function kneeScene({ toeCm, heelUp = 0, lunge }) {
  const Y = K.floor, X = K.wall;
  const toe = [X - toeCm * K.cm, Y - 4];
  const heel = [toe[0] - 36 + heelUp * 0.3, Y - 4 - heelUp];
  const ankle = [heel[0] + 8, heel[1] - 11];
  let kneeP, hip;
  if (lunge) {
    // Knee touches the wall: knee centre half a limb width from the wall face.
    const kx = X - LIMB / 2 - 1;
    kneeP = [kx, ankle[1] - Math.sqrt(K.shin ** 2 - (kx - ankle[0]) ** 2)];
    hip = [kneeP[0] - 40, kneeP[1] - 48];
  } else {
    hip = [ankle[0] + 2, Y - 118];
    kneeP = joint(hip, ankle, K.thigh, K.shin, -1);
  }
  const lean = lunge ? 0.32 : 0.05;
  const shoulder = [hip[0] + K.trunk * Math.sin(lean), hip[1] - K.trunk * Math.cos(lean)];
  const headC = [shoulder[0] + 25 * Math.sin(lean) + 3, shoulder[1] - 25 * Math.cos(lean)];
  // Back foot: far side, grey, heel down.
  const backAnkle = lunge ? [hip[0] - 80, Y - 11] : [hip[0] - 44, Y - 11];
  const backKnee = joint(hip, backAnkle, K.thigh, K.shin, -1);
  const hand = [X - 3, shoulder[1] + 26];
  const elbow = joint(shoulder, hand, K.upper, K.fore, 1);
  const farHand = [X - 3, shoulder[1] + 18];
  const farElbow = joint(shoulder, farHand, K.upper, K.fore, 1);
  return { Y, X, toe, heel, ankle, kneeP, hip, shoulder, headC, backAnkle, backKnee, hand, elbow, farHand, farElbow };
}

function kneeDiagram(p, { legColor = C.ink, extra = "" } = {}) {
  const { Y, X } = p;
  return [
    `<rect x="0" y="${Y}" width="${W}" height="${H - Y}" fill="${C.ground}"/>`,
    `<line x1="0" y1="${Y}" x2="${W}" y2="${Y}" stroke="${C.floor}" stroke-width="2"/>`,
    `<rect x="${X}" y="8" width="18" height="${Y - 8}" fill="${C.wall}" stroke="${C.wallEdge}" stroke-width="2"/>`,
    scaleStrip({ x0: 150, x1: X, y: Y + 2, zero: X, step: 5 * K.cm, dir: -1, numbers: [[0, "0"], [20, "20"], [40, "40"], [60, "60"]] }),
    // far side
    limb([p.shoulder, p.farElbow, p.farHand], C.far),
    limb([p.hip, p.backKnee, p.backAnkle], C.far),
    foot(p.backAnkle, [p.backAnkle[0] - 8, Y - 4], [p.backAnkle[0] + 28, Y - 4], C.far),
    torso(p.hip, p.shoulder),
    head(p.headC),
    // near side
    limb([p.hip, p.kneeP, p.ankle], legColor),
    foot(p.ankle, p.heel, p.toe, legColor),
    limb([p.shoulder, p.elbow, p.hand]),
    extra,
  ].join("");
}

function kneeStart() {
  const p = kneeScene({ toeCm: 10, lunge: false });
  return svg("Knee-to-wall start position, side view", kneeDiagram(p) +
    dimension(p.toe[0], p.X, p.Y + 34, C.good) + `<text x="${p.X + 22}" y="${p.Y + 39}" font-size="13" font-weight="700" fill="${C.good}" ${FONT}>10 cm</text>` +
    label({ lines: ["Barefoot, big toe", "10 cm from the wall"], x: 14, y: 236, to: [p.toe[0] + 6, p.Y + 34], from: [160, 248] }) +
    label({ lines: ["Two fingers of", "each hand on", "the wall"], x: 14, y: 40, to: p.hand, from: [130, 58] }) +
    label({ lines: ["Tape on the floor,", "0 at the wall"], x: 14, y: 150, tone: "note", to: [200, p.Y + 4], from: [100, 170] }));
}

function kneeFinal() {
  const p = kneeScene({ toeCm: 12, lunge: true });
  return svg("Knee-to-wall final position, side view", kneeDiagram(p) + badge("good") +
    dimension(p.toe[0], p.X, p.Y + 34, C.good) +
    label({ lines: ["Knee just touches", "the wall, over the", "2nd toe"], x: 14, y: 40, to: [p.X - 1, p.kneeP[1]], from: [150, 58] }) +
    label({ lines: ["Heel stays down"], x: 14, y: 180, to: [p.heel[0], p.heel[1] + 1], from: [120, 175] }) +
    label({ lines: ["Score: big toe", "to wall"], x: 14, y: 236, to: [p.toe[0] + 8, p.Y + 34], from: [118, 248] }));
}

function kneeMistake() {
  const p = kneeScene({ toeCm: 12, heelUp: 18, lunge: true });
  const gap = `<line x1="${r1(p.heel[0])}" y1="${r1(p.heel[1] + 7)}" x2="${r1(p.heel[0])}" y2="${p.Y - 1}" stroke="${C.bad}" stroke-width="2" stroke-dasharray="3 3"/>`;
  return svg("Knee-to-wall mistake: heel lifts off the floor, side view",
    kneeDiagram(p, { legColor: C.bad, extra: gap + redX([p.heel[0] - 2, p.heel[1] - 2], 8) }) + badge("bad") +
    label({ lines: ["✗ Heel lifts off", "the floor"], x: 14, y: 180, tone: "bad", to: [p.heel[0] - 10, p.heel[1] + 4], from: [130, 175] }) +
    label({ lines: ["Score doesn’t count.", "Move the foot closer", "and try again."], x: 14, y: 40, tone: "bad" }));
}

// ---------- sit-and-reach (side view, facing the box on the right) ----------
const S = { floor: 258, box: 232, boxTop: 212, thigh: 63, shin: 60, trunk: 70, arm: 92 };

function sitScene({ lean, bend = 0 }) {
  const Y = S.floor;
  const ankle = [S.box - 12, Y - 10];
  const hip = [92 + bend * 0.55, Y - 10];
  const kneeP = bend ? joint(hip, ankle, S.thigh, S.shin, -1) : [hip[0] + (ankle[0] - hip[0]) * 0.51, Y - 10];
  const shoulder = [hip[0] + S.trunk * Math.cos(lean), hip[1] - S.trunk * Math.sin(lean)];
  const reachY = S.boxTop - 8;
  const dy = reachY - shoulder[1];
  const tip = lean > 1.2
    ? [shoulder[0] + S.arm * 0.96, shoulder[1] + 8]
    : [shoulder[0] + Math.sqrt(S.arm ** 2 - dy ** 2), reachY];
  const dir = [Math.cos(lean), -Math.sin(lean)];
  const headC = [shoulder[0] + dir[0] * 21 + (lean > 1.2 ? 2 : 6), shoulder[1] + dir[1] * 21 - (lean > 1.2 ? 0 : 6)];
  const farFoot = [hip[0] + 64, Y - 9];
  const farKnee = joint(hip, farFoot, S.thigh, S.shin, -1);
  return { Y, ankle, hip, kneeP, shoulder, tip, headC, farFoot, farKnee };
}

function sitDiagram(p, { legColor = C.ink, extra = "" } = {}) {
  const { Y } = p;
  const heel = [S.box - 6, Y - 4];
  const toe = [S.box - 3, Y - 38];
  return [
    `<rect x="0" y="${Y}" width="${W}" height="${H - Y}" fill="${C.ground}"/>`,
    `<line x1="0" y1="${Y}" x2="${W}" y2="${Y}" stroke="${C.floor}" stroke-width="2"/>`,
    `<rect x="${S.box}" y="${S.boxTop}" width="110" height="${Y - S.boxTop}" fill="${C.box}" stroke="${C.boxEdge}" stroke-width="2"/>`,
    scaleStrip({ x0: S.box - 42, x1: S.box + 110, y: S.boxTop - 7, zero: S.box, step: 7, dir: 1, numbers: [] }),
    `<text x="${S.box}" y="${S.boxTop + 14}" font-size="11" font-weight="700" fill="${C.tapeEdge}" text-anchor="middle" ${FONT}>0</text>`,
    `<text x="${S.box - 22}" y="${S.boxTop - 11}" font-size="12" font-weight="700" fill="${C.tapeEdge}" text-anchor="middle" ${FONT}>−</text>`,
    `<text x="${S.box + 22}" y="${S.boxTop - 11}" font-size="12" font-weight="700" fill="${C.tapeEdge}" text-anchor="middle" ${FONT}>+</text>`,
    // far side: bent leg, foot flat
    limb([p.hip, p.farKnee, p.farFoot], C.far),
    foot(p.farFoot, [p.farFoot[0] - 6, Y - 4], [p.farFoot[0] + 24, Y - 4], C.far),
    torso(p.hip, p.shoulder),
    head(p.headC),
    // near side: straight leg, sole flat against the box
    limb([p.hip, p.kneeP, p.ankle], legColor),
    foot(p.ankle, heel, toe, legColor),
    limb([p.shoulder, p.tip]),
    extra,
  ].join("");
}

function sitStart() {
  const p = sitScene({ lean: 1.5 });
  return svg("Sit-and-reach start position, side view", sitDiagram(p) +
    label({ lines: ["Shoes off. Sole flat against the box"], x: 120, y: 286, to: [S.box - 3, S.floor - 22], from: [200, 274] }) +
    label({ lines: ["Other knee bent,", "foot flat"], x: 14, y: 40, to: p.farKnee, from: [80, 58] }) +
    label({ lines: ["Ruler on the box,", "0 at your foot"], x: 248, y: 120, tone: "note", to: [S.box, S.boxTop - 4], from: [262, 138] }));
}

function sitFinal() {
  const p = sitScene({ lean: 0.6 });
  return svg("Sit-and-reach final position, side view", sitDiagram(p) + badge("good") +
    label({ lines: ["Straight knee stays straight"], x: 14, y: 286, to: p.kneeP, from: [120, 274] }) +
    label({ lines: ["Hands stacked,", "slow reach"], x: 14, y: 40, to: p.tip, from: [110, 56] }) +
    label({ lines: ["Read fingertips:", "+ past your foot", "− short of it"], x: 248, y: 40, tone: "note", to: [p.tip[0], S.boxTop - 7], from: [268, 90] }));
}

function sitMistake() {
  const p = sitScene({ lean: 1.0, bend: 34 });
  return svg("Sit-and-reach mistake: the straight knee bends, side view",
    sitDiagram(p, { legColor: C.bad, extra: redX([p.kneeP[0], p.kneeP[1] - 2], 8) }) + badge("bad") +
    label({ lines: ["✗ Knee bends"], x: 14, y: 286, tone: "bad", to: [p.kneeP[0] - 4, p.kneeP[1] + 8], from: [104, 274] }) +
    label({ lines: ["The reach looks", "better than it is.", "Keep the knee flat."], x: 14, y: 40, tone: "bad" }));
}

// ---------- back scratch (view from behind) ----------
// Scale about 2 units per cm. Viewed from behind, the person's right arm is on our right.
const B = { upper: 60, fore: 56, hand: 26 };
const shoulders = { L: [160, 104], R: [240, 104] };

function backBody({ topTip, lowTip, armColor = C.ink, tilt = 0, extra = "" }) {
  // Over-the-shoulder arm: elbow up beside the head, hand down the spine.
  const RS = shoulders.R;
  const topWrist = [topTip[0] + 6, topTip[1] - B.hand];
  const RE = joint(RS, topWrist, B.upper, B.fore, 1);
  // From-below arm: elbow out to the side, hand up the spine.
  const LS = shoulders.L;
  const lowWrist = [lowTip[0] - 5, lowTip[1] + B.hand];
  const LE = joint(LS, lowWrist, B.upper, B.fore, 1);
  const body = [
    `<rect x="0" y="282" width="${W}" height="18" fill="${C.ground}"/>`,
    `<g transform="rotate(${tilt} 200 230)">`,
    limb([[182, 215], [178, 300]], C.ink, 26), limb([[218, 215], [222, 300]], C.ink, 26),
    `<path d="M150 98 Q200 88 250 98 L240 160 Q236 200 236 222 L164 222 Q164 200 160 160 Z" fill="${C.body}" stroke="${C.ink}" stroke-width="4" stroke-linejoin="round"/>`,
    `<line x1="200" y1="106" x2="200" y2="214" stroke="${C.wallEdge}" stroke-width="2" stroke-dasharray="4 5"/>`,
    limb([[200, 76], [200, 94]], C.ink, 16),
    head([200, 56], 24),
    limb([RS, RE, topWrist], armColor), limb([topWrist, topTip], armColor, 9),
    limb([LS, LE, lowWrist], armColor), limb([lowWrist, lowTip], armColor, 9),
    extra,
    "</g>",
  ];
  return body.join("");
}

/** Vertical ruler held by the helper, beside the middle fingers. */
function vRuler(x, y0, y1) {
  let s = `<rect x="${x}" y="${y0}" width="9" height="${y1 - y0}" fill="${C.tape}" stroke="${C.tapeEdge}" stroke-width="1"/>`;
  for (let y = y0 + 4; y < y1; y += 4) s += `<line x1="${x}" y1="${y}" x2="${x + ((y - y0 - 4) % 20 === 0 ? 9 : 5)}" y2="${y}" stroke="${C.tapeEdge}" stroke-width="1"/>`;
  return s;
}

function backStart() {
  const topTip = [204, 110], lowTip = [195, 180];
  return svg("Back scratch start position, view from behind", backBody({ topTip, lowTip }) +
    label({ lines: ["One hand over the", "shoulder, palm on", "your back"], x: 262, y: 40, to: [topTip[0] + 2, topTip[1] - 14], from: [258, 70] }) +
    label({ lines: ["Other hand up", "from below,", "palm out"], x: 14, y: 196, to: [lowTip[0] - 2, lowTip[1] + 12], from: [104, 214] }));
}

function backFinal() {
  const topTip = [203, 128], lowTip = [197, 146];
  return svg("Back scratch final position, view from behind",
    backBody({ topTip, lowTip, extra: vRuler(212, 120, 156) }) + badge("good") +
    `<line x1="200" y1="${topTip[1]}" x2="212" y2="${topTip[1]}" stroke="${C.good}" stroke-width="2"/><line x1="200" y1="${lowTip[1]}" x2="212" y2="${lowTip[1]}" stroke="${C.good}" stroke-width="2"/>` +
    label({ lines: ["Middle fingers", "reach toward", "each other"], x: 14, y: 40, to: [topTip[0] - 2, topTip[1] + 2], from: [110, 75] }) +
    label({ lines: ["Helper measures", "the gap: + overlap,", "− gap, 0 touching"], x: 262, y: 186, tone: "note", to: [221, 140], from: [262, 182] }));
}

function backMistake() {
  const topTip = [202, 134], lowTip = [198, 140];
  const strain = `<path d="M256 70 l8 -6 l-2 10 l9 -5 M136 160 l-9 2 l7 6 l-9 3" fill="none" stroke="${C.bad}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  return svg("Back scratch mistake: forcing the hands together, view from behind",
    backBody({ topTip, lowTip, armColor: C.bad, tilt: -7, extra: strain + redX([200, 137], 9) }) + badge("bad") +
    label({ lines: ["✗ Forcing the", "hands together:", "back arches,", "shoulder hikes"], x: 14, y: 40, tone: "bad" }) +
    label({ lines: ["Stop at a comfortable", "stretch. Stop if it", "hurts."], x: 392, y: 236, tone: "bad", anchor: "end" }));
}

const files = {
  "knee-to-wall/start.svg": kneeStart(),
  "knee-to-wall/final.svg": kneeFinal(),
  "knee-to-wall/mistake-heel-lift.svg": kneeMistake(),
  "sit-and-reach/start.svg": sitStart(),
  "sit-and-reach/final.svg": sitFinal(),
  "sit-and-reach/mistake-knee-bend.svg": sitMistake(),
  "back-scratch/start.svg": backStart(),
  "back-scratch/final.svg": backFinal(),
  "back-scratch/mistake-forcing.svg": backMistake(),
};

for (const [name, content] of Object.entries(files)) {
  const path = join(ROOT, "assets/tests", name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  console.log(`wrote assets/tests/${name} (${(content.length / 1024).toFixed(1)} KB)`);
}
