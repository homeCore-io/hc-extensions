# hc-thermostat

An animated thermostat for homeCore's looks, drawn with Rive. It replaces the
thermostat card's dial; the card's − and +, modes and schedule stay as they
are.

- **The dial:** a ring for the scale, an arc to the target and a knob on it.
  A new target eases into place.
- **Moods:** heating is orange with a warm glow, cooling blue with a cool one,
  idle gray, off dimmed. Each change blends over 0.6 s.
- **Loops,** while `moving`: heat shimmers up from the foot of the ring while
  heating, frost falls while cooling, and the dial breathes. The breathing is
  an option in the look editor, "Pulse while it works" (`pulse`, on by default).
- **Readouts:** the temperature, with half degrees where there are any, and
  "Set to 70°" (or "Off").

## Building

```sh
./build.sh
```

It needs Node and Rive's CLI (https://rive.app/cli). `rive/gen.mjs` writes
the scene, `rive/scene.rml`, which the CLI checks and builds into
`thermostat.riv`. The built file is committed, so installing needs no tools.

On NixOS the CLI needs its libraries supplied; set `RIVE` to a wrapper that
does.

To look at it while editing, `rive rive/` opens a window that rebuilds on
save, and `rive rive/ --screenshot=x.png --advance=50 --data=cooling=true`
renders a frame.

## Fonts

Both are under the SIL Open Font License 1.1, and are embedded in the file:

- Figtree Medium, subset to the characters the dial draws
  (`rive/OFL-Figtree.txt`).
- IBM Plex Mono Regular, whole: its license reserves the name "Plex", so it
  isn't subset (`rive/OFL-IBMPlexMono.txt`).
