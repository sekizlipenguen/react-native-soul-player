const assert = require('node:assert/strict');
const {test} = require('node:test');
const {readdirSync} = require('node:fs');
const {join} = require('node:path');
const {buildAudioList, buildTextList, resolveTrackLabel} = require('../src/utils/TrackLabels.js');
const tr = require('../src/i18n/locales/tr.json');

const label = (track, options = {}) => resolveTrackLabel(track, {
  kind: 'audio', index: 0, count: 1, labels: tr, ...options,
});

test('transport filenames never become an audio label and do not imply Turkish', () => {
  assert.equal(label({title: 'audio_0.m3u8'}), 'Orijinal Ses');
  assert.equal(label({title: 'audio_0.m3u8?token=fixture', language: 'und'}), 'Orijinal Ses');
  assert.equal(label({title: 'https://fixture.invalid/track'}), 'Orijinal Ses');
  assert.equal(label({language: 'xyz'}), 'Orijinal Ses');
  assert.equal(label({language: 'zz-ZZ'}), 'Orijinal Ses');
});

test('human metadata is preserved and ISO2/ISO3/BCP47 language metadata is readable', () => {
  assert.equal(label({title: 'Director / Commentary'}), 'Director / Commentary');
  assert.equal(label({title: 'audio_0.m3u8', language: 'tur'}), 'Türkçe');
  assert.equal(label({language: 'en-US'}), 'English');
  assert.equal(label({language: 'fra'}), 'Français');
  assert.equal(label({title: 'audio_0.m3u8'}, {metadata: {NAME: 'Commentary'}}), 'Commentary');
  assert.equal(label({language: 'und'}, {metadata: {LANGUAGE: 'eng'}}), 'English');
});

test('native audio index and raw identity survive manifest title enrichment', () => {
  const native = {index: 7, title: 'audio_0.m3u8', language: 'eng'};
  const [item] = buildAudioList([native], [{title: 'Main mix', language: 'en'}], tr);
  assert.equal(item.id, 'at-7');
  assert.equal(item.type, 'index');
  assert.equal(item.value, 7);
  assert.equal(item.raw, native);
  assert.equal(item.title, 'Main mix');
});

test('multiple unnamed audio and CC tracks have numbered localized labels', () => {
  assert.deepEqual(buildAudioList([{index: 4}, {index: 8}], [], tr).map((t) => t.title), ['Ses 1', 'Ses 2']);
  const raw = {index: 0, title: 'CC1'};
  const text = buildTextList([{index: 5, title: 'CC1'}, raw], tr);
  assert.deepEqual(text.map((t) => t.title), ['Altyazı 1', 'Altyazı 2']);
  assert.equal(text[1].value, 0);
  assert.equal(text[1].raw, raw);
  assert.equal(text[1].type, 'index');
  assert.equal(buildTextList([{index: 3, language: 'en', title: 'CC1'}], tr)[0].value, 'en');
});

test('conflicting or ambiguous language metadata does not rename native audio by position', () => {
  const [conflicting] = buildAudioList([{index: 0, language: 'en'}], [{title: 'French mix', language: 'fr'}], tr);
  assert.equal(conflicting.title, 'English');
  const [ambiguous] = buildAudioList([{index: 0, language: 'en'}], [
    {title: 'Commentary', language: 'en'}, {title: 'Main mix', language: 'en'},
  ], tr);
  assert.equal(ambiguous.title, 'English');
  const unnamed = buildAudioList([{index: 1}, {index: 0}], [{title: 'Main'}, {title: 'Commentary'}], tr);
  assert.deepEqual(unnamed.map((track) => track.title), ['Ses 1', 'Ses 2']);
});

test('manifest selectors are unchanged and technical GROUP-ID is not a display name', () => {
  const manifest = {id: 'a-main-0', type: 'language', value: 'en', groupId: 'audio_0'};
  const [item] = buildAudioList([], [manifest], tr);
  assert.equal(item.title, 'Orijinal Ses');
  assert.equal(item.id, manifest.id);
  assert.equal(item.type, manifest.type);
  assert.equal(item.value, manifest.value);
});

test('all bundled locales have localized fallbacks and preserve the number placeholder', () => {
  const dir = join(__dirname, '../src/i18n/locales');
  const locales = readdirSync(dir).filter((name) => name.endsWith('.json'));
  assert.equal(locales.length, 23);
  for (const name of locales) {
    const labels = require(join(dir, name));
    assert.ok(labels.originalAudio, name);
    assert.ok(labels.audioTrack.includes('{number}'), name);
    assert.ok(labels.subtitleTrack.includes('{number}'), name);
    assert.equal(label({}, {labels}), labels.originalAudio);
    assert.equal(label({}, {labels, count: 2, index: 1}), labels.audioTrack.replace('{number}', '2'));
    assert.equal(label({title: 'CC1'}, {labels, kind: 'text'}), labels.subtitleTrack.replace('{number}', '1'));
  }
});

test('host overrides and absent labels both resolve predictable fallbacks', () => {
  assert.equal(label({}, {labels: {originalAudio: 'Main audio'}}), 'Main audio');
  assert.equal(label({}, {labels: {audioTrack: 'Mix {number}'}, count: 2}), 'Mix 1');
  assert.equal(label({}, {labels: {}}), 'Original audio');
});

const audioAliases = () => [
  {id: 'a-en', title: 'audio.m3u8', language: 'en', groupId: 'AUDIO', uri: 'same-rendition', isDefault: false, type: 'language', value: 'en'},
  {id: 'a-tr', title: 'audio.m3u8', language: 'tr', groupId: 'AUDIO', uri: 'same-rendition', isDefault: true, type: 'language', value: 'tr'},
];

