// Endonyms stay readable even on Hermes versions without Intl.DisplayNames.
const LANGUAGES = {
  ar: ['العربية', 'ara'], de: ['Deutsch', 'deu', 'ger'], en: ['English', 'eng'],
  es: ['Español', 'spa'], fr: ['Français', 'fra', 'fre'], he: ['עברית', 'heb'],
  hi: ['हिन्दी', 'hin'], id: ['Bahasa Indonesia', 'ind'], it: ['Italiano', 'ita'],
  ja: ['日本語', 'jpn'], ko: ['한국어', 'kor'], nl: ['Nederlands', 'nld', 'dut'],
  pl: ['Polski', 'pol'], pt: ['Português', 'por'], ru: ['Русский', 'rus'],
  sv: ['Svenska', 'swe'], th: ['ไทย', 'tha'], tr: ['Türkçe', 'tur'],
  uk: ['Українська', 'ukr'], vi: ['Tiếng Việt', 'vie'], zh: ['中文', 'zho', 'chi'],
  da: ['Dansk', 'dan'], fi: ['Suomi', 'fin'], no: ['Norsk', 'nor'],
  el: ['Ελληνικά', 'ell', 'gre'], cs: ['Čeština', 'ces', 'cze'],
  ro: ['Română', 'ron', 'rum'], hu: ['Magyar', 'hun'], fa: ['فارسی', 'fas', 'per'],
};

const clean = (value) => typeof value === 'string' ? value.trim() : '';
const languageCode = (value) => {
  const base = clean(value).replace(/_/g, '-').split('-')[0].toLowerCase();
  return Object.keys(LANGUAGES).find(
    (code) => code === base || LANGUAGES[code].slice(1).includes(base),
  );
};

/** Keep transport names, URLs and automatic native CC identifiers out of the UI. */
const readableName = (value) => {
  const name = clean(value);
  if (!name || /^(?:[a-z]+:\/\/|[\/\\])|\.(m3u8|m3u|mp4|aac|mp3|vtt|srt|ts)(?:$|[?#\s])/i.test(name) ||
      /^(?:(?:audio|track|cc|subtitles?|captions?)[ _-]?\d*|und|unknown|default)$/i.test(name)) {
    return '';
  }
  const code = languageCode(name);
  return code ? LANGUAGES[code][0] : name;
};

const languageName = (value) => {
  const code = languageCode(value);
  if (code) {
    return LANGUAGES[code][0];
  }
  // Unknown ISO/BCP47 codes are not evidence of a language name.
  if (/^[a-z]{2,3}(?:[-_][a-z0-9]+)*$/i.test(clean(value))) {
    return '';
  }
  return readableName(value);
};

const numbered = (template, number) => template.replace(/\{number\}/g, String(number));

const LANGUAGE_DISPLAY_NAMES = [
  ...Object.values(LANGUAGES).map((item) => item[0].toLowerCase()),
  'arabic', 'german', 'english', 'spanish', 'french', 'hebrew', 'hindi', 'indonesian',
  'italian', 'japanese', 'korean', 'dutch', 'polish', 'portuguese', 'russian',
  'swedish', 'thai', 'turkish', 'ukrainian', 'vietnamese', 'chinese', 'danish',
  'finnish', 'norwegian', 'greek', 'czech', 'romanian', 'hungarian', 'persian',
];

const hasExplicitName = (track) => [track?.title, track?.name, track?.NAME].some((name) => readableName(name));
const hasHumanNativeName = (track) =>
  [track?.name, track?.NAME].some((name) => readableName(name)) ||
  (readableName(track?.title) && !LANGUAGE_DISPLAY_NAMES.includes(clean(track.title).toLowerCase()));

/** Resolve contradictory language aliases of one rendition using its explicit default only. */
const aliasDisplayMetadata = (metadata, manifestAudio) => {
  if (!metadata?.uri || !metadata?.groupId) {
    return null;
  }
  const aliases = manifestAudio.filter((item) => item.uri === metadata.uri && item.groupId === metadata.groupId);
  const languages = new Set(aliases.map((item) => languageCode(item.language) || clean(item.language).toLowerCase()).filter(Boolean));
  if (languages.size < 2) {
    return null;
  }
  const defaults = aliases.filter((item) => item.isDefault === true);
  return defaults.length === 1
    ? {track: defaults[0], labelSource: 'manifest-default'}
    : {track: {}, labelSource: 'manifest-conflict'};
};

/** Resolve a display name without changing the native selection identity. */
export const resolveTrackLabel = (track, {kind, index, count, labels = {}, metadata}) => {
  for (const candidate of [track?.title, track?.name, track?.NAME, metadata?.title, metadata?.name, metadata?.NAME]) {
    const name = readableName(candidate);
    if (name) {
      return name;
    }
  }
  for (const candidate of [track?.language, track?.LANGUAGE, metadata?.language, metadata?.LANGUAGE]) {
    const language = languageName(candidate);
    if (language) {
      return language;
    }
  }
  if (kind === 'audio' && count === 1) {
    return labels.originalAudio || 'Original audio';
  }
  return numbered(
    kind === 'audio' ? (labels.audioTrack || 'Audio {number}') : (labels.subtitleTrack || 'Subtitles {number}'),
    index + 1,
  );
};

/** Keep the native index contract; manifest names only enrich matching tracks. */
export const buildAudioList = (audioTracks = [], manifestAudio = [], labels = {}) => {
  if (audioTracks.length) {
    return audioTracks.map((track, index) => {
      const code = languageCode(track.language);
      const languageMatches = code ? manifestAudio.filter((item) => languageCode(item.language) === code) : [];
      const metadata = code
        ? (languageMatches.length === 1 ? languageMatches[0] : undefined)
        : (manifestAudio.length === 1 && audioTracks.length === 1 ? manifestAudio[0] : undefined);
      const alias = aliasDisplayMetadata(metadata, manifestAudio);
      const unnamedSingle = audioTracks.length === 1 && manifestAudio.length <= 1 &&
        !manifestAudio.some(hasExplicitName) && !hasHumanNativeName(track);
      const displayTrack = alias ? alias.track : unnamedSingle ||
        (metadata && hasExplicitName(metadata) && !hasHumanNativeName(track)) ? {} : track;
      return {
        id: `at-${track.index ?? index}`,
        title: resolveTrackLabel(displayTrack, {
          kind: 'audio', index, count: audioTracks.length, labels, metadata: alias || unnamedSingle ? undefined : metadata,
        }),
        labelSource: alias?.labelSource || (unnamedSingle ? 'original-audio' : metadata ? 'manifest-metadata' : 'native-metadata'),
        type: 'index',
        value: track.index ?? index,
        raw: track,
      };
    });
  }
  return manifestAudio.map((track, index) => {
    const alias = aliasDisplayMetadata(track, manifestAudio);
    const unnamedSingle = manifestAudio.length === 1 && !hasExplicitName(track);
    return {
      ...track,
      title: resolveTrackLabel(alias ? alias.track : unnamedSingle ? {} : track, {kind: 'audio', index, count: manifestAudio.length, labels}),
      labelSource: alias?.labelSource || (unnamedSingle ? 'original-audio' : 'manifest-metadata'),
    };
  });
};

/** Retain existing language/index subtitle selectors, including native index zero. */
export const buildTextList = (textTracks = [], labels = {}) => textTracks.map((track, index) => ({
  id: `tt-${track.index ?? index}`,
  title: resolveTrackLabel(track, {kind: 'text', index, count: textTracks.length, labels}),
  type: track.language ? 'language' : 'index',
  value: track.language || (track.index ?? index),
  raw: track,
}));
