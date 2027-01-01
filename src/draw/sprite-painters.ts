/**
 * What every sprite looks like. Each function paints one with its feet at the origin, in map
 * units, where up is negative y. Most are drawn from back to front.
 */
import { TAU } from '../core/utils.ts';
import { drawBarrel, drawEyes, drawPrism, shadeColor, type SpriteContext } from './blocks.ts';
import { HERO_PAINTERS } from './hero-painters.ts';

/** Lines along both visible sides of a hull that gets wider towards the top. */
function paintPlanks(context: SpriteContext, halfWidth: number, topHalfWidth: number) {
  context.strokeStyle = '#463327';
  context.lineWidth = 1.6;
  for (const share of [0.25, 0.5, 0.75]) {
    const reach = halfWidth + (topHalfWidth - halfWidth) * share;
    const y = -30 * share;
    context.beginPath();
    context.moveTo(-reach, y);
    context.lineTo(0, y + reach * 0.5);
    context.lineTo(reach, y);
    context.stroke();
  }
}

/** A striped tower with snow on its steps. Only the color of its lamp tells whether it burns. */
function paintLighthouse(context: SpriteContext, lampColor: string, glassColor: string) {
  drawPrism(context, 0, 5, 27, 8, '#e6f2f9', 0.9);
  drawPrism(context, 0, 0, 21, 24, '#8d98a6', 0.92);
  drawPrism(context, 0, -23, 18.5, 24, '#b04a3c', 0.92);
  drawPrism(context, 0, -46, 16.5, 24, '#d9dfe6', 0.92);
  drawPrism(context, 0, -69, 14.5, 22, '#b04a3c', 0.92);
  drawPrism(context, 0, -90, 18, 4, '#4b5563');
  drawPrism(context, 0, -94, 11, 20, lampColor, 0.95);
  drawPrism(context, 0, -99, 11.4, 4, glassColor, 1);
  drawPrism(context, 0, -113, 15, 13, '#3b4452', 0.15);
  drawPrism(context, 0, -116, 9, 6, '#eef6fb', 0.2);
  context.fillStyle = '#1b2430';
  context.fillRect(-9, -14, 7, 12);
}

/** Dark eyes, for monsters who are too pale for bright ones. */
function drawCoalEyes(context: SpriteContext, x: number, y: number, size: number) {
  context.fillStyle = '#1d2a3a';
  context.fillRect(x - size, y - size, size * 1.6, size * 2);
  context.fillRect(x + size * 1.5, y - size + 1, size * 1.6, size * 2);
}

