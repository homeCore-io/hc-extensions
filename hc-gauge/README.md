# hc-gauge

Readings drawn as a gauge: a temperature or humidity on a dial, in the
person's own units. Choose it in a look's Drawings, in the Readings row.

It's the example of a UI extension made of code (`"kind": "code"`): one
JavaScript module, `gauge.js`, that defines the custom element
`hc-gauge-dial`. The app gives it:

- `host`, an extension's host: who is looking, their units
  (`host.units.show(21.5, '°C')` → `70.7°F`), the app's look
  (`host.theme.sheet`, and its colors as CSS custom properties), Rive's
  runtime (`host.rive`), and `host.fileUrl(path)` for the extension's own files.
- `thing`, the reading's values in plain names (`name`, `room`,
  `temperature` in °C, `humidity`, `state`, …), set again whenever it changes.

A tap dispatches `act` with `{ do: 'open' }` and the app opens the device. A
drawing never commands anything, and `host` has nothing that could.

Code in an extension runs in the browser of everyone who sees a look that
uses it, so only those who may install plugins can install one.
