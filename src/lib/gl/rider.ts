/**
 * The rider, taken from the engraving and given legs that work.
 *
 * Everything above the belly is the original drawing. Only the four legs are
 * redrawn: each is a two-bone chain solved from where its hoof must be, and the
 * stride advances with distance travelled rather than with time, so a planted
 * hoof stays planted at any speed.
 */

import { RIDER, type RGB } from './landscape';

/** sprite box, with margin around the source for reach and bounce */
const W = 112;
const H = 80;
const OX = 14;
const OY = 14;
/** sprite row the hooves stand on */
const FLOOR = OY + RIDER.h - 1;

/** source row where body stops and drawn legs begin */
const BELLY = 490 - RIDER.y;
const TAIL = 493 - RIDER.y;
const HIP = 483 - RIDER.y;
const BONE = 11.5;

interface Leg {
	x: number;
	/** which way the joint folds: hocks back, knees forward */
	fold: 1 | -1;
	/** beat offsets within a stride */
	walk: number;
	gallop: number;
	thigh: number;
}

const LEGS: Leg[] = [
	{ x: 29, fold: -1, walk: 0.5, gallop: 0.12, thigh: 3.6 },
	{ x: 55, fold: 1, walk: 0.75, gallop: 0.62, thigh: 3 },
	{ x: 27, fold: -1, walk: 0, gallop: 0, thigh: 4 },
	{ x: 56, fold: 1, walk: 0.25, gallop: 0.5, thigh: 3.2 }
];

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** half-length of a hoof's contact sweep, and the share of the stride it lasts */
const sweep = (g: number) => mix(8, 13, g);
const duty = (g: number) => mix(0.62, 0.3, g);

/** Art pixels covered per stride. Follows from the sweep, so hooves never skate. */
export const stride = (g: number) => (2 * sweep(g)) / duty(g);

export class Rider {
	readonly w = W;
	readonly h = H;
	/** offset from the sprite's corner to the point the rider stands on */
	readonly anchor = { x: OX + 42, y: FLOOR };
	readonly canvas: HTMLCanvasElement;
	private ctx: CanvasRenderingContext2D;
	private frame: ImageData;
	private ink = new Uint8Array(W * H);

	constructor(private src: Uint8Array) {
		this.canvas = document.createElement('canvas');
		this.canvas.width = W;
		this.canvas.height = H;
		this.ctx = this.canvas.getContext('2d')!;
		this.frame = this.ctx.createImageData(W, H);
	}

	private body(x: number, y: number): number {
		if (x < 0 || y < 0 || x >= RIDER.w || y >= RIDER.h) return 0;
		// below the belly only the tail is kept
		if (y >= BELLY && (x > 12 || y > TAIL)) return 0;
		return this.src[y * RIDER.w + x];
	}

	private stamp(x: number, y: number, r: number) {
		const r2 = r * r;
		for (let j = Math.ceil(y - r); j <= y + r; j++) {
			for (let i = Math.ceil(x - r); i <= x + r; i++) {
				if (i < 0 || j < 0 || i >= W || j > FLOOR) continue;
				if ((i - x) ** 2 + (j - y) ** 2 <= r2) this.ink[j * W + i] = 1;
			}
		}
	}

	private bone(x0: number, y0: number, x1: number, y1: number, r0: number, r1: number) {
		for (let k = 0; k <= 16; k++) {
			const t = k / 16;
			this.stamp(mix(x0, x1, t), mix(y0, y1, t), mix(r0, r1, t));
		}
	}

	private leg(l: Leg, phase: number, g: number, lift: number) {
		const d = duty(g);
		const a = sweep(g);
		const p = (((phase + mix(l.walk, l.gallop, g)) % 1) + 1) % 1;

		// planted: the hoof slides back under the body at ground speed.
		// swinging: it is picked up and thrown forward.
		let fx: number;
		let fy = 0;
		if (p < d) {
			fx = mix(a, -a, p / d);
		} else {
			const s = (p - d) / (1 - d);
			fx = mix(-a, a, s * s * (3 - 2 * s));
			fy = Math.sin(s * Math.PI) * mix(5, 9, g);
		}

		const hx = OX + l.x;
		const hy = OY + HIP - lift;
		let tx = hx - 1 + fx;
		let ty = FLOOR - 0.5 - fy;

		let dx = tx - hx;
		let dy = ty - hy;
		let dist = Math.hypot(dx, dy);
		const reach = BONE * 2 - 0.3;
		if (dist > reach) {
			dx *= reach / dist;
			dy *= reach / dist;
			dist = reach;
			tx = hx + dx;
			ty = hy + dy;
		}
		const out = Math.sqrt(Math.max(0, BONE * BONE - (dist / 2) ** 2)) * l.fold;
		const kx = hx + dx / 2 + (dy / dist) * out;
		const ky = hy + dy / 2 - (dx / dist) * out;

		this.bone(hx, hy, kx, ky, l.thigh, 1.7);
		this.bone(kx, ky, tx, ty, 1.6, 1.2);
		this.stamp(tx + 1, ty, 1.5);
	}

	/** @param g gait, 0 = walk, 1 = gallop */
	pose(phase: number, g: number, inkRGB: RGB, paperRGB: RGB) {
		const { ink, frame } = this;
		const turn = phase * Math.PI * 2;
		const lift = Math.round(mix(0.5 + 0.5 * Math.sin(turn * 2), 1 + 2 * Math.sin(turn), g));
		const nod = mix(1.2 * Math.sin(turn * 2 + 1), 2.6 * Math.sin(turn + 0.8), g);

		ink.fill(0);
		for (let y = 0; y < H; y++) {
			for (let x = 0; x < W; x++) {
				let sx = x - OX;
				let sy = y - OY + lift;
				if (sx > 58) {
					sy += Math.round((nod * (sx - 58)) / 16);
				} else if (sx < 22 && sy > 24) {
					const out = (22 - sx) / 16;
					// a walking tail swishes, a galloping one streams
					sy += Math.round(g * out * 9 + Math.sin(turn + out * 2) * out * mix(0.6, 2, g));
					sx += Math.round(Math.sin(turn + sy * 0.12) * ((sy - 24) / 24) * 1.4);
				} else if (sy < 24 && sx > 30) {
					// the rider leans into the gallop and posts with it
					sx -= Math.round((g * 5 * (24 - sy)) / 24);
					sy += Math.round(g * Math.sin(turn + 0.6));
				}
				if (this.body(sx, sy)) ink[y * W + x] = 1;
			}
		}
		for (const l of LEGS) this.leg(l, phase, g, lift);

		// a paper keyline, so the silhouette still reads when it crosses stipple
		const d = frame.data;
		for (let y = 0; y < H; y++) {
			for (let x = 0; x < W; x++) {
				let c: RGB | null = null;
				if (ink[y * W + x]) c = inkRGB;
				else if (y <= FLOOR) {
					near: for (let j = -2; j <= 2; j++) {
						for (let i = -2; i <= 2; i++) {
							const nx = x + i;
							const ny = y + j;
							if (nx < 0 || ny < 0 || nx >= W || ny >= H || !ink[ny * W + nx]) continue;
							c = paperRGB;
							break near;
						}
					}
				}
				const p = (y * W + x) * 4;
				if (c) {
					d[p] = c[0];
					d[p + 1] = c[1];
					d[p + 2] = c[2];
				}
				d[p + 3] = c ? 255 : 0;
			}
		}
		this.ctx.putImageData(frame, 0, 0);
	}
}
