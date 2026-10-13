const assert = require('node:assert/strict');
const {test} = require('node:test');
const {analyzeManifest} = require('../src/utils/AnalyzeManifest.js');

test('HLS media metadata preserves unquoted default/type and complete quoted values', async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => ({ok: true, text: async () => [
    '#EXTM3U',
    '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="AUDIO",NAME="English, commentary",LANGUAGE="en",DEFAULT=NO,URI="audio.m3u8?fixture=a=b"',
    '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="AUDIO",NAME="audio.m3u8",LANGUAGE="tr",DEFAULT=YES,AUTOSELECT=YES,URI="audio.m3u8?fixture=a=b"',
    '#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID="SUBS",NAME="Captions",LANGUAGE="tr",DEFAULT=NO,URI="text.vtt"',
  ].join('\n')});
  try {
    const result = await analyzeManifest('https://fixture.invalid/master.m3u8');
    assert.equal(result.type, 'HLS');
    assert.equal(result.metadata[0].TYPE, 'AUDIO');
    assert.equal(result.metadata[0].DEFAULT, 'NO');
    assert.equal(result.metadata[0].NAME, 'English, commentary');
    assert.equal(result.metadata[0].URI, 'https://fixture.invalid/audio.m3u8?fixture=a=b');
    assert.equal(result.metadata[1].DEFAULT, 'YES');
    assert.equal(result.metadata[1].AUTOSELECT, 'YES');
    assert.equal(result.metadata[0].URI, result.metadata[1].URI);
    assert.equal(result.metadata[2].TYPE, 'SUBTITLES');
  } finally {
    global.fetch = originalFetch;
  }
});
