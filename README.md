# hc-extensions

UI extensions for homeCore's web app, the ones the homeCore project makes.
Each directory is one extension.

A UI extension is a bundle of elements (drawings, cards, buttons and the
like) that the app's looks can choose. It has no device logic and never
commands anything: a tap goes to the card holding it. The app reads the
extension's `extension.json` to learn which family each element draws.

| Extension                         | Draws       | Made with |
| --------------------------------- | ----------- | --------- |
| [hc-thermostat](hc-thermostat/)   | thermostats | Rive      |

## An extension's manifest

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
- `values` is the version of the values the app gives its drawings. An app
  that only knows an older version skips the extension.
- Each element names its `kind` (today, `rive`), the look family it `draws`,
  and its `file`. A Rive element may name an `artboard` and a `stateMachine`;
  without them the file's defaults are used.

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

writes `dist/<id>-<version>.tar.zst`: its `extension.json`, the files its
elements name, its README and the licenses of what it embeds. It prints the
size and sha256 the registry's `publish-extension` workflow takes, so the
Catalog can offer it (registry README, "UI extensions"). Packing the same files
twice gives the same bytes.

## License

MIT or Apache-2.0, at your option. Fonts carry their own licenses, next to
them.
