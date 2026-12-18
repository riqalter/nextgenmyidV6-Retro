/**
 * The footer engraving, made live.
 *
 * There is one source image and no layers: everything here is derived from
 * `footer-landscape.webp` at load, so the animation costs no extra download and
 * the untouched artwork stays available as the still (motion off, no WebGL).
 *
 * All coordinates are ART pixels, 2172x724, y down. Displacements are rounded
 * to whole art pixels: a 1-bit engraving that slides by fractions turns grey.
 */

import { compile, VERT } from './dither';

export const ART_W = 2172;
export const ART_H = 724;

/** Where the mountains end and the plain starts receding toward the viewer. */
const HORIZON = 395;
const PAN_FAR = 4;
const PAN_NEAR = 34;
/** The art has no spare width, so panning eases to nothing at its two ends. */
const EDGE = 260;

/**
 * Parallax for a row. The plain is one continuous ground plane, so shearing it
 * by depth is the correct projection rather than a layered approximation.
 * Mirrored in FRAG: sprites must slide with the ground they stand on.
 */
export function panAt(x: number, y: number, pan: number): number {
	const depth = Math.max(0, (y - HORIZON) / (ART_H - HORIZON));
	const k = Math.min(1, Math.max(0, Math.min(x, ART_W - x) / EDGE));
	const held = k * k * (3 - 2 * k);
	return Math.floor(pan * held * (PAN_FAR + (PAN_NEAR - PAN_FAR) * depth) + 0.5);
}

/** Scrub that catches the wind: [root x, root y, half width, height]. */
const SCRUB = [
	[16, 652, 34, 44], [40, 537, 44, 30], [122, 686, 42, 42], [130, 543, 38, 24],
	[197, 587, 52, 58], [238, 714, 76, 90], [434, 612, 84, 84], [500, 632, 54, 48],
	[631, 660, 96, 118], [706, 590, 34, 26], [808, 596, 48, 44], [862, 677, 44, 50],
	[930, 600, 60, 34], [1045, 557, 62, 24], [1195, 676, 30, 18], [1246, 497, 38, 28],
	[1256, 682, 52, 44], [1358, 590, 48, 36], [1453, 676, 72, 66], [1514, 584, 30, 22],
	[1605, 594, 50, 66], [1622, 702, 62, 62], [1701, 564, 48, 42], [1846, 553, 42, 22],
	[1900, 662, 76, 76], [2009, 612, 60, 56]
] as const;

/** The painted rider, which has to leave the plate before it can ride. */
export const RIDER = { x: 892, y: 446, w: 84, h: 59 } as const;

export interface Plate {
	/** R = engraving, G = how freely it bends, B = open sky */
	pixels: Uint8Array;
	/** first row of mountain per column */
	ridge: Uint16Array;
	/** RIDER.w x RIDER.h, 1 = ink */
	rider: Uint8Array;
}

