# meet-layout

Framework-independent, static tile geometry for meeting UIs. The public engine
compares horizontal and vertical layouts and finite split-ratio candidates while
keeping tiles within the same role equally sized. No DOM, media, or runtime dependencies.

```ts
import { MeetLayoutEngine } from "meet-layout";

const result = new MeetLayoutEngine().layout({
  viewport: { width: 1280, height: 720 },
  participants: [
    { id: "speaker", kind: "pinned" },
    { id: "guest", kind: "regular" },
  ],
  aspectRatio: 16 / 9,
  gap: 0,
});
// result.boxes: { id, x, y, width, height, track }[] in viewport pixels
```

Roles: `screen`, `pinned`, `regular`. `renderTileLayout` and
`buildMeetLayoutNode` support composition with Group/Flex trees. The
improved engine is the only public engine. The internal legacy renderer is a
per-participant area safety candidate, not a second product.

## Scope and limits

- Calculates coordinates; your application renders video, avatars and interactions.
- Static selection only. Previous geometry affects diagnostics, not selection.
- Finite search plus an internal area safety guard; **not a global optimality proof**.
- Equal sizes apply within each role. Strict emphasis between roles is not guaranteed
  for every input; inspect the scenarios relevant to your application.
- Empty or zero-size viewports return no boxes. Invalid viewport dimensions,
  duplicate participant IDs and invalid nonempty-input aspect ratios are rejected.

## Development

Node 24 (`.nvmrc`), pnpm 10.16.1:

```sh
pnpm install --frozen-lockfile
pnpm test:run
pnpm build
pnpm pack
```

This repository owns distributable source, public API and tests. OpenTok
adapters, comparison website, experiment data and professor reports live
separately in private `dinohan/meet-layout-research`. The old in-repository
demo remains recoverable from Git history.

`0.0.1-alpha.2` is a development package version. This change does not publish
an npm release or merge the development branch into `main`.
