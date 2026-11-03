// A reading drawn as a gauge: a UI extension's code drawing (kind "code").
//
// The app creates <hc-gauge-dial>, sets `host` (an extension's host: who is
// looking, their units, the app's look, Rive) and `thing` (the reading's
// values), and sets `thing` again whenever it changes. A tap asks the app to
// open the device with an `act` event; a drawing never commands anything.
//
// Temperatures arrive in °C, as homeCore keeps them; `host.units.show` gives
// them in the person's units.

const SCALE = {
	temperature: { min: -10, max: 40, unit: '°C' },
	humidity: { min: 0, max: 100, unit: '%' }
};
const R = 42;
const SWEEP = 0.75; // the arc covers 270 degrees
const LENGTH = 2 * Math.PI * R;

const css = `
	:host { display: block; }
	button {
		display: grid; justify-items: center; gap: 2px; width: 100%;
		padding: 12px; border: 1px solid var(--card-line); border-radius: var(--radius, 14px);
		background: var(--surface); color: var(--ink); font: inherit; cursor: pointer;
	}
	svg { width: 120px; height: 120px; }
	.track, .fill { fill: none; stroke-width: 9; stroke-linecap: round; }
	.track { stroke: var(--track-off); }
	.fill { stroke: var(--accent); transition: stroke-dashoffset 0.6s ease; }
	.value { font-family: var(--font-num); font-size: 17px; fill: var(--ink); }
	.name { font-size: 13px; font-weight: 600; }
	.what { font-size: 12px; color: var(--ink-muted); }
	@media (prefers-reduced-motion: reduce) { .fill { transition: none; } }
`;

class GaugeDial extends HTMLElement {
	#host;
	#thing;
	#root = this.attachShadow({ mode: 'open' });
	#stop;

	set host(h) {
		this.#host = h;
		this.#root.adoptedStyleSheets = [h.theme.sheet, sheet()];
		// Draw again if the person changes their units.
		this.#stop?.();
		this.#stop = h.units?.subscribe(() => this.#draw());
	}
	set thing(t) {
		this.#thing = t;
		this.#draw();
	}
	disconnectedCallback() {
		this.#stop?.();
	}

	#draw() {
		const t = this.#thing;
		if (!t || !this.#host) return;
		const kind = typeof t.temperature === 'number' ? 'temperature' : 'humidity';
		const raw = t[kind];
		const scale = SCALE[kind];
		const frac =
			typeof raw === 'number'
				? Math.max(0, Math.min(1, (raw - scale.min) / (scale.max - scale.min)))
				: 0;
		const text =
			typeof raw !== 'number'
				? '—'
				: kind === 'temperature' && this.#host.units
					? this.#host.units.show(raw, scale.unit).text
					: `${Math.round(raw)}%`;
		const arc = LENGTH * SWEEP;
		this.#root.innerHTML = `
			<button type="button" aria-label="${esc(t.name)}: ${esc(text)}">
				<svg viewBox="0 0 100 100" aria-hidden="true">
					<circle class="track" cx="50" cy="50" r="${R}" transform="rotate(135 50 50)"
						stroke-dasharray="${arc} ${LENGTH}"></circle>
					<circle class="fill" cx="50" cy="50" r="${R}" transform="rotate(135 50 50)"
						stroke-dasharray="${arc} ${LENGTH}" stroke-dashoffset="${arc * (1 - frac)}"></circle>
					<text class="value" x="50" y="56" text-anchor="middle">${esc(text)}</text>
				</svg>
				<span class="name">${esc(t.name)}</span>
				<span class="what">${kind === 'temperature' ? 'Temperature' : 'Humidity'}${t.room ? ` · ${esc(t.room)}` : ''}</span>
			</button>`;
		this.#root.querySelector('button').onclick = () =>
			this.dispatchEvent(new CustomEvent('act', { detail: { do: 'open' } }));
	}
}

let made;
const sheet = () => {
	if (!made) {
		made = new CSSStyleSheet();
		made.replaceSync(css);
	}
	return made;
};
const esc = (s) =>
	String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

if (!customElements.get('hc-gauge-dial')) customElements.define('hc-gauge-dial', GaugeDial);
