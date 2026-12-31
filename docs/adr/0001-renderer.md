# 1. Renderer for stage 1

Status: Proposed, awaiting measurements

Date drafted: 30 December 2026

## Context

Stage 1 needs a cinematic look at a good frame rate. The [spec](../specs/stage-1-moving-galaxy.md) prefers three.js's `WebGPURenderer`, with shaders in its own language, TSL. TSL produces shaders for both WebGPU and WebGL 2, so it covers browsers without WebGPU.

The risk is that three.js still calls this renderer experimental. The alternative is `WebGLRenderer`, with shaders in GLSL. TSL materials don't work there, so changing later would mean rewriting every shader.

The [renderer check](../../renderer-check/README.md) is a throwaway scene for comparing them. It has been built, but not yet run in a browser.

## Pass conditions

Use `WebGPURenderer` if the scene:

- [ ] averages 60 frames a second at the typical load, and 30 or more at the stress load
- [ ] looks right with WebGPU and with the forced WebGL 2 fallback
- [ ] runs in current Chrome, Safari and Firefox

Otherwise use `WebGLRenderer`.

## Results

Machine: _model, chip, memory, macOS version_

Display: _built in or external, refresh rate_

Resolution and pixel ratio: _from the copied results_

### Frame rates

Average fps, then 95th percentile frame time in ms. Paste the full copied results below the table.

| Browser and version | Load | WebGPU | Forced WebGL 2 | `WebGLRenderer` |
|---|---|---|---|---|
| Chrome | Stress | | | |
| Chrome | Typical | | | |
| Safari | Stress | | | |
| Safari | Typical | | | |
| Firefox | Stress | | | |
| Firefox | Typical | | | |

### Visual comparison

| View | WebGPU against forced WebGL 2 | WebGPU against `WebGLRenderer` |
|---|---|---|
| Overview | | |
| Planet close up | | |
| Ships and beams | | |
| Second planet | | |

### Not tested

_Browsers or modes that couldn't be tried, and why._

## Decision

Not made yet.

## Consequences

**If `WebGPURenderer` passes:**

- Shaders are written once, in TSL.
- Every visual change needs checking on both backends, because people without WebGPU get the WebGL 2 one.
- React Three Fiber has to create the renderer asynchronously, and three.js upgrades need care while the renderer is experimental.

**If `WebGPURenderer` fails:**

- Shaders are written in GLSL, and glow uses three.js's `EffectComposer`.
- There is one backend to test, on a renderer that three.js considers stable.
- Compute shaders are not available, which limits very large particle counts.
- Moving to WebGPU later means rewriting the shaders. The spec's Technology section needs updating.

**If the result is mixed**, such as passing in Chrome but not in Safari, the spec's rule means `WebGLRenderer`. Keeping `WebGPURenderer` and using its WebGL 2 backend in the failing browser is possible, but would be a change to that rule for Carl to make.

**If neither reaches the targets**, the scene is too expensive. The targets or the look need to change before choosing.