/** A painter for each sprite. `color` is only used by those that come in several colors. */
export const SPRITE_PAINTERS = {
  grunt(context: SpriteContext, color: string) {
    drawPrism(context, 0, 0, 14, 20, color, 0.8);
    drawPrism(context, 0, -21, 10, 11, shadeColor(color, 0.12), 0.9);
    drawEyes(context, -3, -24, 2.3);
  },
  runner(context: SpriteContext, color: string) {
    drawPrism(context, 0, 0, 12, 9, color, 0.9);
    drawPrism(context, -7, -8, 4, 14, shadeColor(color, 0.1), 0.1);
    drawPrism(context, 7, -8, 4, 14, shadeColor(color, 0.1), 0.1);
    drawPrism(context, 0, -7, 8, 8, color, 0.7);
    drawEyes(context, -3, -9, 2);
  },
  brute(context: SpriteContext, color: string) {
    drawPrism(context, 0, 0, 24, 30, color, 0.95);
    drawPrism(context, -25, -12, 8, 18, shadeColor(color, -0.1), 1);
    drawPrism(context, 25, -12, 8, 18, shadeColor(color, -0.1), 1);
    drawPrism(context, 0, -31, 12, 12, shadeColor(color, 0.12), 0.9);
    drawPrism(context, -11, -39, 4, 16, '#e8dcc4', 0.1);
    drawPrism(context, 11, -39, 4, 16, '#e8dcc4', 0.1);
    drawEyes(context, -4, -34, 2.8);
  },
  acolyte(context: SpriteContext, color: string) {
    drawPrism(context, 0, 0, 11, 34, color, 0.5);
    drawPrism(context, 0, -32, 7, 12, shadeColor(color, 0.15), 0.6);
    drawEyes(context, -2, -38, 1.8);
    context.strokeStyle = '#3b2a22';
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(-14, 0);
    context.lineTo(-14, -44);
    context.stroke();
    context.fillStyle = '#ff7ad9';
    context.beginPath();
    context.arc(-14, -47, 4.5, 0, TAU);
    context.fill();
  },
  /** A hooded giant, bent under the great bell on his back. */
  digger(context: SpriteContext, color: string) {
    drawPrism(context, 0, 0, 16, 15, color, 0.85);
    drawPrism(context, 0, -14, 11, 11, shadeColor(color, 0.12), 0.7);
    // claws, larger than the rest of it
    drawPrism(context, -17, 4, 6, 15, '#e8dcc4', 0.15);
    drawPrism(context, 17, 4, 6, 15, '#e8dcc4', 0.15);
    drawEyes(context, -3, -18, 2);
    context.fillStyle = '#e8a0a0';
    context.fillRect(-4, -12, 5, 4);
  },
  /** What shows of a digger under the ground. */
  mound(context: SpriteContext) {
    drawPrism(context, -9, 3, 9, 9, '#6f5a47', 0.4);
    drawPrism(context, 10, 2, 8, 7, '#7d6650', 0.4);
    drawPrism(context, 0, 0, 14, 14, '#8a735c', 0.35);
  },
  shieldbearer(context: SpriteContext, color: string) {
    drawPrism(context, 0, 0, 18, 27, color, 0.9);
    drawPrism(context, 0, -27, 11, 13, '#8d949c', 0.85);
    context.fillStyle = '#16181c';
    context.fillRect(-9, -33, 13, 4);
    context.fillStyle = '#fff3c4';
    context.fillRect(-7, -32, 3, 2);
    context.fillRect(-1, -31, 3, 2);
  },
  lampkeeper(context: SpriteContext, color: string) {
    drawPrism(context, 0, 0, 12, 30, color, 0.6);
    drawPrism(context, 0, -29, 8, 12, shadeColor(color, 0.15), 0.7);
    drawEyes(context, -2, -36, 1.8);
    context.strokeStyle = '#3b2a22';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(-10, 2);
    context.lineTo(-13, -56);
    context.lineTo(-22, -56);
    context.stroke();
    context.fillStyle = '#a45cff77';
    context.beginPath();
    context.arc(-23, -44, 14, 0, TAU);
    context.fill();
    drawPrism(context, -23, -38, 6, 12, '#1c0838', 0.8);
    drawPrism(context, -23, -50, 7, 3, '#4a3a2a', 0.5);
  },
  powderCarrier(context: SpriteContext, color: string) {
    drawPrism(context, 0, 0, 12, 17, color, 0.85);
    drawPrism(context, -1, -17, 8, 9, shadeColor(color, 0.12), 0.9);
    drawEyes(context, -4, -20, 2);
    // a keg on its back, with a lit fuse
    drawPrism(context, 9, -8, 11, 22, '#c23a22', 0.95);
    context.fillStyle = '#ffd98a';
    context.fillRect(-2, -20, 11, 3);
    context.strokeStyle = '#3b2a22';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(9, -31);
    context.quadraticCurveTo(10, -40, 16, -40);
    context.stroke();
    context.fillStyle = '#ffd23f';
    context.beginPath();
    context.arc(16, -40, 3.5, 0, TAU);
    context.fill();
  },
  /** A handful of snow with a bad temper. */
  drift(context: SpriteContext, color: string) {
    drawPrism(context, 0, 0, 12, 10, color, 0.75);
    drawPrism(context, 1, -9, 8, 8, shadeColor(color, 0.08), 0.6);
    drawCoalEyes(context, -2, -12, 1.9);
  },
  snowHeap(context: SpriteContext) {
    drawPrism(context, -8, 3, 9, 7, '#dcebf5', 0.4);
    drawPrism(context, 9, 3, 8, 6, '#e6f2f9', 0.4);
    drawPrism(context, 0, 0, 13, 12, '#f4fbff', 0.35);
  },
  /** Packed snow, with the mast and the nets of a ship frozen into it. */
  snowGiant(context: SpriteContext, color: string) {
    drawPrism(context, -17, -34, 2.5, 42, '#6b4a32', 0.8); // a broken mast in its back
    drawPrism(context, 0, 0, 25, 24, color, 0.92);
    drawPrism(context, 0, -22, 21, 20, shadeColor(color, 0.05), 0.8);
    drawPrism(context, -26, -10, 9, 21, shadeColor(color, -0.08), 0.7);
    drawPrism(context, 26, -10, 9, 21, shadeColor(color, -0.08), 0.7);
    drawPrism(context, 0, -41, 12, 13, shadeColor(color, 0.1), 0.75);
    drawPrism(context, 12, -36, 3, 13, '#bfeaff', 0.05);
    drawPrism(context, -12, -36, 3, 10, '#bfeaff', 0.05);
    drawCoalEyes(context, -4, -46, 2.8);
  },
  /** Thin and hooded, with a candle snuffer on a pole that is taller than itself. */
  snuffer(context: SpriteContext, color: string) {
    drawPrism(context, 0, 0, 10, 34, color, 0.55);
    drawPrism(context, 0, -32, 7.5, 14, shadeColor(color, 0.12), 0.45);
    context.fillStyle = '#0e1420';
    context.beginPath();
    context.ellipse(-1, -37, 4.2, 4.6, 0, 0, TAU);
    context.fill();
    context.fillStyle = '#bfeaff';
    context.fillRect(-3.5, -38.5, 2, 2.6);
    context.fillRect(0.5, -37.5, 2, 2.6);
    context.strokeStyle = '#3b2a22';
    context.lineWidth = 2.6;
    context.beginPath();
    context.moveTo(-12, 0);
    context.lineTo(-14, -62);
    context.lineTo(-24, -62);
    context.stroke();
    // the bell that goes over the flame
    drawPrism(context, -25, -46, 8, 15, '#8f9bb0', 0.25);
    context.fillStyle = '#1b2436';
    context.beginPath();
    context.ellipse(-25, -46, 7.5, 3.4, 0, 0, TAU);
    context.fill();
  },
  /** A powder carrier in iron plates, which nothing gets through. */
  ironclad(context: SpriteContext) {
    drawPrism(context, 0, 0, 15, 21, '#59616c', 0.9);
    drawPrism(context, 0, -7, 16, 4, '#363c45', 0.98);
    drawPrism(context, -1, -21, 11, 11, '#6d7683', 0.85);
    context.fillStyle = '#14161a';
    context.fillRect(-10, -26, 13, 5);
    context.fillStyle = '#ff8a2e';
    context.fillRect(-8, -25, 4, 3);
    context.fillRect(-1, -24, 4, 3);
    drawPrism(context, 11, -9, 13, 27, '#d8431f', 0.95);
    drawPrism(context, 11, -14, 14, 4, '#363c45', 0.98);
    drawPrism(context, 11, -27, 14, 4, '#363c45', 0.98);
    context.strokeStyle = '#3b2a22';
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(11, -38);
    context.quadraticCurveTo(12, -48, 19, -48);
    context.stroke();
    context.fillStyle = '#ffb04a99';
    context.beginPath();
    context.arc(19, -48, 8, 0, TAU);
    context.fill();
    context.fillStyle = '#fff6d8';
    context.beginPath();
    context.arc(19, -48, 3.5, 0, TAU);
    context.fill();
  },
  /** A huge miner with a winch on his back. */
  /** A clear block of ice, to put around something. */
  iceBlock(context: SpriteContext) {
    drawPrism(context, 0, 6, 21, 40, '#a9dcf2', 0.86);
    drawPrism(context, -9, 9, 10, 18, '#c9ecfa', 0.5);
    drawPrism(context, 12, 9, 9, 24, '#c9ecfa', 0.4);
    context.fillStyle = '#ffffffcc';
    context.fillRect(-13, -28, 4, 17);
    context.fillRect(5, -22, 3, 11);
  },
  /** Shaped like the bow of a ship, with iron where it meets the ice. */
  icebreaker(context: SpriteContext, color: string) {
    drawPrism(context, 4, 0, 22, 30, color, 1.12);
    drawPrism(context, 4, -30, 26, 13, shadeColor(color, 0.12), 0.82);
    drawPrism(context, 4, -42, 11, 13, shadeColor(color, 0.2), 0.8);
    drawEyes(context, -3, -50, 2);
    for (const [fill, x] of [
      ['#8d99a6', -30],
      ['#c3ced8', -18],
    ] as const) {
      context.fillStyle = fill;
      context.beginPath();
      context.moveTo(x, -32);
      context.lineTo(4, -26);
      context.lineTo(2, 10);
      context.lineTo(x + 12, 4);
      context.closePath();
      context.fill();
    }
    context.fillStyle = '#eef6fb';
    context.fillRect(-30, -35, 36, 5);
  },
  /** A sea chest with iron bands. */
  chest(context: SpriteContext) {
    drawPrism(context, 0, 2, 27, 20, '#6b4a30', 1);
    drawPrism(context, 0, -18, 28, 9, '#8a6240', 0.86);
    context.fillStyle = '#ffd23f';
    context.fillRect(-20, -15, 7, 11);
    context.fillRect(12, -13, 5, 9);
    context.fillStyle = '#c9973f';
    context.fillRect(-4, -26, 8, 20);
  },
  hauler(context: SpriteContext, color: string) {
    paintWinch(context);
    drawPrism(context, 0, 0, 23, 32, color, 1.05);
    drawPrism(context, 0, -10, 24, 5, '#4a3424', 1.03);
    drawPrism(context, -27, -14, 9, 24, shadeColor(color, -0.1), 1.05);
    drawPrism(context, 27, -14, 9, 24, shadeColor(color, -0.1), 1.05);
    // an iron mask with one slit
    drawPrism(context, 0, -33, 13, 17, '#59616c', 0.9);
    context.fillStyle = '#14161a';
    context.fillRect(-12, -42, 14, 5);
    context.fillStyle = '#ffd98a';
    context.fillRect(-9, -41, 4, 3);
    context.fillRect(-2, -40, 4, 3);
  },
  /** Thin, bent forward, and with blades for hands. */
  twin(context: SpriteContext, color: string) {
    drawPrism(context, 0, 0, 12, 25, color, 0.7);
    drawPrism(context, 0, -10, 13, 4, '#4a3424', 0.95);
    drawPrism(context, 0, -25, 10, 13, shadeColor(color, 0.15), 0.8);
    drawPrism(context, -15, 3, 4, 27, '#e4ecf5', 0.15);
    drawPrism(context, 16, 3, 4, 27, '#e4ecf5', 0.15);
    drawPrism(context, 0, -36, 11, 5, '#3a2a28', 0.7);
    context.fillStyle = '#16100c';
    context.fillRect(-9, -32, 11, 5);
    context.fillStyle = '#ff6b4a';
    context.fillRect(-7, -31, 3, 3);
    context.fillRect(-1, -30, 3, 3);
  },
  boss(context: SpriteContext, color: string) {
    drawPrism(context, 0, 0, 25, 40, color, 0.95);
    drawPrism(context, -27, -8, 8, 34, shadeColor(color, -0.12), 1.1);
    drawPrism(context, 0, -41, 30, 20, shadeColor(color, 0.08), 0.8);
    paintBossBell(context);
    paintBossHood(context, shadeColor(color, -0.25));
    // the rope he carries the bell with
    context.strokeStyle = '#d8c9a0';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(-28, -40);
    context.lineTo(26, -58);
    context.stroke();
  },
  foreman(context: SpriteContext, color: string) {
    // the pole his lamp hangs from
    drawPrism(context, 0, -40, 3, 58, '#3b2a22');
    drawPrism(context, 0, -100, 11, 5, '#4a3a2a', 0.8);
    drawPrism(context, 0, -104, 8, 15, '#3a3048', 0.9);
    drawPrism(context, 0, -119, 10, 5, '#4a3a2a', 0.4);
    drawPrism(context, 0, 0, 27, 38, color, 0.95);
    drawPrism(context, 28, -8, 9, 32, shadeColor(color, -0.12), 1.1);
    drawPrism(context, 0, -38, 30, 20, shadeColor(color, 0.08), 0.8);
    // a miner's helmet
    drawPrism(context, -4, -57, 14, 12, '#e8c9a0', 0.95);
    drawPrism(context, -4, -67, 18, 4, '#c98a2a');
    drawPrism(context, -4, -70, 14, 10, '#e0a030', 0.6);
    context.fillStyle = '#16100c';
    context.fillRect(-15, -61, 17, 5);
    context.fillStyle = '#ff9a4a';
    context.fillRect(-12, -60, 4, 3);
    context.fillRect(-4, -59, 4, 3);
    paintDrill(context);
  },
  ...HERO_PAINTERS,
  column(context: SpriteContext) {
    drawPrism(context, 0, 2, 28, 10, '#c9c7b4');
    drawPrism(context, 0, -8, 19, 64, '#d9d6c3', 0.94);
    drawPrism(context, 3, -70, 17, 9, '#c2bfab', 0.7);
  },
  grave(context: SpriteContext) {
    drawPrism(context, 0, 2, 24, 7, '#7f8a7c');
    drawPrism(context, 0, -5, 15, 34, '#aeb5a4', 0.9);
    context.fillStyle = '#5e6a5f';
    context.fillRect(-9, -28, 3, 14);
    context.fillRect(-12, -24, 9, 3);
  },
  crystal(context: SpriteContext) {
    drawPrism(context, -11, 3, 11, 26, '#e3a9bd', 0.15);
    drawPrism(context, 12, 4, 9, 18, '#d695b4', 0.15);
    drawPrism(context, 0, 0, 14, 52, '#f3cfd8', 0.18);
  },
  crucible(context: SpriteContext) {
    drawPrism(context, 0, 3, 25, 8, '#3a3d45');
    drawPrism(context, 0, -5, 21, 26, '#565b66', 1.1);
    context.fillStyle = '#ff8a2e';
    context.beginPath();
    context.ellipse(0, -31, 18, 9, 0, 0, TAU);
    context.fill();
    context.fillStyle = '#ffd98a';
    context.beginPath();
    context.ellipse(-3, -32, 10, 4.5, 0, 0, TAU);
    context.fill();
  },
  chimney(context: SpriteContext) {
    drawPrism(context, 0, 8, 26, 30, '#4a4048');
    drawPrism(context, 0, -22, 17, 74, '#5c4d52', 0.85);
    drawPrism(context, 0, -94, 18, 8, '#7a5a50');
    context.fillStyle = '#ff9a3e';
    context.beginPath();
    context.ellipse(0, -102, 11, 5.5, 0, 0, TAU);
    context.fill();
  },
  stump(context: SpriteContext) {
    drawPrism(context, 0, 3, 23, 7, '#5a4530');
    drawPrism(context, 0, -3, 16, 20, '#7d5d3e', 0.9);
    drawPrism(context, 0, -23, 13, 2, '#c9a472', 1);
  },
  /** Crystals of the cavern, which glow from within. */
  geode(context: SpriteContext) {
    drawPrism(context, 0, 4, 25, 7, '#3b3a5e', 0.8);
    drawPrism(context, -13, 1, 9, 34, '#5fc9d6', 0.15);
    drawPrism(context, 14, 2, 8, 26, '#7a7fe0', 0.15);
    drawPrism(context, 0, -2, 13, 58, '#8ff0ea', 0.18);
    context.fillStyle = '#ffffff88';
    context.fillRect(-5, -36, 3, 18);
    context.fillRect(-15, -20, 2, 9);
  },
  ore(context: SpriteContext) {
    drawPrism(context, 0, 2, 26, 22, '#5d5662', 0.7);
    drawPrism(context, -6, -16, 15, 18, '#6e6673', 0.5);
    context.fillStyle = '#e0a050';
    context.fillRect(-17, -9, 7, 5);
    context.fillRect(-8, -24, 5, 5);
    context.fillRect(6, -10, 6, 4);
    context.fillRect(-4, -4, 4, 4);
  },
  cart(context: SpriteContext) {
    context.fillStyle = '#1b191e';
    for (const x of [-16, 14]) {
      context.beginPath();
      context.ellipse(x, 5, 6, 7, 0, 0, TAU);
      context.fill();
    }
    drawPrism(context, 0, -1, 23, 22, '#6a4a33', 1.15);
    drawPrism(context, -4, -24, 13, 9, '#5d5662', 0.4);
    drawPrism(context, 8, -22, 10, 8, '#e0a050', 0.4);
  },
  /** On the second train. It points at the player's own, which is to the lower right. */
  cannon(context: SpriteContext) {
    drawPrism(context, 0, 4, 30, 12, '#4a3424');
    drawPrism(context, -4, -6, 20, 16, '#5e4230', 0.9);
    context.lineCap = 'round';
    for (const [color, width] of [
      ['#14161a', 32],
      ['#4a5160', 25],
      ['#6d7785', 9],
    ] as const) {
      context.strokeStyle = color;
      context.lineWidth = width;
      context.beginPath();
      context.moveTo(-14, -36);
      context.lineTo(34, -30);
      context.stroke();
    }
    context.fillStyle = '#0b0c10';
    context.beginPath();
    context.ellipse(46, -29, 7, 12, 0.15, 0, TAU);
    context.fill();
    context.fillStyle = '#c9973f';
    context.fillRect(-8, -49, 6, 27);
    context.fillRect(17, -46, 6, 27);
  },
  timber(context: SpriteContext) {
    drawPrism(context, -30, 15, 7, 88, '#6b4c33');
    drawPrism(context, 30, -15, 7, 88, '#6b4c33');
    context.strokeStyle = '#83603f';
    context.lineWidth = 13;
    context.beginPath();
    context.moveTo(-40, -68);
    context.lineTo(40, -108);
    context.stroke();
    drawPrism(context, 0, -72, 5, 10, '#ffd98a', 0.8);
  },
  /** The bow of a ship that is stuck in the ice, with what is left of its mast. */
  crate(context: SpriteContext) {
    drawPrism(context, 7, 5, 15, 17, '#7a5a3e');
    drawPrism(context, -9, 0, 14, 26, '#8d6a48');
    context.strokeStyle = '#4a372a';
    context.lineWidth = 2;
    for (const y of [-7, -17]) {
      context.beginPath();
      context.moveTo(-22, y - 6);
      context.lineTo(-9, y);
      context.lineTo(4, y - 6);
      context.stroke();
    }
    drawPrism(context, -9, -26, 14, 3, '#f4fafd', 0.9);
  },
  /** Rungs and two posts, up to where the side of the ship begins. */
  ladder(context: SpriteContext) {
    context.strokeStyle = '#6b4a32';
    context.lineWidth = 4;
    for (const x of [-11, 11]) {
      context.beginPath();
      context.moveTo(x, 4);
      context.lineTo(x + 7, -62);
      context.stroke();
    }
    context.strokeStyle = '#a8835c';
    context.lineWidth = 3.4;
    for (let rung = 0; rung < 6; rung++) {
      const y = -4 - rung * 10.5;
      const lean = (rung + 0.5) * 1.15;
      context.beginPath();
      context.moveTo(-12 + lean, y);
      context.lineTo(12 + lean, y);
      context.stroke();
    }
  },
  /** 'One Eye' Gloom: a long coat, a hat full of snow and a frozen beard. The eye is drawn on top. */
  gloom(context: SpriteContext, color: string) {
    drawPrism(context, 0, 0, 27, 34, shadeColor(color, -0.25), 0.86);
    drawPrism(context, 0, -33, 24, 27, color, 1.08);
    // the collar, and the shoulders with snow on them
    drawPrism(context, 0, -58, 29, 7, shadeColor(color, 0.12), 0.9);
    drawPrism(context, -21, -64, 7, 3, '#eef6fb', 0.7);
    drawPrism(context, 21, -64, 7, 3, '#eef6fb', 0.7);
    drawPrism(context, 0, -64, 15, 20, '#8fa3b3', 0.95);
    // a beard of icicles
    context.fillStyle = '#dff1f9';
    for (const [x, y, length] of [
      [-12, -68, 13],
      [-7, -65, 20],
      [-1, -62, 25],
      [5, -65, 19],
      [11, -68, 12],
    ]) {
      context.beginPath();
      context.moveTo(x - 4, y);
      context.lineTo(x + 4, y);
      context.lineTo(x, y + length);
      context.fill();
    }
    // the hat, turned up on three sides
    drawPrism(context, 0, -83, 30, 6, '#1b2333', 1.12);
    drawPrism(context, 0, -88, 17, 15, '#232d40', 0.75);
    drawPrism(context, 0, -102, 13, 3, '#eef6fb', 0.7);
    context.strokeStyle = '#c9a24a';
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(-33, -87);
    context.lineTo(0, -71);
    context.lineTo(33, -87);
    context.stroke();
  },
  /** The wheel that Gloom's hands are frozen to, on its post. */
  helm(context: SpriteContext) {
    drawPrism(context, 0, 12, 12, 8, '#4a3a42');
    drawPrism(context, 0, 6, 6, 26, '#6b5560', 0.9);
    context.lineCap = 'round';
    context.strokeStyle = '#8a6a4c';
    context.lineWidth = 4;
    for (let spoke = 0; spoke < 8; spoke++) {
      const angle = (spoke * TAU) / 8 + 0.2;
      context.beginPath();
      context.moveTo(0, -25);
      context.lineTo(Math.cos(angle) * 27, -25 + Math.sin(angle) * 27);
      context.stroke();
    }
    context.strokeStyle = '#6d4f38';
    context.lineWidth = 6;
    context.beginPath();
    context.arc(0, -25, 19, 0, TAU);
    context.stroke();
    context.strokeStyle = '#dff1f9';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, -25, 20, Math.PI * 1.1, Math.PI * 1.8);
    context.stroke();
    drawPrism(context, 0, -21, 5, 7, '#c9a24a', 0.9);
  },
  /** A mast that broke off, with a torn sail frozen to it. */
  mast(context: SpriteContext) {
    drawPrism(context, 0, 3, 13, 7, '#4b3d49');
    drawPrism(context, 0, -3, 7, 118, '#5e4c5a', 0.7);
    context.strokeStyle = '#4b3d49';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(-42, -84);
    context.lineTo(40, -98);
    context.stroke();
    context.fillStyle = '#8b92a3cc';
    context.beginPath();
    context.moveTo(-38, -84);
    context.lineTo(34, -96);
    context.lineTo(25, -54);
    context.lineTo(12, -64);
    context.lineTo(0, -44);
    context.lineTo(-14, -60);
    context.lineTo(-29, -50);
    context.fill();
    context.fillStyle = '#e9f3f9';
    context.fillRect(-40, -90, 26, 4);
  },
  /** One post of the rail around the deck. */
  rail(context: SpriteContext) {
    drawPrism(context, 0, 0, 5, 22, '#54445a', 0.9);
    drawPrism(context, 0, -21, 7, 4, '#e4eef5', 0.8);
  },
  /** The anchor at the end of its chain. */
  anchor(context: SpriteContext) {
    context.lineCap = 'round';
    for (const [color, width] of [
      ['#232a33', 12],
      ['#8a95a3', 7],
    ] as const) {
      context.strokeStyle = color;
      context.lineWidth = width;
      context.beginPath();
      context.moveTo(0, -44);
      context.lineTo(0, 2);
      context.moveTo(-13, -34);
      context.lineTo(13, -34);
      context.moveTo(-25, -14);
      context.quadraticCurveTo(-20, 4, 0, 3);
      context.quadraticCurveTo(20, 4, 25, -14);
      context.stroke();
    }
  },
  /** The ship of 'One Eye' Gloom, in the ice up to its deck. One of its windows is lit. */
  gloomShip(context: SpriteContext) {
    context.strokeStyle = '#2a2230';
    context.lineCap = 'round';
    for (const [x, height, width] of [
      [-24, 116, 5],
      [6, 136, 6],
      [32, 104, 4.5],
    ]) {
      context.lineWidth = width;
      context.beginPath();
      context.moveTo(x, -40);
      context.lineTo(x - 3, -height);
      context.stroke();
      context.lineWidth = 2.6;
      for (const share of [0.62, 0.86]) {
        context.beginPath();
        context.moveTo(x - 20, -height * share + 5);
        context.lineTo(x + 16, -height * share - 4);
        context.stroke();
      }
      context.fillStyle = '#4a4453';
      context.beginPath();
      context.moveTo(x - 17, -height * 0.85 + 5);
      context.lineTo(x + 12, -height * 0.85 - 2);
      context.lineTo(x + 7, -height * 0.66);
      context.lineTo(x - 3, -height * 0.72);
      context.lineTo(x - 13, -height * 0.64);
      context.fill();
    }
    drawPrism(context, 0, 6, 54, 10, '#dfeaf2', 0.92);
    drawPrism(context, 0, 0, 44, 32, '#3a2f3d', 1.18);
    drawPrism(context, 0, -31, 51, 7, '#54445a', 1);
    drawPrism(context, 24, -37, 22, 22, '#463848', 0.95);
    drawPrism(context, 24, -58, 22, 4, '#eef6fb', 0.88);
    context.fillStyle = '#17121c';
    for (const [x, y] of [
      [-34, -26],
      [-22, -20],
      [-10, -14],
      [14, -46],
    ]) {
      context.fillRect(x, y, 6, 7);
    }
    // the eye
    context.fillStyle = '#ffd98a';
    context.beginPath();
    context.arc(33, -47, 5.5, 0, TAU);
    context.fill();
    context.fillStyle = '#fff6d8';
    context.beginPath();
    context.arc(33, -47, 2.6, 0, TAU);
    context.fill();
  },
  /** What lives under the lake. Only its head and back come out of the water. */
  deepOne(context: SpriteContext) {
    context.fillStyle = '#16303f';
    context.beginPath();
    context.moveTo(-52, 8);
    context.quadraticCurveTo(-50, -46, -8, -62);
    context.quadraticCurveTo(40, -66, 54, 8);
    context.closePath();
    context.fill();
    context.fillStyle = '#23485c';
    context.beginPath();
    context.moveTo(-40, 8);
    context.quadraticCurveTo(-36, -38, -6, -52);
    context.quadraticCurveTo(14, -30, 10, 8);
    context.closePath();
    context.fill();
    // spines along its back
    for (const [x, y, height] of [
      [-24, -46, 16],
      [-4, -58, 22],
      [18, -57, 18],
      [36, -42, 13],
    ]) {
      drawPrism(context, x, y, 4.5, height, '#3d6b82', 0.05);
    }
    context.fillStyle = '#d7f4ff';
    context.beginPath();
    context.ellipse(-20, -22, 8, 5.5, -0.3, 0, TAU);
    context.fill();
    context.fillStyle = '#0b1a24';
    context.beginPath();
    context.ellipse(-20, -22, 2.4, 5, -0.1, 0, TAU);
    context.fill();
    // teeth
    context.fillStyle = '#e8f3f8';
    for (let tooth = 0; tooth < 7; tooth++) {
      context.beginPath();
      context.moveTo(-44 + tooth * 9, -4);
      context.lineTo(-40 + tooth * 9, 7);
      context.lineTo(-36 + tooth * 9, -4);
      context.fill();
    }
  },
  lighthouse(context: SpriteContext) {
    paintLighthouse(context, '#2b3644', '#3c4a5a');
  },
  litLighthouse(context: SpriteContext) {
    paintLighthouse(context, '#ffd98a', '#fff3c4');
    context.fillStyle = '#ffe9a855';
    context.beginPath();
    context.arc(0, -106, 24, 0, TAU);
    context.fill();
  },
  /** The front half of a ship, with ribs where the rest broke off. */
  bow(context: SpriteContext) {
    drawPrism(context, 0, 6, 39, 9, '#e6f2f9', 0.9); // snow that drifted against it
    drawPrism(context, 0, 0, 29, 30, '#5b4332', 1.22);
    drawPrism(context, 0, -29, 36, 7, '#6d5140', 1.02);
    paintPlanks(context, 29, 36);
    drawPrism(context, 0, -36, 33, 4, '#eef6fb', 0.86);
    context.strokeStyle = '#3d2c21';
    context.lineCap = 'round';
    context.lineWidth = 4.5;
    for (const [x, height] of [
      [-30, 26],
      [-19, 33],
      [-8, 29],
    ]) {
      context.beginPath();
      context.moveTo(x, -34);
      context.quadraticCurveTo(x - 9, -40 - height * 0.6, x - 1, -38 - height);
      context.stroke();
    }
    // the bowsprit
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(18, -38);
    context.lineTo(48, -62);
    context.stroke();
  },
  /** The back half, with dark windows and what is left of the lamp. */
  stern(context: SpriteContext) {
    drawPrism(context, 0, 6, 39, 9, '#e6f2f9', 0.9);
    drawPrism(context, 0, 0, 31, 38, '#5b4332', 1.12);
    paintPlanks(context, 31, 34);
    drawPrism(context, 0, -37, 35, 8, '#6d5140', 1);
    drawPrism(context, 6, -44, 21, 16, '#644a39', 0.94);
    drawPrism(context, 6, -60, 21, 4, '#eef6fb', 0.88);
    context.fillStyle = '#17212b';
    for (const [x, y] of [
      [-22, -29],
      [-12, -24],
      [9, -24],
      [19, -29],
    ]) {
      context.fillRect(x, y, 6, 8);
    }
    context.strokeStyle = '#3d2c21';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(-20, -44);
    context.lineTo(-24, -82);
    context.stroke();
    context.fillStyle = '#b9b29f';
    context.beginPath();
    context.moveTo(-24, -80);
    context.lineTo(-2, -70);
    context.lineTo(-9, -64);
    context.lineTo(-22, -60);
    context.fill();
  },
  wreck(context: SpriteContext) {
    context.lineCap = 'round';
    context.strokeStyle = '#4a372a';
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(4, -28);
    context.lineTo(17, -122);
    context.stroke();
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(-14, -84);
    context.lineTo(39, -98);
    context.stroke();
    context.fillStyle = '#c9c2b0';
    context.beginPath();
    context.moveTo(-10, -83);
    context.lineTo(30, -94);
    context.lineTo(20, -52);
    context.lineTo(10, -64);
    context.lineTo(-4, -48);
    context.closePath();
    context.fill();
    const paintSide = (color: string, corners: [number, number][]) => {
      context.fillStyle = color;
      context.beginPath();
      corners.forEach(([x, y]) => context.lineTo(x, y));
      context.closePath();
      context.fill();
    };
    paintSide('#5b4333', [
      [-50, -44],
      [-4, -26],
      [2, 14],
      [-30, 2],
    ]);
    paintSide('#7a5a42', [
      [-4, -26],
      [48, -52],
      [36, 2],
      [2, 14],
    ]);
    paintSide('#8f6d50', [
      [-50, -44],
      [-2, -60],
      [48, -52],
      [-4, -26],
    ]);
    paintSide('#3a2a20', [
      [-40, -42],
      [-3, -54],
      [38, -49],
      [-4, -31],
    ]);
    context.strokeStyle = '#3a2a2088';
    context.lineWidth = 2;
    for (const offset of [10, 20, 30]) {
      context.beginPath();
      context.moveTo(-48 + offset * 0.5, -44 + offset);
      context.lineTo(-3, -26 + offset * 1.1);
      context.lineTo(47 - offset * 0.3, -52 + offset * 1.4);
      context.stroke();
    }
    drawPrism(context, -18, 14, 20, 9, '#e6f1f7', 0.6);
    drawPrism(context, 22, 12, 17, 7, '#d3e6ef', 0.6);
  },
  berg(context: SpriteContext) {
    drawPrism(context, -20, 8, 17, 30, '#a9d0e2', 0.3);
    drawPrism(context, 21, 7, 15, 40, '#bcdcea', 0.25);
    drawPrism(context, 0, 2, 25, 74, '#d3eaf4', 0.22);
  },
  stalagmite(context: SpriteContext) {
    drawPrism(context, -15, 5, 10, 30, '#453e4d', 0.1);
    drawPrism(context, 14, 6, 9, 22, '#3d3745', 0.1);
    drawPrism(context, 0, 0, 16, 62, '#524a5b', 0.1);
  },
  /** The player's own keg: wood and brass, so that nobody takes it for a powder carrier's. */
  keg: drawBarrel,
  /** A pickaxe that is stuck in the ground, with its head up. */
  rod(context: SpriteContext) {
    drawPrism(context, 0, 0, 6, 3, '#4d4754');
    context.lineCap = 'round';
    context.strokeStyle = '#a8683a';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(3, -38);
    context.stroke();
    context.strokeStyle = '#e4ecf5';
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(-15, -30);
    context.quadraticCurveTo(3, -48, 21, -32);
    context.stroke();
  },
  redtree(context: SpriteContext) {
    drawPrism(context, 0, 2, 8, 44, '#4a3626', 0.7);
    drawPrism(context, -20, -36, 24, 26, '#96392a', 0.7);
    drawPrism(context, 20, -40, 24, 26, '#a8452f', 0.7);
    drawPrism(context, 0, -52, 28, 34, '#c25a36', 0.6);
  },
  fire(context: SpriteContext) {
    drawPrism(context, 0, 2, 24, 6, '#5b5346');
    context.fillStyle = '#ff6b4a';
    context.beginPath();
    context.moveTo(-14, -4);
    context.quadraticCurveTo(-16, -24, 0, -46);
    context.quadraticCurveTo(16, -24, 14, -4);
    context.fill();
    context.fillStyle = '#ffd98a';
    context.beginPath();
    context.moveTo(-7, -4);
    context.quadraticCurveTo(-8, -16, 0, -28);
    context.quadraticCurveTo(8, -16, 7, -4);
    context.fill();
  },
  log(context: SpriteContext) {
    drawPrism(context, 0, 0, 24, 13, '#7a5334', 0.95);
    drawPrism(context, 0, -13, 18, 3, '#a9794f', 0.9);
  },
  stall(context: SpriteContext) {
    drawPrism(context, 0, 4, 40, 26, '#7a5334');
    drawPrism(context, -36, -4, 3, 72, '#5b3a22');
    drawPrism(context, 36, -4, 3, 72, '#5b3a22');
    drawPrism(context, 0, -26, 11, 22, '#3d6a63', 0.7);
    drawPrism(context, 0, -47, 8, 11, '#e8c9a0', 0.9);
    drawEyes(context, -2, -52, 1.8);
    drawPrism(context, 0, -72, 50, 13, '#c8442e', 0.72);
    drawPrism(context, 0, -85, 34, 8, '#f3ead8', 0.4);
  },
  tree(context: SpriteContext) {
    context.strokeStyle = '#23201f';
    context.lineCap = 'round';
    const drawBranch = (x: number, y: number, angle: number, length: number, thickness: number) => {
      const endX = x + Math.cos(angle) * length;
      const endY = y + Math.sin(angle) * length;
      context.lineWidth = thickness;
      context.beginPath();
      context.moveTo(x, y);
      context.quadraticCurveTo((x + endX) / 2 + thickness, (y + endY) / 2, endX, endY);
      context.stroke();
      if (thickness > 2) {
        drawBranch(endX, endY, angle - 0.55, length * 0.68, thickness * 0.6);
        drawBranch(endX, endY, angle + 0.45, length * 0.72, thickness * 0.6);
      }
    };
    drawBranch(0, 0, -1.65, 46, 11);
  },
  arch(context: SpriteContext, color: string) {
    drawPrism(context, -34, 17, 14, 84, color, 0.95);
    drawPrism(context, 34, -17, 14, 96, color, 0.95);
    context.strokeStyle = shadeColor(color, 0.1);
    context.lineWidth = 17;
    context.beginPath();
    context.moveTo(-34, -64);
    context.quadraticCurveTo(-26, -122, -2, -124);
    context.stroke();
  },
};

