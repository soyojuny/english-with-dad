---
name: ewd-dragon-vfx
description: Implement and verify code-rendered visual effects attached to English with Dad dragon sprites, such as auras, sparks, trails, and pose-synced overlays. Use dragon-assets for artwork and sprite-sheet production.
---

# Dragon visual effects

- Trace the dragon's displayed artwork through `app/dragon-scene.tsx` and the action renderers it uses. Check baby and adult variants, including `app/dragon-clone-game.tsx` and `app/dragon-adult-clone-sprite.tsx` when the element appears in clones.
- Attach effects to the rendered pose. CSS sprite sheets, individual images, and SVG sprite crops have different frame coordinates. Follow the existing frame selection, offsets, scaling, and facing direction.
- For body effects, use the dragon artwork as input. Exclude independent props, food, shadows, and emitted effects. Keep code-generated effects in a pointer-transparent layer and preserve the original artwork.
- Reuse per-frame geometry and keep visual updates out of React state. Respect reduced motion and clean up browser animation callbacks on unmount.
- Verify actual rendered pixels with the existing dragon browser fixture. Sample a pose change, a mirrored pose, and reduced motion. Use narrow dragon checks for VFX-only work.
