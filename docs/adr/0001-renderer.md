# 1. Renderer for stage 1

Status: Accepted

Date: 31 December 2026

## Context

Stage 1 needs a cinematic look at a good frame rate. The [spec](https://github.com/carlmw/gitlactica-dangerous/issues/2) prefers three.js's `WebGPURenderer`, with shaders in its own language, TSL. TSL produces shaders for both WebGPU and WebGL 2, so it covers browsers without WebGPU.

The risk is that three.js still calls this renderer experimental. The alternative is `WebGLRenderer`, with shaders in GLSL. TSL materials don't work there, so changing later would mean rewriting every shader.

A throwaway scene compared them, with 50 detailed planets, 100 ships, 30 beams and glow at the stress load. It isn't part of the app. It is on the [`renderer-check-preview`](https://github.com/carlmw/gitlactica-dangerous/tree/renderer-check-preview/renderer-check) branch.

## Decision

Use `WebGPURenderer`, with shaders in TSL.

The spec also asks for a pass in Safari and Firefox, and for the scene to look right with the forced WebGL 2 fallback. Carl chose to go ahead on the Chrome frame rates alone, so those two conditions are not confirmed.

## Results

Chrome 154 on a Mac with an M2 Pro, on a 120 Hz display. Drawn at 2880 × 1620, pixel ratio 2. The Mac's model and macOS version weren't recorded.

| Load | Target fps | Renderer | Average fps | Median ms | 95th ms | 99th ms | JavaScript ms, median / 95th |
|---|---|---|---|---|---|---|---|
| Stress | 30 | `WebGPURenderer`, WebGPU | 99.6 | 8.4 | 16.7 | 17.3 | 0.8 / 1.8 |
| Stress | 30 | `WebGPURenderer`, forced WebGL 2 | 66.6 | 16.6 | 24.9 | 25.1 | 0.7 / 1.6 |
| Stress | 30 | `WebGLRenderer` | 55.9 | 16.7 | 25.0 | 25.5 | 0.4 / 0.8 |
| Typical | 60 | `WebGPURenderer`, WebGPU | 113.9 | 8.3 | 16.2 | 16.7 | 0.7 / 2.0 |
| Typical | 60 | `WebGPURenderer`, forced WebGL 2 | 92.6 | 8.4 | 16.8 | 17.6 | 1.1 / 2.2 |
| Typical | 60 | `WebGLRenderer` | 76.8 | 15.9 | 17.5 | 25.1 | 0.2 / 1.5 |

All three met both targets, with no errors or warnings. `WebGPURenderer` was the fastest at both loads, on either backend.

### Not tested

- Safari and Firefox.
- Whether the scene looks the same with WebGPU and with the WebGL 2 fallback.

## Consequences

- Shaders are written once, in TSL.
- Every visual change needs checking on both backends, because people without WebGPU get the WebGL 2 one.
- Safari and Firefox still need checking before stage 1 is finished. If one of them has trouble with WebGPU, using the WebGL 2 backend there is the first thing to try.
- React Three Fiber has to create the renderer asynchronously, and three.js upgrades need care while the renderer is experimental.
- Moving to `WebGLRenderer` later would mean rewriting the shaders.
