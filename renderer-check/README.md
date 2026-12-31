# Renderer check

A throwaway scene that helps decide whether stage 1 uses three.js's `WebGPURenderer` or `WebGLRenderer` ([issue 4](https://github.com/carlmw/gitlactica-dangerous/issues/4)). It is not part of the app.

**Nobody has seen it drawn yet.** It was written on a machine with no browser or graphics card, so it may look wrong or need fixing.

## What to do

On the Mac, plugged in, with Low Power Mode off and other heavy apps closed:

1. Run `pnpm install`, then `pnpm renderer-check`.
2. Open <http://localhost:4180> in **Chrome**.
3. Check that planets, ships and beams appear, then click **Run everything**. Leave the tab in front for about 5 minutes. It works through three modes at two loads.
4. Click **Copy results** and paste them into the results section of [the decision record](../docs/adr/0001-renderer.md). Add the Mac's model, chip and macOS version, which browsers don't reveal.
5. Compare the modes by eye. Under **View**, pick each paused view, then switch between the three modes. **Save image** keeps a copy.
6. Repeat steps 2 to 5 in **Safari** and **Firefox**. If one isn't installed or fails, write that down.

Results stay in the tab until it closes.

## Modes

| Mode | Address | What it shows |
|---|---|---|
| WebGPURenderer, WebGPU | `?mode=webgpu` | The preferred choice |
| WebGPURenderer, forced WebGL 2 | `?mode=webgpu-webgl` | What people without WebGPU would get |
| WebGLRenderer | `?mode=webgl` | The alternative, for comparison |

The box at the top names the backend that is really drawing. It turns red if you asked for WebGPU and the browser fell back to WebGL 2. In that case the result says nothing about WebGPU.

## What counts as a pass

From the [spec](../docs/specs/stage-1-moving-galaxy.md#renderer-check), `WebGPURenderer` passes if the scene:

- averages 60 frames a second at the typical load and 30 or more at the stress load
- looks right with WebGPU and with the forced WebGL 2 fallback
- runs in current Chrome, Safari and Firefox

The page counts anything within 2% of a target as meeting it, because a 60 Hz display often averages just under 60.

If it misses a target at pixel ratio 2, try 1.5. That shows whether a lower quality setting would be enough.

## What to look for

- Missing or black planets, or missing clouds, atmosphere, beams or glow
- Shadows that are missing, striped or detached, on planets and ships
- Flickering, or bright specks that bloom into squares
- Glow or overall brightness that differs between modes
- Stutter while moving, even when the average is good
- Anything listed under "Problems" in the results

## How it measures

- Each run warms up for 10 seconds, covering the whole camera path, then measures 30 seconds of the same path.
- The picture is always 1440 × 810 at the chosen pixel ratio, so 2880 × 1620 by default. The page shrinks it to fit the window, which doesn't change the work.
- **Frame rates can't go above the display's rate.** The page measures that first on an empty page. If two modes both reach it, the frame rate can't say which is faster.
- "JavaScript ms" is time on the main thread for each frame. It leaves out the graphics card's work.
- A run is marked as not valid if the tab was hidden.

## The scene

| Load | Planets | Ships | Beams | Matches |
|---|---|---|---|---|
| Stress | 50 | 100 | 30 | The stress dataset |
| Typical | 12 | 8 | 8 | The typical dataset |

- **Planets:** surface, cloud and atmosphere layers, about 21,000 triangles in all. The surface samples 3D noise 24 times for each pixel, and the clouds 5 times.
- **Ships:** about 6,000 triangles each, standing in for the real model.
- **Beams:** a glowing ribbon and 400 particles each.
- **Light:** one directional light with a 4096 × 4096 shadow map.
- **Finish:** 4× antialiasing, bloom and ACES tone mapping.

It leaves out the lens flare, reflections, the change bomb, the HUD and any simplification of distant planets.

## Where the modes differ

The two versions of each shader use the same maths. These parts don't match:

- Bloom is `BloomNode` for `WebGPURenderer` and `UnrealBloomPass` for `WebGLRenderer`. Both are three.js's own and use the same settings, but round sizes differently.
- `WebGLRenderer` adds the bloom into the antialiased picture, which costs an extra step. `WebGPURenderer` adds it while writing to the screen.
- Planets share three materials in `WebGPURenderer` and have three each in `WebGLRenderer`, because that is the simplest way to vary them in each. Shaders are shared in both.

## Removing it

Once the decision is made, delete this folder and take `renderer-check` out of `package.json`, `tsconfig.json`, `vite.config.ts` and `eslint.config.js`.
