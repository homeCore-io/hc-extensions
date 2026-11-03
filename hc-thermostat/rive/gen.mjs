// Writes scene.rml: the animated thermostat. Run with `node gen.mjs`.
// Generated because the mood layer needs a transition between every pair of
// states, and the embers and flakes each need their own offset keys.
import { writeFileSync } from 'node:fs';

const C = 120; // the dial's center
const R = 96; // the ring's radius
const SWEEP = 0.75; // the ring covers 270 degrees
const START = (135 * Math.PI) / 180; // and starts at the bottom left
// An ellipse path starts at 12 o'clock, a quarter turn before 3, where angles start.
const RING = START + Math.PI / 2;

// Ids. Everything a reference names gets one; the rest are written back by rive.
let next = 1;
const id = () => `0:${next++}`;
const VM = id();
const P = {
	heating: id(),
	cooling: id(),
	on: id(),
	temperature: id(),
	target: id(),
	low: id(),
	high: id(),
	moving: id(),
	pulse: id()
};
const INST = id();
const ART = id();
const STYLE = id();
const SM = id();
const FONT_NUM = id();
const FONT_TEXT = id();
const path = (p) => `${VM}-${P[p]}`;

// Converters.
const FRAC = id(); // target to 0..1 along the scale
const ARC = id(); // fraction to trim end
const ANGLE = id(); // fraction to knob rotation
const EASE = id(); // eases a change over 0.6 s
const ARC_EASED = id();
const ANGLE_EASED = id();
const READ = id(); // a number as text: 67, 21.5

const objs = {};
for (const n of [
	'dial', 'heatGlow', 'coolGlow', 'coreHeat', 'coreCool', 'arcColor', 'knob', 'knobPaint',
	'setRow', 'offRow', 'embers', 'flakes', 'numStyle', 'degStyle', 'labelStyle', 'smallStyle'
])
	objs[n] = id();
const EMBERS = 6;
const FLAKES = 6;
const ember = Array.from({ length: EMBERS }, id);
const flake = Array.from({ length: FLAKES }, id);

const anim = {};
for (const n of ['off', 'idle', 'heat', 'cool', 'rest', 'heatLoop', 'coolLoop', 'calm', 'breathe'])
	anim[n] = id();
const st = {};
for (const n of ['off', 'idle', 'heat', 'cool', 'rest', 'heatLoop', 'coolLoop', 'calm', 'breathe'])
	st[n] = id();

// --- helpers ---
const bool = (p) =>
	`<BindablePropertyBoolean><DataBindContext sourcePathIds="${path(p)}" propertyKey="634"/></BindablePropertyBoolean>`;
const when = (p, v) =>
	`<TransitionViewModelCondition opValue="equal"><TransitionPropertyViewModelComparator>${bool(p)}</TransitionPropertyViewModelComparator><TransitionValueBooleanComparator value="${v}"/></TransitionViewModelCondition>`;
const go = (to, ms, conds) =>
	`<StateTransition stateToId="${to}" duration="${ms}">${conds.join('')}</StateTransition>`;
const key = (obj, prop, frames, type = 'KeyFrameDouble') =>
	`<KeyedObject objectId="${obj}"><KeyedProperty property="${prop}">${frames
		.map(
			([f, v, i = 'linear']) =>
				`<${type} frame="${f}" value="${v}" interpolationType="${type === 'KeyFrameDouble' ? i : 'hold'}"/>`
		)
		.join('')}</KeyedProperty></KeyedObject>`;
const pose = (name, aid, k) =>
	`<LinearAnimation duration="1" name="${name}" id="${aid}">${k.join('')}</LinearAnimation>`;
const fill = (c) => `<Fill><SolidColor colorValue="${c}"/></Fill>`;
const radial = (r, stops) =>
	`<Fill><RadialGradient startX="0" startY="0" endX="${r}" endY="0">${stops
		.map(([c, p]) => `<GradientStop colorValue="${c}" position="${p}"/>`)
		.join('')}</RadialGradient></Fill>`;