export function bake(img: HTMLImageElement): Plate | null {
	const c = document.createElement('canvas');
	c.width = ART_W;
	c.height = ART_H;
	const ctx = c.getContext('2d', { willReadFrequently: true });
	if (!ctx) return null;
	ctx.drawImage(img, 0, 0, ART_W, ART_H);
	const px = new Uint8Array(ctx.getImageData(0, 0, ART_W, ART_H).data.buffer);
	const at = (x: number, y: number) => (y * ART_W + x) * 4;

	// --- lift the rider out ------------------------------------------------
	const rider = new Uint8Array(RIDER.w * RIDER.h);
	for (let j = 0; j < RIDER.h; j++) {
		// the hat overlaps two dashed strata; above the brim only its own
		// columns belong to the rider
		const [from, to] = j < 8 ? [38, 54] : [5, 78];
		for (let i = from; i < to; i++) {
			if (px[at(RIDER.x + i, RIDER.y + j)] < 128) rider[j * RIDER.w + i] = 1;
		}
	}

	// --- and heal the plain behind it ----------------------------------------
	// The engraver left a blank halo there, which without its subject reads as
	// a hole. The strata run level, so ground from further along fits as it is.
	const patch = (x0: number, x1: number, y0: number, y1: number, from: number) => {
		for (let y = y0; y < y1; y++) {
			for (let x = x0; x < x1; x++) px[at(x, y)] = px[at(x + from, y)];
		}
	};
	patch(RIDER.x + 38, RIDER.x + 54, RIDER.y, RIDER.y + 8, 21);
	patch(880, 1012, RIDER.y + 8, 509, 118);

	for (let p = 0; p < px.length; p += 4) px[p + 1] = px[p + 2] = 0;

	// --- wind map ------------------------------------------------------------
	for (const [bx, by, hw, h] of SCRUB) {
		for (let y = Math.max(0, by - h); y < Math.min(ART_H, by); y++) {
			const up = (by - y) / h;
			const reach = hw * (0.55 + 0.45 * up);
			const lift = Math.pow(up, 1.4);
			for (let x = Math.max(0, bx - hw); x < Math.min(ART_W, bx + hw); x++) {
				const across = (x - bx) / reach;
				if (across * across >= 1) continue;
				const g = 255 * lift * (1 - across * across);
				const p = at(x, y) + 1;
				if (g > px[p]) px[p] = g;
			}
		}
	}

	// --- skyline -------------------------------------------------------------
	const first = new Uint16Array(ART_W);
	for (let x = 0; x < ART_W; x++) {
		let y = 0;
		while (y < HORIZON && px[at(x, y)] < 96) y++;
		first[x] = y;
	}
	// the ridge is stippled, so single columns can miss it; take the highest
	// neighbour or the moon leaks through the gaps
	const ridge = new Uint16Array(ART_W);
	for (let x = 0; x < ART_W; x++) {
		let top = HORIZON;
		for (let k = Math.max(0, x - 3); k <= Math.min(ART_W - 1, x + 3); k++) {
			top = Math.min(top, first[k]);
		}
		ridge[x] = top;
		for (let y = 0; y < top; y++) px[at(x, y) + 2] = 255;
	}

	return { pixels: px, ridge, rider };
}

const FRAG = `
precision highp float;

uniform sampler2D uPlate;
uniform float uTime;
uniform float uPan;
uniform vec3 uBrush;  // pointer x, y, push in art px
uniform vec3 uMoon;   // x, y, radius
uniform vec3 uGround;
uniform vec3 uPaper;
uniform vec3 uRed;

const vec2 ART = vec2(${ART_W}.0, ${ART_H}.0);

float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }

vec4 plate(vec2 p) { return texture2D(uPlate, p / ART); }

void main() {
  vec2 p = vec2(gl_FragCoord.x, ART.y - gl_FragCoord.y);

  float depth = max(0.0, (p.y - ${HORIZON}.0) / (ART.y - ${HORIZON}.0));
  vec2 s = p;
  float held = smoothstep(0.0, ${EDGE}.0, min(p.x, ART.x - p.x));
  s.x -= floor(uPan * held * mix(${PAN_FAR}.0, ${PAN_NEAR}.0, depth) + 0.5);

  vec4 here = plate(s);

  if (here.g > 0.02) {
    // two wave trains crossing the plain left to right; their overlap makes
    // gusts and lulls instead of a metronome
    float a = sin(s.x * 0.0050 - uTime * 1.30);
    float b = sin(s.x * 0.0130 - uTime * 2.70 + s.y * 0.02);
    float gust = 0.45 + 0.65 * a + 0.4 * b;
    vec2 away = (p - uBrush.xy) / vec2(110.0, 90.0);
    float push = uBrush.z * exp(-dot(away, away));
    s.x -= floor(here.g * (6.0 * gust + push) + 0.5);
  }

  vec3 back = uGround;
  if (here.b > 0.5) {
    vec2 cell = floor(p / 2.0);
    vec2 q = ((cell + 0.5) * 2.0 - uMoon.xy) / uMoon.z;
    float r2 = dot(q, q);
    if (r2 < 1.0) {
      float light = dot(vec3(q, sqrt(1.0 - r2)), normalize(vec3(-0.55, -0.5, 0.62)));
      // shallow maria, so the disc reads as a body and not a dot
      light -= 0.42 * (1.0 - smoothstep(0.20, 0.40, length((q - vec2(-0.12, -0.34)) * vec2(0.8, 1.3))));
      light -= 0.36 * (1.0 - smoothstep(0.06, 0.20, length(q - vec2(-0.52, 0.10))));
      if (light * 1.15 + 0.12 > bayer8(cell) + 0.5 / 64.0) back = uRed;
    }
  }

  gl_FragColor = vec4(mix(back, uPaper, plate(s).r), 1.0);
}`;

