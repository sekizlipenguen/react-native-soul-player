function resolveSheetHeight({width, height}, topInset = 0) {
  const landscape = width > height;
  const preferred = Math.min(
    landscape ? 420 : 560,
    Math.round(height * (landscape ? 0.88 : 0.78)),
  );
  return Math.min(preferred, Math.max(0, height - topInset));
}

function resolveSettingsSheetLayout(size, insets, isRTL) {
  return {
    height: resolveSheetHeight(size, insets.top),
    // Insets name physical edges. Yoga resolves start/end in the layout direction.
    paddingStart: isRTL ? insets.right : insets.left,
    paddingEnd: isRTL ? insets.left : insets.right,
    paddingBottom: insets.bottom,
  };
}

function getWindowAspect({width, height}) {
  if (width <= 0 || height <= 0 || width === height) {
    return null;
  }
  return width > height ? 'landscape' : 'portrait';
}

// Window aspect is a compatibility signal, including in resizable app windows.
function subscribeToWindowAspectChanges(dimensions, onChange) {
  let previous = getWindowAspect(dimensions.get('window'));
  return dimensions.addEventListener('change', ({window}) => {
    const next = getWindowAspect(window);
    if (!next || next === previous) {
      return;
    }
    const changed = previous !== null;
    previous = next;
    if (changed) {
      onChange(next);
    }
  });
}

module.exports = {
  resolveSettingsSheetLayout,
  resolveSheetHeight,
  subscribeToWindowAspectChanges,
};
