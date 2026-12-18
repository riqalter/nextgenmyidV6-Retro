<script lang="ts">
	import { motion, onMotionChange } from '$lib/motion.svelte';
	import { onThemeChange } from '$lib/theme.svelte';
	import {
		ART_H,
		ART_W,
		bake,
		hexToRgb,
		panAt,
		PlateRenderer,
		RIDER,
		type RGB
	} from '$lib/gl/landscape';
	import { Rider, stride } from '$lib/gl/rider';

	const SRC = '/images/footer-landscape.webp';

	/** Drawn on twos, like cel animation. Smoother would look wrong in this ink. */
	const FRAME = 1000 / 20;

	const WALK = 26; // art px per second
	const GALLOP = 215;
	const SPUR = 3.6; // seconds
	const PUFF = 0.9; // seconds

	const MOON = { x: 1062, r: 62, from: 440, to: 292, rise: 7 };

	/** rows the rider and the tumbleweed travel along, both clear of scrub */
	const TRAIL = RIDER.y + RIDER.h - 1;
	const LANE = 524;
	const WEED_R = 15;

	let host = $state<HTMLDivElement | undefined>();
	let plateCanvas = $state<HTMLCanvasElement | undefined>();
	let actorCanvas = $state<HTMLCanvasElement | undefined>();
	/** until this flips, the visitor sees the original artwork */
	let live = $state(false);

	/* deterministic PRNG — the same sky for everyone, on every visit */
	let seed = 19840124;
	const rnd = () => {
		seed = (seed * 16807) % 2147483647;
		return (seed - 1) / 2147483646;
	};

	interface Star {
		x: number;
		y: number;
		size: 1 | 2 | 3;
		period: number;
		offset: number;
		wake: number;
	}

	function scatter(ridge: Uint16Array): Star[] {
		const out: Star[] = [];
		while (out.length < 120) {
			const x = Math.floor(rnd() * ART_W);
			const y = Math.floor(30 + rnd() * 300);
			// thin out upward: the sky has to dissolve into the plain footer
			if (y > ridge[x] - 16 || rnd() > (y - 20) / 170) continue;
			const roll = rnd();
			out.push({
				x,
				y,
				size: roll < 0.08 ? 3 : roll < 0.4 ? 2 : 1,
				period: 2.5 + rnd() * 5,
				offset: rnd() * 8,
				wake: rnd() * 2.6
			});
		}
		return out;
	}

	/** A ball of scribble, pre-turned to eight angles. */
	function tumbleweed(ink: string, paper: string): HTMLCanvasElement[] {
		// each twig is an arc off-centre, so turning the ball is visible
		const twigs = Array.from({ length: 15 }, (_, i) => ({
			at: i * 2.4,
			out: WEED_R * (0.2 + (0.5 * ((i * 7) % 15)) / 15),
			r: WEED_R * (0.3 + 0.22 * ((i * 4) % 3)),
			from: i * 4.1,
			span: 2.2 + 0.5 * (i % 3),
			thick: i % 3 ? 1 : 2
		}));
		return Array.from({ length: 8 }, (_, f) => {
			const c = document.createElement('canvas');
			c.width = c.height = WEED_R * 2 + 4;
			const ctx = c.getContext('2d')!;
			const mid = WEED_R + 2;
			const turn = (f / 8) * Math.PI * 2;
			ctx.fillStyle = paper;
			for (let y = 2 - WEED_R; y <= WEED_R - 2; y++) {
				const half = Math.round(Math.sqrt((WEED_R - 2) ** 2 - y * y));
				ctx.fillRect(mid - half, mid + y, half * 2, 1);
			}
			ctx.fillStyle = ink;
			for (const w of twigs) {
				const cx = mid + Math.cos(turn + w.at) * w.out;
				const cy = mid + Math.sin(turn + w.at) * w.out;
				for (let k = 0; k <= 36; k++) {
					const a = turn + w.from + (k / 36) * w.span;
					const x = cx + Math.cos(a) * w.r;
					const y = cy + Math.sin(a) * w.r;
					if (Math.hypot(x - mid, y - mid) > WEED_R) continue;
					ctx.fillRect(Math.round(x), Math.round(y), w.thick, 1);
				}
			}
			return c;
		});
	}

	$effect(() => {
		if (!host || !plateCanvas || !actorCanvas) return;
		const el = host;
		const plateEl = plateCanvas;
		const actorEl = actorCanvas;

		let disposed = false;
		let loading = false;
		let visible = false;
		let raf = 0;
		let last = 0;

		let renderer: PlateRenderer | null = null;
		let ctx: CanvasRenderingContext2D;
		let rider: Rider;
		let stars: Star[] = [];
		let weeds: HTMLCanvasElement[] = [];
		let ink: RGB = [28, 26, 23];
		let paper: RGB = [245, 242, 234];
		let inkCss = '';
		let paperCss = '';

		/** the slice of artwork this viewport can see, in art px */
		const view = { left: 0, right: ART_W, scale: 1, w: 0, h: 0 };

		let t = 0;
		let pan = 0;
		let panTo = 0;
		const brush = { x: -999, y: -999, push: 0 };
		// starts exactly where the engraver put it, so going live is seamless
		const horse = { x: RIDER.x + 42, phase: 0.06, gait: 0, spur: 0 };
		const weed = { x: 0, hop: 0, on: false, next: 4 };
		const meteor = { x: 0, y: 0, at: -9, next: 6 };
		let dust: { x: number; y: number; vx: number; vy: number; born: number; r: number }[] = [];

		function palette() {
			const css = getComputedStyle(el);
			inkCss = css.getPropertyValue('--footer-ground').trim();
			paperCss = css.getPropertyValue('--footer-ink').trim();
			ink = hexToRgb(inkCss, ink);
			paper = hexToRgb(paperCss, paper);
			renderer?.setPalette(ink, paper, hexToRgb(css.getPropertyValue('--red'), [200, 16, 46]));
			weeds = tumbleweed(inkCss, paperCss);
		}

		function measure() {
			view.w = el.clientWidth;
			view.h = el.clientHeight;
			// object-fit: cover, anchored to the bottom
			view.scale = Math.max(view.w / ART_W, view.h / ART_H) || 1;
			const half = view.w / 2 / view.scale;
			view.left = ART_W / 2 - half;
			view.right = ART_W / 2 + half;
		}

		function step(dt: number) {
			t += dt;

			pan += (panTo - pan) * Math.min(1, dt * 4);
			brush.push *= Math.exp(-dt * 3.2);

			// --- rider ---
			const urge = t < horse.spur ? 1 : 0;
			horse.gait += (urge - horse.gait) * Math.min(1, dt * (urge ? 4 : 1.6));
			if (horse.gait < 0.01) horse.gait = 0;
			const dx = (WALK + (GALLOP - WALK) * horse.gait) * dt;
			horse.x += dx;
			horse.phase = (horse.phase + dx / stride(horse.gait)) % 1;
			if (horse.x > view.right + 90) horse.x = view.left - 90;

			if (horse.gait > 0.35) {
				// by distance, not by frame, so a slow machine gets the same trail
				for (let d = 0; d < dx; d += 4) {
					const low = rnd();
					dust.push({
						x: horse.x - 14 - d - rnd() * 14,
						y: TRAIL - 1 - low * 7,
						vx: 30 + rnd() * 50,
						vy: -3 - rnd() * 12,
						born: t - rnd() * 0.12,
						r: 5.5 - low * 3 + rnd() * 1.5
					});
				}
			}
			dust = dust.filter((p) => t - p.born < PUFF);
			for (const p of dust) {
				// kicked forward with the horse, then left behind
				p.vx *= Math.exp(-dt * 4);
				p.x += p.vx * dt;
				p.y += p.vy * dt;
			}

			// --- tumbleweed ---
			if (!weed.on && t > weed.next) {
				weed.on = true;
				weed.x = view.left - 40;
			}
			if (weed.on) {
				weed.x += (92 + 34 * Math.sin(t * 1.3)) * dt;
				weed.hop = Math.abs(Math.sin(weed.x * 0.021)) * (9 + 7 * Math.sin(weed.x * 0.008));
				if (weed.x > view.right + 40) {
					weed.on = false;
					weed.next = t + 9 + rnd() * 12;
				}
			}

			// --- meteor ---
			if (t > meteor.next) {
				meteor.at = t;
				meteor.x = view.left + (0.15 + rnd() * 0.6) * (view.right - view.left);
				meteor.y = Math.max(60, ART_H - view.h / view.scale + 10) + rnd() * 40;
				meteor.next = t + 8 + rnd() * 10;
			}
		}

		/** canvas arcs are antialiased; this one is not */
		function disc(x: number, y: number, r: number) {
			for (let j = -r; j <= r; j++) {
				const half = Math.round(Math.sqrt(r * r - j * j));
				if (y + j <= TRAIL + 1) ctx.fillRect(x - half, y + j, half * 2, 1);
			}
		}

		function stipple(x: number, y: number, r: number) {
			const n = Math.max(6, Math.round(r * 2.6));
			for (let k = 0; k < n; k++) {
				const a = (k / n) * Math.PI * 2;
				const py = Math.round(y + Math.sin(a) * r);
				if (py <= TRAIL + 1) ctx.fillRect(Math.round(x + Math.cos(a) * r), py, 2, 1);
			}
		}

		function moonY() {
			const k = Math.min(1, t / MOON.rise);
			return Math.round(MOON.from + (MOON.to - MOON.from) * (1 - (1 - k) ** 3));
		}

		function paint() {
			if (!renderer) return;
			const my = moonY();
			renderer.draw({ time: t, pan, brush, moon: { x: MOON.x, y: my, r: MOON.r } });

			ctx.clearRect(0, 0, ART_W, ART_H);
			ctx.fillStyle = paperCss;
			for (const s of stars) {
				if (t < s.wake) continue;
				if (Math.hypot(s.x - MOON.x, s.y - my) < MOON.r + 8) continue;
				const beat = (t + s.offset) % s.period;
				if (s.size === 3) {
					// the few bright ones flare into a cross
					ctx.fillRect(s.x, s.y, 2, 2);
					if (beat > 0.5) {
						ctx.fillRect(s.x - 2, s.y, 6, 2);
						ctx.fillRect(s.x, s.y - 2, 2, 6);
					}
				} else if (beat > 0.28) {
					ctx.fillRect(s.x, s.y, s.size === 2 ? 3 : 2, 2);
				}
			}

			const age = (t - meteor.at) / 0.7;
			if (age < 1) {
				for (let k = 0; k < 26; k++) {
					// the tail breaks into dashes rather than fading
					if (k > 9 && k % 2) continue;
					if (k > 18 && k % 3) continue;
					const d = age * 210 - k * 4;
					if (d > 0) ctx.fillRect(Math.round(meteor.x + d), Math.round(meteor.y + d * 0.34), 3, 2);
				}
			}

			const ground = panAt(horse.x, TRAIL, pan);

			// Dust the way an engraver would cut it: scalloped clouds of paper with
			// a stippled rim. All rims go down first, so the puffs merge.
			for (const rim of [true, false]) {
				ctx.fillStyle = rim ? inkCss : paperCss;
				for (const p of dust) {
					const age = (t - p.born) / PUFF;
					// swells fast, then shrinks to nothing; never fades
					const r = Math.round(p.r * Math.min(1, age * 5 + 0.4) * (1 - age ** 2));
					if (r < 1) continue;
					const x = Math.round(p.x) + ground;
					const y = Math.round(p.y);
					if (rim) stipple(x, y, r + 1);
					else disc(x, y, r);
				}
			}

			rider.pose(horse.phase, horse.gait, ink, paper);
			ctx.drawImage(
				rider.canvas,
				Math.round(horse.x) - rider.anchor.x + ground,
				TRAIL - rider.anchor.y
			);

			if (weed.on) {
				ctx.fillStyle = inkCss;
				const x = Math.round(weed.x) + panAt(weed.x, LANE, pan);
				const turn = Math.floor((weed.x / (Math.PI * 2 * WEED_R)) * 8);
				// the shadow stays on the ground and shrinks as the ball leaves it
				const s = Math.round(WEED_R - weed.hop * 0.45);
				for (let i = -s; i < s; i += 3) ctx.fillRect(x + i, LANE + 1, 2, 1);
				ctx.drawImage(
					weeds[((turn % 8) + 8) % 8],
					x - WEED_R - 2,
					LANE - WEED_R * 2 - 2 - Math.round(Math.max(0, weed.hop))
				);
			}
		}

		function loop(now: number) {
			raf = requestAnimationFrame(loop);
			const since = now - last;
			if (since < FRAME - 4) return;
			last = now;
			// a backgrounded tab returns with a huge delta; don't teleport
			step(Math.min(since, 120) / 1000);
			paint();
		}

		function update() {
			const run = motion.enabled && visible && !document.hidden && renderer !== null;
			if (run && !raf) {
				last = performance.now();
				paint();
				live = true;
				raf = requestAnimationFrame(loop);
			} else if (!run && raf) {
				cancelAnimationFrame(raf);
				raf = 0;
			}
			if (!motion.enabled || !renderer) live = false;
		}

		/** Nothing is decoded or compiled until someone with motion on gets near. */
		async function load() {
			if (loading || renderer || !motion.enabled) return;
			loading = true;
			try {
				const img = new Image();
				img.src = SRC;
				await img.decode();
				if (disposed) return;
				const plate = bake(img);
				const context = actorEl.getContext('2d');
				if (!plate || !context) return;
				actorEl.width = ART_W;
				actorEl.height = ART_H;
				ctx = context;
				rider = new Rider(plate.rider);
				stars = scatter(plate.ridge);
				renderer = PlateRenderer.create(plateEl, plate);
				palette();
				measure();
				update();
			} catch {
				// the still is already on screen; there is nothing to recover
			}
		}

		const near = new IntersectionObserver(
			([e]) => {
				if (e.isIntersecting) load();
			},
			{ rootMargin: '600px' }
		);
		near.observe(el);

		const io = new IntersectionObserver(([e]) => {
			visible = e.isIntersecting;
			update();
		});
		io.observe(el);

		const ro = new ResizeObserver(measure);
		ro.observe(el);

		const toArt = (e: PointerEvent) => {
			const box = el.getBoundingClientRect();
			return {
				x: (e.clientX - box.left - view.w / 2) / view.scale + ART_W / 2,
				y: (e.clientY - box.top - view.h) / view.scale + ART_H
			};
		};

		const onMove = (e: PointerEvent) => {
			if (e.pointerType === 'touch') return;
			const p = toArt(e);
			panTo = -((p.x - ART_W / 2) / ((view.right - view.left) / 2));
			if (brush.x > -900) {
				brush.push = Math.max(-16, Math.min(16, brush.push + (p.x - brush.x) * 0.22));
			}
			brush.x = p.x;
			brush.y = p.y;
			// ride up too close and the horse takes off
			if (Math.abs(p.x - horse.x) < 60 && Math.abs(p.y - (TRAIL - 28)) < 44) {
				horse.spur = t + SPUR;
			}
		};
		const onLeave = () => {
			panTo = 0;
			brush.x = -999;
		};
		const onClick = () => {
			horse.spur = t + SPUR;
		};
		el.addEventListener('pointermove', onMove);
		el.addEventListener('pointerleave', onLeave);
		el.addEventListener('click', onClick);

		const onLost = () => {
			renderer = null;
			update();
		};
		plateEl.addEventListener('webglcontextlost', onLost);
		document.addEventListener('visibilitychange', update);

		const offMotion = onMotionChange(() => {
			load();
			update();
		});
		const offTheme = onThemeChange(() => {
			if (!renderer) return;
			palette();
			paint();
		});

		return () => {
			disposed = true;
			cancelAnimationFrame(raf);
			near.disconnect();
			io.disconnect();
			ro.disconnect();
			el.removeEventListener('pointermove', onMove);
			el.removeEventListener('pointerleave', onLeave);
			el.removeEventListener('click', onClick);
			plateEl.removeEventListener('webglcontextlost', onLost);
			document.removeEventListener('visibilitychange', update);
			offMotion();
			offTheme();
			renderer?.destroy();
		};
	});
</script>

<div class="footer-landscape" class:live bind:this={host} aria-hidden="true">
	<div class="still"></div>
	<canvas bind:this={plateCanvas}></canvas>
	<canvas bind:this={actorCanvas}></canvas>
</div>

<style>
	.footer-landscape {
		position: relative;
		height: clamp(14rem, 30vw, 30rem);
		margin-top: -1rem;
		overflow: hidden;
	}

	.still {
		height: 100%;
		background: var(--footer-ink);
		/* Luminance turns the white terrain into paper and lets the sky and
		   engraving reveal the footer ground. No fixed image colors. */
		mask-image: url('/images/footer-landscape.webp');
		mask-mode: luminance;
		mask-size: cover;
		mask-position: center bottom;
		mask-repeat: no-repeat;
	}

	canvas {
		display: none;
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: center bottom;
		pointer-events: none;
	}

	.live canvas {
		display: block;
	}

	.live .still {
		visibility: hidden;
	}

	@media (max-width: 560px) {
		.footer-landscape {
			margin-top: 0;
		}
	}

	@media (forced-colors: active) {
		.footer-landscape {
			display: none;
		}
	}
</style>