// --- the moods: off, idle, heating, cooling ---
const ARC_COLOR = { off: 'FF3A414D', idle: 'FF9AA4B2', heat: 'FFFF8A4C', cool: 'FF6FB3E6' };
const moodPose = (m) => [
	key(objs.arcColor, 'colorValue', [[0, ARC_COLOR[m]]], 'KeyFrameColor'),
	key(objs.heatGlow, 'opacity', [[0, m === 'heat' ? 1 : 0]]),
	key(objs.coolGlow, 'opacity', [[0, m === 'cool' ? 1 : 0]]),
	key(objs.coreHeat, 'opacity', [[0, m === 'heat' ? 1 : 0]]),
	key(objs.coreCool, 'opacity', [[0, m === 'cool' ? 1 : 0]]),
	key(objs.setRow, 'opacity', [[0, m === 'off' ? 0 : 1]]),
	key(objs.offRow, 'opacity', [[0, m === 'off' ? 1 : 0]]),
	key(objs.knob, 'opacity', [[0, m === 'off' ? 0.35 : 1]])
];
// What each mood requires of the data. A transition into it needs all of these.
const MOOD = {
	off: [['on', false]],
	idle: [['on', true], ['heating', false], ['cooling', false]],
	heat: [['on', true], ['heating', true]],
	cool: [['on', true], ['cooling', true], ['heating', false]]
};
const moods = Object.keys(MOOD);
const moodX = { off: 160, idle: 360, heat: 560, cool: 760 };
const moodStates = moods
	.map(
		(m) =>
			`<AnimationState x="${moodX[m]}" y="0" animationId="${anim[m]}" id="${st[m]}">${moods
				.filter((o) => o !== m)
				.map((o) => go(st[o], 600, MOOD[o].map(([p, v]) => when(p, v))))
				.join('')}</AnimationState>`
	)
	.join('');

// --- the loops: heat shimmers up while heating, flakes fall while cooling ---
const T = 144; // 2.4 s at 60 fps
// A track that runs a 0..1 cycle starting at `phase`, sampled over 0..T. Where
// the cycle passes 1 it jumps back to 0, between two keys a frame apart; one
// that starts at 0 runs the whole cycle and jumps as the loop restarts.
const cycle = (phase, at) => {
	const cut = Math.round((1 - phase) * T);
	const wraps = cut > 0 && cut < T;
	const frames = new Set();
	for (let f = 0; f <= T; f += 6) frames.add(f);
	frames.add(T);
	if (wraps) frames.add(cut - 1).add(cut);
	return [...frames]
		.sort((x, y) => x - y)
		.map((f) => {
			const u = phase + f / T;
			return [f, at(!wraps || f < cut ? Math.min(u, 1) : u - 1)];
		});
};
const fade = (u) => (u < 0.4 ? (u / 0.4) * 0.9 : 0.9 * (1 - (u - 0.4) / 0.6));
const loopKeys = (ids, rise) =>
	ids.flatMap((oid, i) => {
		const phase = i / ids.length;
		// Heat rises from the gap at the foot of the ring; frost falls from the top.
		const y = (u) => (rise ? 236 - 50 * u : 56 + 64 * u).toFixed(2);
		const rot = (u) => (u * Math.PI * 0.5).toFixed(4);
		const k = [key(oid, 'y', cycle(phase, y)), key(oid, 'opacity', cycle(phase, (u) => fade(u).toFixed(3)))];
		if (!rise) k.push(key(oid, 'rotation', cycle(phase, rot)));
		return k;
	});
const breathe = [
	[0, 1, 'cubic'],
	[T / 2, 1.035, 'cubic'],
	[T, 1]
];
const scaled = (frames) =>
	`<KeyedObject objectId="${objs.dial}">${['scaleX', 'scaleY']
		.map(
			(p) =>
				`<KeyedProperty property="${p}">${frames
					.map(
						([f, v, i = 'linear']) =>
							`<KeyFrameDouble frame="${f}" value="${v}" interpolationType="${i}">${i === 'cubic' ? '<CubicEaseInterpolator x1="0.42" y1="0" x2="0.58" y2="1"/>' : ''}</KeyFrameDouble>`
					)
					.join('')}</KeyedProperty>`
		)
		.join('')}</KeyedObject>`;