/** The drill he has instead of a hand. */
function paintDrill(context: SpriteContext) {
  drawPrism(context, -30, -10, 11, 26, '#5d6570');
  context.fillStyle = '#c3cbd4';
  context.beginPath();
  context.moveTo(-43, -12);
  context.lineTo(-17, -12);
  context.lineTo(-33, 24);
  context.closePath();
  context.fill();
  context.strokeStyle = '#6f7883';
  context.lineWidth = 3;
  for (const [y, left, right] of [
    [-4, -40, -21],
    [5, -38, -25],
    [13, -35, -28],
  ]) {
    context.beginPath();
    context.moveTo(left, y - 3);
    context.lineTo(right, y + 2);
    context.stroke();
  }
}

function paintBossBell(context: SpriteContext) {
  context.save();
  context.translate(17, -44);
  context.rotate(0.16);
  context.fillStyle = '#7a5a1e';
  context.beginPath();
  context.moveTo(-31, 8);
  context.quadraticCurveTo(-19, -8, -20, -34);
  context.quadraticCurveTo(0, -66, 20, -34);
  context.quadraticCurveTo(19, -8, 31, 8);
  context.closePath();
  context.fill();

  // its lit side, and the rim
  context.fillStyle = '#c4933a';
  context.beginPath();
  context.moveTo(-29, 6);
  context.quadraticCurveTo(-18, -9, -18, -34);
  context.quadraticCurveTo(-4, -60, 4, -50);
  context.quadraticCurveTo(-4, -20, 2, 6);
  context.closePath();
  context.fill();
  context.fillStyle = '#e9c26a';
  context.fillRect(-31, 4, 62, 6);

  // a crack
  context.strokeStyle = '#4f8f80';
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(8, -40);
  context.lineTo(3, -28);
  context.lineTo(11, -18);
  context.lineTo(7, -6);
  context.stroke();
  context.restore();
}