test('same URI/group contradictory aliases use explicit default display metadata without changing native identity', () => {
  const raw = {index: 7, title: 'audio_0.m3u8', language: 'en', selected: true};
  const [track] = buildAudioList([raw], audioAliases(), tr);
  assert.equal(track.title, 'Türkçe');
  assert.equal(track.labelSource, 'manifest-default');
  assert.equal(track.id, 'at-7');
  assert.equal(track.type, 'index');
  assert.equal(track.value, 7);
  assert.equal(track.raw, raw);
  assert.equal(raw.language, 'en');
});

test('different URIs or groups preserve genuine English titles and metadata', () => {
  const separate = audioAliases();
  separate[0].uri = 'english-rendition';
  separate[0].title = 'English commentary';
  assert.equal(buildAudioList([{index: 0, title: 'audio.m3u8', language: 'en'}], separate, tr)[0].title, 'English commentary');
  const groups = audioAliases();
  groups[0].groupId = 'ENGLISH';
  assert.equal(buildAudioList([{index: 0, language: 'en'}], groups, tr)[0].title, 'English');
});

test('alias resolution preserves the explicit named default and is not hardcoded to Turkish', () => {
  const named = audioAliases();
  named[1].title = 'Original commentary';
  assert.equal(buildAudioList([{index: 0, language: 'en'}], named, tr)[0].title, 'Original commentary');
  const englishDefault = audioAliases();
  englishDefault[0].isDefault = true;
  englishDefault[1].isDefault = false;
  assert.equal(buildAudioList([{index: 0, language: 'tr'}], englishDefault, tr)[0].title, 'English');
});

test('conflicting aliases without a unique explicit default use localized unknown labels', () => {
  for (const bothDefault of [false, true]) {
    const aliases = audioAliases().map((item) => ({...item, isDefault: bothDefault}));
    const [track] = buildAudioList([{index: 0, language: 'en'}], aliases, tr);
    assert.equal(track.title, 'Orijinal Ses');
    assert.equal(track.labelSource, 'manifest-conflict');
    assert.deepEqual(buildAudioList([], aliases, tr).map((item) => item.title), ['Ses 1', 'Ses 2']);
  }
});

test('manifest-only alias labels retain all original selection IDs and values', () => {
  const aliases = audioAliases();
  const tracks = buildAudioList([], aliases, tr);
  assert.deepEqual(tracks.map((item) => item.title), ['Türkçe', 'Türkçe']);
  assert.deepEqual(tracks.map((item) => item.id), ['a-en', 'a-tr']);
  assert.deepEqual(tracks.map((item) => item.value), ['en', 'tr']);
  assert.equal(tracks[0].uri, aliases[0].uri);
});

test('single technical audio uses original audio for en, unknown and tr transport languages', () => {
  for (const language of ['en', 'xyz', 'tr']) {
    const raw = {index: 4, language, title: 'audio_0.m3u8'};
    const [track] = buildAudioList([raw], [{language, title: 'audio_0.m3u8', uri: 'single-rendition', groupId: 'AUDIO', isDefault: true}], tr);
    assert.equal(track.title, 'Orijinal Ses');
    assert.equal(track.labelSource, 'original-audio');
    assert.equal(track.value, 4);
    assert.equal(track.raw, raw);
  }
});

test('iOS generated language-only native names are not explicit human audio names', () => {
  for (const title of ['English', 'Türkçe', 'Turkish']) {
    const [track] = buildAudioList([{index: 0, title, language: 'en'}], [{title: 'audio.m3u8', language: 'en'}], tr);
    assert.equal(track.title, 'Orijinal Ses');
  }
});

test('real English manifest names and human native commentary names remain readable', () => {
  const [english] = buildAudioList([{index: 0, title: 'English', language: 'en'}], [{title: 'English', language: 'en'}], tr);
  assert.equal(english.title, 'English');
  const [named] = buildAudioList([{index: 0, title: 'English', language: 'en'}], [{title: 'Director commentary', language: 'en'}], tr);
  assert.equal(named.title, 'Director commentary');
  const [commentary] = buildAudioList([{index: 0, title: 'Director commentary', language: 'en'}], [{title: 'audio.m3u8', language: 'en'}], tr);
  assert.equal(commentary.title, 'Director commentary');
  assert.equal(buildAudioList([{index: 0, name: 'English', language: 'en'}], [], tr)[0].title, 'English');
});

test('multiple distinct unnamed audio sources keep known language labels', () => {
  const native = [{index: 0, title: 'audio_0.m3u8', language: 'en'}, {index: 1, title: 'audio_1.m3u8', language: 'tr'}];
  const manifest = [{title: 'audio_0.m3u8', language: 'en', uri: 'english-rendition', groupId: 'AUDIO'}, {title: 'audio_1.m3u8', language: 'tr', uri: 'turkish-rendition', groupId: 'AUDIO'}];
  assert.deepEqual(buildAudioList(native, manifest, tr).map((track) => track.title), ['English', 'Türkçe']);
});

test('single unnamed manifest-only audio preserves its selector while using original audio', () => {
  const raw = {id: 'a-en', title: 'audio.m3u8', language: 'en', type: 'language', value: 'en'};
  const [track] = buildAudioList([], [raw], tr);
  assert.equal(track.title, 'Orijinal Ses');
  assert.equal(track.value, 'en');
  assert.equal(track.type, 'language');
});

test('explicit alias default takes priority over the single unnamed native fallback', () => {
  const [track] = buildAudioList([{index: 0, title: 'English', language: 'en'}], audioAliases(), tr);
  assert.equal(track.title, 'Türkçe');
  assert.equal(track.labelSource, 'manifest-default');
});