const loop = (name, aid, rising) =>
	`<LinearAnimation loopValue="loop" duration="${T}" name="${name}" id="${aid}">${[
		key(objs.embers, 'opacity', [[0, rising ? 1 : 0]]),
		key(objs.flakes, 'opacity', [[0, rising ? 0 : 1]]),
		...loopKeys(rising ? ember : flake, rising)
	].join('')}</LinearAnimation>`;
const rest = pose('Rest', anim.rest, [
	key(objs.embers, 'opacity', [[0, 0]]),
	key(objs.flakes, 'opacity', [[0, 0]])
]);
// The dial breathes while it works, if `pulse` (an option the look offers).
const calm = pose('Calm', anim.calm, [scaled([[0, 1]])]);
const breatheLoop = `<LinearAnimation loopValue="loop" duration="${T}" name="Breathe" id="${anim.breathe}">${scaled(breathe)}</LinearAnimation>`;
const working = (p) => [when('moving', true), when('pulse', true), when('on', true), when(p, true)];
const pulseStates = `
<AnimationState x="160" y="400" animationId="${anim.calm}" id="${st.calm}">
	${go(st.breathe, 400, working('heating'))}
	${go(st.breathe, 400, working('cooling'))}
</AnimationState>
<AnimationState x="360" y="400" animationId="${anim.breathe}" id="${st.breathe}">
	${go(st.calm, 500, [when('moving', false)])}
	${go(st.calm, 500, [when('pulse', false)])}
	${go(st.calm, 500, [when('on', false)])}
	${go(st.calm, 500, [when('heating', false), when('cooling', false)])}
</AnimationState>`;
const loopStates = `
<AnimationState x="160" y="200" animationId="${anim.rest}" id="${st.rest}">
	${go(st.heatLoop, 400, [when('moving', true), when('on', true), when('heating', true)])}
	${go(st.coolLoop, 400, [when('moving', true), when('on', true), when('cooling', true), when('heating', false)])}
</AnimationState>
<AnimationState x="360" y="200" animationId="${anim.heatLoop}" id="${st.heatLoop}">
	${go(st.rest, 500, [when('moving', false)])}
	${go(st.rest, 500, [when('on', false)])}
	${go(st.rest, 500, [when('heating', false)])}
</AnimationState>
<AnimationState x="560" y="200" animationId="${anim.coolLoop}" id="${st.coolLoop}">
	${go(st.rest, 500, [when('moving', false)])}
	${go(st.rest, 500, [when('on', false)])}
	${go(st.rest, 500, [when('cooling', false)])}
	${go(st.heatLoop, 400, [when('heating', true)])}
</AnimationState>`;

// --- the drawing. The first declared paints on top. ---
// A wisp of heat: a short soft wave, 20 tall, bending one way or the other.
const wave = (dir) =>
	[0, 1, 2, 3, 4]
		.map(
			(k) =>
				`<CubicMirroredVertex x="${(k % 2 ? dir * 2.4 * (k === 1 ? 1 : -1) : 0).toFixed(1)}" y="${(-5 * k).toFixed(1)}" rotation="${(-Math.PI / 2).toFixed(4)}" distance="3.4"/>`
		)
		.join('');
const emberShapes = ember
	.map(
		(oid, i) =>
			`<Shape x="${(94 + i * 10.5).toFixed(1)}" y="236" opacity="0" name="Shimmer ${i + 1}" id="${oid}"><PointsPath isClosed="false">${wave(i % 2 ? 1 : -1)}</PointsPath><Stroke thickness="2.2" cap="round"><SolidColor colorValue="${i % 2 ? 'FFFFB27A' : 'FFFF8A4C'}"/></Stroke></Shape>`
	)
	.join('');
const flakeShapes = flake
	.map(
		(oid, i) =>
			`<Shape x="${(70 + i * 20).toFixed(0)}" y="56" opacity="0" name="Flake ${i + 1}" id="${oid}"><Star points="6" innerRadius="0.35" width="${i % 2 ? 9 : 12}" height="${i % 2 ? 9 : 12}"/>${fill('E6CFE8FA')}</Shape>`
	)
	.join('');