export type RGB = [number, number, number];

/** `#1c1a17` to 0-255 sRGB; the plate is composited in display space. */
export function hexToRgb(hex: string, fallback: RGB): RGB {
	const m = /^#([\da-f]{6})$/i.exec(hex.trim());
	if (!m) return fallback;
	const n = parseInt(m[1], 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export interface PlateFrame {
	time: number;
	pan: number;
	brush: { x: number; y: number; push: number };
	moon: { x: number; y: number; r: number };
}

export class PlateRenderer {
	private u: Record<string, WebGLUniformLocation | null> = {};

	private constructor(private gl: WebGLRenderingContext) {}

	static create(canvas: HTMLCanvasElement, plate: Plate): PlateRenderer | null {
		canvas.width = ART_W;
		canvas.height = ART_H;
		const gl = canvas.getContext('webgl', { antialias: false, depth: false, alpha: false });
		if (!gl) return null;
		try {
			const prog = gl.createProgram()!;
			gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
			gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
			gl.linkProgram(prog);
			if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
				throw new Error('link: ' + gl.getProgramInfoLog(prog));
			}
			gl.useProgram(prog);

			gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
			gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
			const pos = gl.getAttribLocation(prog, 'aPos');
			gl.enableVertexAttribArray(pos);
			gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

			gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
			gl.texImage2D(
				gl.TEXTURE_2D, 0, gl.RGBA, ART_W, ART_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, plate.pixels
			);
			for (const [k, v] of [
				[gl.TEXTURE_MIN_FILTER, gl.NEAREST],
				[gl.TEXTURE_MAG_FILTER, gl.NEAREST],
				[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
				[gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]
			]) {
				gl.texParameteri(gl.TEXTURE_2D, k, v);
			}
			gl.viewport(0, 0, ART_W, ART_H);

			const r = new PlateRenderer(gl);
			for (const n of ['uTime', 'uPan', 'uBrush', 'uMoon', 'uGround', 'uPaper', 'uRed']) {
				r.u[n] = gl.getUniformLocation(prog, n);
			}
			return r;
		} catch (err) {
			console.warn('[landscape] unavailable:', err);
			gl.getExtension('WEBGL_lose_context')?.loseContext();
			return null;
		}
	}

	setPalette(ground: RGB, paper: RGB, red: RGB) {
		const { gl, u } = this;
		const unit = (c: RGB) => c.map((v) => v / 255);
		gl.uniform3fv(u.uGround, unit(ground));
		gl.uniform3fv(u.uPaper, unit(paper));
		gl.uniform3fv(u.uRed, unit(red));
	}

	draw(f: PlateFrame) {
		const { gl, u } = this;
		gl.uniform1f(u.uTime, f.time);
		gl.uniform1f(u.uPan, f.pan);
		gl.uniform3f(u.uBrush, f.brush.x, f.brush.y, f.brush.push);
		gl.uniform3f(u.uMoon, f.moon.x, f.moon.y, f.moon.r);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	}

	destroy() {
		this.gl.getExtension('WEBGL_lose_context')?.loseContext();
	}
}