function paintBossHood(context: SpriteContext, color: string) {
  drawPrism(context, -13, -50, 14, 20, color, 0.55);
  context.fillStyle = '#081716';
  context.beginPath();
  context.ellipse(-15, -55, 8, 9, 0, 0, TAU);
  context.fill();
  context.fillStyle = '#ff9a4a';
  context.fillRect(-20, -57, 4, 5);
  context.fillRect(-13, -56, 4, 5);
}

/** A drum wound with chain, between two wheels. It shows on both sides of whoever carries it. */
function paintWinch(context: SpriteContext) {
  for (const x of [-27, 27]) {
    context.fillStyle = '#2b2f38';
    context.beginPath();
    context.ellipse(x, -46, 10, 17, 0, 0, TAU);
    context.fill();
    context.fillStyle = '#6d7785';
    context.beginPath();
    context.ellipse(x - 2, -47, 6, 12, 0, 0, TAU);
    context.fill();
  }
  context.fillStyle = '#4a5160';
  context.fillRect(-24, -60, 48, 26);
  context.strokeStyle = '#aab4c2';
  context.lineWidth = 3;
  for (let x = -20; x <= 20; x += 8) {
    context.beginPath();
    context.moveTo(x, -60);
    context.lineTo(x + 3, -34);
    context.stroke();
  }
}
