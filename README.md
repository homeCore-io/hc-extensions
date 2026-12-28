# hc-extensions

Drawings and cards for homeCore's web app, made by the homeCore project. Each
directory is one extension.

<img src="hc-gauge/preview.png" alt="The gauge extension drawing a reading" width="220">

An extension changes how something looks, never what it does. It is a bundle of
elements (drawings, cards, buttons and the like) that the app's looks can
choose. It has no device logic and never commands anything: a tap goes to the
card holding it.

Install one in the app under Settings › Extensions. The animated thermostat
in motion: [hc-thermostat/preview.mp4](hc-thermostat/preview.mp4).

| Extension                         | Draws       | Made with |
| --------------------------------- | ----------- | --------- |
| [hc-thermostat](hc-thermostat/)   | thermostats | Rive      |
| [hc-gauge](hc-gauge/)             | readings    | code      |

Using them is in the docs under
[Extensions](https://homecore.io/docs/web-ui/extensions), and making one under
[Making a UI extension](https://homecore.io/docs/web-ui/making-extensions).

## An extension's manifest

The app reads `extension.json` to learn what each element draws.

```json
{
	"id": "hc-thermostat",
	"name": "Animated thermostat",
	"version": "0.1.0",
	"values": 1,
	"elements": [
		{
			"id": "dial",
			"kind": "rive",
			"label": "Animated",
			"draws": "climate",
			"file": "thermostat.riv",
			"stateMachine": "Main"
		}
	]
}
```

- `id` matches the extension's directory.
- `description` and `category` are what the app's Catalog shows and groups
  it by; a release sends them to the registry.
- `preview` is a picture or short silent video of how it looks (`.png`,
  `.jpg`, `.webp`, `.gif`, `.mp4` or `.webm`, square works best), which the
  Catalog shows before installing. `hc-thermostat/preview.sh` renders one from
  the `.riv` itself.
- `min_app` is the oldest app that can use it (code needs `0.1.47`); an
  older app's Catalog says so instead of offering it.
- `values` is the version of the values the app gives its drawings. An app
  that only knows an older version skips the extension.
- Each element names its `kind`, the look family it `draws`, and a `label`:
  - `rive`: its `file`, with an optional `artboard` and `stateMachine`
    (the file's defaults otherwise);
  - `code`: its `module` (a `.js` file) and the custom `element` it defines.
    See [hc-gauge](hc-gauge/) for what the element is given.
- An element may offer `options`, on-or-off choices shown under it in the look
  editor: `{ "id": "pulse", "label": "Pulse while it works", "type": "boolean",
  "default": true }`. A Rive file gets each as a view model boolean of the same
  name; code gets them as `options`.

## Code drawings

A code element's module runs in the browser of everyone who sees a look that
uses it, so only those who may install plugins can install the extension. The
element is given `host` (who is looking, their units, the app's look, Rive's
runtime as `host.rive`, and `host.fileUrl(path)`), `thing`, and for
thermostats `values` (below). It asks for a tap with an `act` event and never
commands anything. The app serves the extension's files of known types
(`.js`, `.css`, `.riv`, pictures, fonts, …) by relative path, so a module can
import its own.

## Rive drawings

The app fills the file's view model by property name, for the family drawn.
A file uses as few of the names as it likes. For `climate` (thermostats):

| Name          | Type    | What                                            |
| ------------- | ------- | ----------------------------------------------- |
| `heating`     | boolean | it's heating now                                |
| `cooling`     | boolean | it's cooling now                                |
| `on`          | boolean | it isn't off                                    |
| `temperature` | number  | the reading, in the person's units              |
| `target`      | number  | what it's set to                                |
| `low`, `high` | number  | the ends of its scale                           |
| `moving`      | boolean | the look's motion is lively, so loops may play  |
| `unit`        | string  | `°F` or `°C`                                    |

The look's motion decides how the drawing runs: still jumps to each state's
settled pose, gentle plays changes and stops, lively keeps running.

A file with scripts must be signed to run on the web. A file made of markup
alone, as `hc-thermostat` is, needs no signing.

## Trying one

Copy its directory into `extensions/` in the web app's data directory
(`HC_DATA_DIR`), then choose its element in a look's Drawings.

## Releasing one

```sh
./pack.sh hc-thermostat
```

writes `dist/<id>-<version>.tar.zst`: its directory, less hidden files and
what its `.packignore` lists (one pattern per line; `hc-thermostat` leaves
out its Rive project), and the licenses of what it embeds. It prints the
size and sha256 the registry's `publish-extension` workflow takes, so the
Catalog can offer it (registry README, "UI extensions"). Packing the same files
twice gives the same bytes.

## License

MIT or Apache-2.0, at your option. Fonts carry their own licenses, next to
them.
