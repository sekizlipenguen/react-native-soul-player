const assert = require('node:assert/strict');
const {test} = require('node:test');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');

// UIKit evaluates the still-presented controller during native fade dismissal,
// after JS has already requested the host's portrait mask.
const portrait = 1 << 1;
const landscapeLeft = 1 << 3;
const landscapeRight = 1 << 4;
const masks = {
  portrait,
  'portrait-upside-down': 1 << 2,
  landscape: landscapeLeft | landscapeRight,
  'landscape-left': landscapeLeft,
  'landscape-right': landscapeRight,
};
const source = readFileSync(join(__dirname, '../src/components/SoulPlayer.js'), 'utf8');
const modalProps = [...source.matchAll(/<Modal\s([\s\S]*?)\n\s*>/g)].map(match => match[1]);
assert.equal(modalProps.length, 4, 'Review every player-owned native Modal when adding another overlay');

function modalMask(props) {
  const values = props.match(/supportedOrientations=\{\[([^\]]*)\]\}/)?.[1];
  // Fabric's iPhone default when the prop is absent is portrait, not all directions.
  if (!values) {return portrait;}
  return [...values.matchAll(/['"]([^'"]+)['"]/g)]
    .reduce((mask, match) => mask | masks[match[1]], 0);
}

for (const props of modalProps) {
  const name = props.match(/key="([^"]+)"/)?.[1] || 'immersive-fullscreen';
  test(`${name} remains compatible with the host mask while entering and dismissing fullscreen`, () => {
    const modal = modalMask(props);
    // A landscape-only Modal breaks at closing; a portrait-default overlay
    // breaks while the underlying fullscreen window is landscape-locked.
    for (const host of [portrait, landscapeLeft | landscapeRight, landscapeLeft, landscapeRight, portrait]) {
      assert.notEqual(modal & host, 0, `${name}: no common orientation during host-mask transition ${host}`);
    }
    assert.equal(modal & masks['portrait-upside-down'], 0, 'Do not widen the supported host directions');
  });
}
