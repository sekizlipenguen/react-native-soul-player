# Changelog

## 1.1.3 — 2026-10-13

- Keep the settings scroll indicator separate from speed controls and quality chips.
- Use readable audio and subtitle names with localized unnamed-track labels in all 23 locales. Preserve native track selection identities.
- Resolve conflicting language aliases of one HLS audio rendition through its single explicit default. Show original audio for an unnamed single track instead of assuming its spoken language from transport metadata.
- Parse quoted and unquoted HLS media attributes without truncating names or URI values.
- Keep player modals compatible with portrait and landscape orientation masks, and present iOS fullscreen settings from inside the immersive modal.
- Release orientation ownership before a React Native reload, and guard native orientation work against invalidated or stale module callbacks.

## 1.1.2

- Previous published version.