// The readouts: INSIDE, the temperature, and Set to (or Off).
const center = (y, name, oid, inner) =>
	`<Text x="${C}" y="${y}" sizingValue="autoWidth" originX="0.5" originY="0.5" name="${name}"${oid ? ` id="${oid}"` : ''}>${inner}</Text>`;
const style = (sid, font, family, face, size, color, extra = '') =>
	`<TextStylePaint fontSize="${size}" fontAssetId="${font}" familyName="${family}" styleName="${face}" ${extra} name="${sid}" id="${sid}">${fill(color)}</TextStylePaint>`;
const readouts = [
	center(
		82,
		'Inside',
		null,
		`<TextStylePaint fontSize="10.5" letterSpacing="1.5" fontAssetId="${FONT_TEXT}" familyName="Figtree" styleName="Medium" name="Label">${fill('FFC9CFD8')}</TextStylePaint>`.replace(
			'name="Label">',
			`name="Label" id="${objs.labelStyle}">`
		) + `<TextValueRun styleId="${objs.labelStyle}" text="INSIDE"/>`
	),
	center(
		118,
		'Temperature',
		null,
		style(objs.numStyle, FONT_NUM, 'IBM Plex Mono', 'Regular', 46, 'FFEEF1F5') +
			`<TextValueRun styleId="${objs.numStyle}" text="67" name="Value"><DataBindContext sourcePathIds="${path('temperature')}" propertyKey="268" converterId="${READ}"/></TextValueRun>` +
			`<TextValueRun styleId="${objs.numStyle}" text="°" name="Degree"/>`
	),
	center(
		154,
		'Set to',
		objs.setRow,
		style(objs.smallStyle, FONT_TEXT, 'Figtree', 'Medium', 12.5, 'FFC9CFD8') +
			`<TextValueRun styleId="${objs.smallStyle}" text="Set to " name="Words"/>` +
			`<TextValueRun styleId="${objs.smallStyle}" text="70" name="Target"><DataBindContext sourcePathIds="${path('target')}" propertyKey="268" converterId="${READ}"/></TextValueRun>` +
			`<TextValueRun styleId="${objs.smallStyle}" text="°" name="Degree"/>`
	),
	center(
		154,
		'Off',
		objs.offRow,
		style(objs.degStyle, FONT_TEXT, 'Figtree', 'Medium', 12.5, 'FF9AA4B2') +
			`<TextValueRun styleId="${objs.degStyle}" text="Off" name="Words"/>`
	)
].join('');

// The ring: a track, and an arc to the target. Rotated so 0 sits at the bottom left.
const ring = (name, color, end) =>
	`<Shape x="${C}" y="${C}" rotation="${RING.toFixed(6)}" name="${name}"><Ellipse width="${2 * R}" height="${2 * R}"/><Stroke thickness="12" cap="round"><SolidColor colorValue="${color}"/><TrimPath start="0" end="${end}"/></Stroke></Shape>`;
const arc = `<Shape x="${C}" y="${C}" rotation="${RING.toFixed(6)}" name="Arc"><Ellipse width="${2 * R}" height="${2 * R}"/><Stroke thickness="12" cap="round"><SolidColor colorValue="${ARC_COLOR.heat}" id="${objs.arcColor}"/><TrimPath start="0" end="${(0.5 * SWEEP).toFixed(3)}"><DataBindContext sourcePathIds="${path('target')}" propertyKey="115" converterId="${ARC_EASED}"/></TrimPath></Stroke></Shape>`;
const knob = `<Node x="${C}" y="${C}" rotation="${(START + 0.5 * SWEEP * 2 * Math.PI).toFixed(6)}" name="Knob" id="${objs.knob}"><DataBindContext sourcePathIds="${path('target')}" propertyKey="15" converterId="${ANGLE_EASED}"/><Shape x="${R}" y="0" name="Knob dot"><Ellipse width="18" height="18"/>${fill('FFFFFFFF')}</Shape></Node>`;

