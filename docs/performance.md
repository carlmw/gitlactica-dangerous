# Frame rates

Both datasets met their targets before ships and beams got their cinematic look ([issue 12](https://github.com/carlmw/gitlactica-dangerous/issues/12)). They need measuring again with it.

The targets are from the [spec](https://github.com/carlmw/gitlactica-dangerous/issues/2), on high quality.

| Dataset | Target fps | Average fps | Median ms | 95th ms | 99th ms | Drawn with | Size |
|---|---|---|---|---|---|---|---|
| Typical | 60 | 120.0 | 8.3 | 9.3 | 9.4 | WebGPU | 3024 × 1724 |
| Stress | 30 | 120.0 | 8.3 | 9.3 | 9.4 | WebGPU | 3024 × 1724 |

Carl measured these on 31 December 2026 in Chrome 154.0.8037.98, on the same Apple M2 Pro Mac as the renderer check. Both results are probably held at 120 by the display.

The [renderer check](adr/0001-renderer.md) also met both targets, with a similar scene that wasn't the app.

## How to measure

Plug the Mac in, turn off Low Power Mode and close other heavy apps.

1. Run `pnpm build`, then `pnpm exec vite preview`.
2. Open the address it prints with `?dataset=typical&measure` on the end.
3. Choose **High quality**, so that it can't change partway.
4. Press **Play**, wait 10 seconds, then press **Measure frame rate**. Keep the tab in front for 30 seconds.
5. Copy the result into the table.
6. Do the same with `?dataset=stress&measure`.

The frame rate can't go above the display's own rate. Record the browser, Mac and display with the results.
