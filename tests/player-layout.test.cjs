const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {test} = require('node:test');
const {
  resolveSettingsSheetLayout,
  subscribeToWindowAspectChanges,
} = require('../src/utils/playerLayout');

test('settings sheet tracks its modal layout from tall to wide to compact', () => {
  const insets = {top: 0, right: 0, bottom: 0, left: 0};
  const sizes = [
    {width: 390, height: 844},
    {width: 844, height: 390},
    {width: 700, height: 260},
    {width: 1024, height: 768},
  ];
  assert.deepEqual(
    sizes.map((size) => resolveSettingsSheetLayout(size, insets, false).height),
    [560, 343, 229, 420],
  );
});

test('settings sheet protects asymmetric physical edges in either layout direction', () => {
  const size = {width: 700, height: 280};
  const insets = {top: 50, right: 58, bottom: 21, left: 9};
  assert.deepEqual(resolveSettingsSheetLayout(size, insets, false), {
    height: 230, paddingStart: 9, paddingEnd: 58, paddingBottom: 21,
  });
  assert.deepEqual(resolveSettingsSheetLayout(size, insets, true), {
    height: 230, paddingStart: 58, paddingEnd: 9, paddingBottom: 21,
  });
});

test('fullscreen aspect listener ignores same-aspect updates and square intermediates', () => {
  let emit;
  let removed = false;
  const dimensions = {
    get(key) {
      assert.equal(key, 'window');
      return {width: 820, height: 600};
    },
    addEventListener(event, listener) {
      assert.equal(event, 'change');
      emit = (width, height) => listener({window: {width, height}});
      return {remove: () => {removed = true;}};
    },
  };
  const changes = [];
  const subscription = subscribeToWindowAspectChanges(dimensions, (aspect) => changes.push(aspect));
  emit(810, 580);
  emit(600, 600);
  emit(680, 620);
  emit(0, 620);
  assert.deepEqual(changes, []);
  emit(550, 650);
  emit(570, 650);
  emit(780, 620);
  assert.deepEqual(changes, ['portrait', 'landscape']);
  subscription.remove();
  assert.equal(removed, true);
});

test('the settings modal exposes its existing test ID only on the SettingsMenu root', () => {
  const player = readFileSync(join(__dirname, '../src/components/SoulPlayer.js'), 'utf8');
  const settings = readFileSync(join(__dirname, '../src/components/SettingsMenu.js'), 'utf8');
  const testId = /testID="soul-settings-modal"/g;
  assert.equal((player + settings).match(testId)?.length, 1);
  assert.match(settings, /<GestureHandlerRootView\b[^>]*testID="soul-settings-modal"/);
});