const artboard = `
<Artboard defaultStateMachineId="${SM}" styleId="${STYLE}" viewModelId="${VM}" viewModelInstanceId="${INST}" width="240" height="240" name="Thermostat" id="${ART}">
	<LayoutComponentStyle name="Thermostat Style" id="${STYLE}"/>
	<Node x="${C}" y="${C}" name="Dial" id="${objs.dial}">
		<Node x="${-C}" y="${-C}" name="Dial parts">
			${readouts}
			${knob}
			${arc}
			${ring('Track', 'FF262C37', SWEEP)}
			<Node name="Embers" opacity="0" id="${objs.embers}">${emberShapes}</Node>
			<Node name="Flakes" opacity="0" id="${objs.flakes}">${flakeShapes}</Node>
			<Shape x="${C}" y="${C}" opacity="0" name="Core heat" id="${objs.coreHeat}"><Ellipse width="140" height="140"/>${radial(70, [['59FF8C50', 0], ['00FF8C50', 1]])}</Shape>
			<Shape x="${C}" y="${C}" opacity="0" name="Core cool" id="${objs.coreCool}"><Ellipse width="140" height="140"/>${radial(70, [['4D6FB3E6', 0], ['006FB3E6', 1]])}</Shape>
			<Shape x="${C}" y="${C}" name="Core"><Ellipse width="140" height="140"/>${fill('FF12161C')}</Shape>
		</Node>
	</Node>
	<Shape x="${C}" y="${C + 70}" opacity="0" name="Heat glow" id="${objs.heatGlow}"><Ellipse width="240" height="200"/>${radial(120, [['47FF783C', 0], ['00FF783C', 1]])}</Shape>
	<Shape x="${C}" y="${C - 70}" opacity="0" name="Cool glow" id="${objs.coolGlow}"><Ellipse width="240" height="200"/>${radial(120, [['406FB3E6', 0], ['006FB3E6', 1]])}</Shape>

	<StateMachine name="Main" id="${SM}">
		<StateMachineLayer name="Mood">
			<AnyState x="160" y="-160"/>
			<ExitState x="360" y="-160"/>
			<EntryState x="0" y="0">
				${moods.map((m) => go(st[m], 0, MOOD[m].map(([p, v]) => when(p, v)))).join('')}
			</EntryState>
			${moodStates}
		</StateMachineLayer>
		<StateMachineLayer name="Loops">
			<AnyState x="160" y="360"/>
			<ExitState x="360" y="360"/>
			<EntryState x="0" y="200">${go(st.rest, 0, [])}</EntryState>
			${loopStates}
		</StateMachineLayer>
		<StateMachineLayer name="Pulse">
			<AnyState x="160" y="560"/>
			<ExitState x="360" y="560"/>
			<EntryState x="0" y="400">${go(st.calm, 0, [])}</EntryState>
			${pulseStates}
		</StateMachineLayer>
	</StateMachine>

	${moods.map((m) => pose(m[0].toUpperCase() + m.slice(1), anim[m], moodPose(m))).join('')}
	${rest}
	${calm}
	${breatheLoop}
	${loop('Heat loop', anim.heatLoop, true)}
	${loop('Cool loop', anim.coolLoop, false)}
</Artboard>`;

// target -> where it sits on the scale, 0..1: (target - low) / (high - low), clamped.
const bound = (p) =>
	`<FormulaTokenValue><DataBindContext sourcePathIds="${path(p)}" propertyKey="777"/></FormulaTokenValue>`;
const converters = `
<DataConverterFormula name="Along the scale" id="${FRAC}">
	<FormulaTokenFunction functionType="0"/>
	<FormulaTokenValue operationValue="1"/>
	<FormulaTokenArgumentSeparator/>
	<FormulaTokenFunction functionType="1"/>
	<FormulaTokenValue operationValue="0"/>
	<FormulaTokenArgumentSeparator/>
	<FormulaTokenParenthesisOpen/>
	<FormulaTokenInput/>
	<FormulaTokenOperation operationType="1"/>
	${bound('low')}
	<FormulaTokenParenthesisClose/>
	<FormulaTokenOperation operationType="3"/>
	<FormulaTokenParenthesisOpen/>
	${bound('high')}
	<FormulaTokenOperation operationType="1"/>
	${bound('low')}
	<FormulaTokenParenthesisClose/>
	<FormulaTokenParenthesisClose/>
	<FormulaTokenParenthesisClose/>
</DataConverterFormula>
<DataConverterOperationValue operationType="2" operationValue="${SWEEP}" name="To the arc" id="${ARC}"/>
<DataConverterRangeMapper minInput="0" maxInput="1" minOutput="${START.toFixed(6)}" maxOutput="${(START + SWEEP * 2 * Math.PI).toFixed(6)}" name="To the knob" id="${ANGLE}"/>
<DataConverterInterpolator interpolationType="cubic" duration="0.6" name="Ease" id="${EASE}"><CubicEaseInterpolator x1="0.25" y1="0.1" x2="0.25" y2="1"/></DataConverterInterpolator>
<DataConverterGroup name="Arc" id="${ARC_EASED}">
	<DataConverterGroupItem converterId="${FRAC}"/>
	<DataConverterGroupItem converterId="${EASE}"/>
	<DataConverterGroupItem converterId="${ARC}"/>
</DataConverterGroup>
<DataConverterGroup name="Knob" id="${ANGLE_EASED}">
	<DataConverterGroupItem converterId="${FRAC}"/>
	<DataConverterGroupItem converterId="${EASE}"/>
	<DataConverterGroupItem converterId="${ANGLE}"/>
</DataConverterGroup>
<DataConverterToString decimals="1" round="true" trailingZeros="true" name="Reading" id="${READ}"/>`;

const vm = `
<ViewModel defaultInstanceId="${INST}" name="Thermostat" id="${VM}">
	<ViewModelPropertyBoolean name="heating" id="${P.heating}"/>
	<ViewModelPropertyBoolean name="cooling" id="${P.cooling}"/>
	<ViewModelPropertyBoolean name="on" id="${P.on}"/>
	<ViewModelPropertyNumber name="temperature" id="${P.temperature}"/>
	<ViewModelPropertyNumber name="target" id="${P.target}"/>
	<ViewModelPropertyNumber name="low" id="${P.low}"/>
	<ViewModelPropertyNumber name="high" id="${P.high}"/>
	<ViewModelPropertyBoolean name="moving" id="${P.moving}"/>
	<ViewModelPropertyBoolean name="pulse" id="${P.pulse}"/>
	<ViewModelInstance exports="true" name="Default" id="${INST}">
		<ViewModelInstanceBoolean propertyValue="true" viewModelPropertyId="${P.heating}"/>
		<ViewModelInstanceBoolean propertyValue="false" viewModelPropertyId="${P.cooling}"/>
		<ViewModelInstanceBoolean propertyValue="true" viewModelPropertyId="${P.on}"/>
		<ViewModelInstanceNumber propertyValue="67" viewModelPropertyId="${P.temperature}"/>
		<ViewModelInstanceNumber propertyValue="70" viewModelPropertyId="${P.target}"/>
		<ViewModelInstanceNumber propertyValue="50" viewModelPropertyId="${P.low}"/>
		<ViewModelInstanceNumber propertyValue="90" viewModelPropertyId="${P.high}"/>
		<ViewModelInstanceBoolean propertyValue="true" viewModelPropertyId="${P.moving}"/>
		<ViewModelInstanceBoolean propertyValue="true" viewModelPropertyId="${P.pulse}"/>
	</ViewModelInstance>
</ViewModel>`;

const assets = `
<FontAsset file="IBMPlexMono-Regular.ttf" name="IBM Plex Mono" id="${FONT_NUM}"/>
<FontAsset file="Figtree-Medium.ttf" name="Figtree" id="${FONT_TEXT}"/>`;

writeFileSync(
	new URL('./scene.rml', import.meta.url),
	`<Rive version="1" kind="fragment">${artboard}${converters}${vm}${assets}\n</Rive>\n`
);
