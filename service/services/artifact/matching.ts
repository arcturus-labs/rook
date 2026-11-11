// Artifact-store entries bind to environments with `.gitignore`-style patterns
// anchored to the whole normalized environment id (`web:host/path`, `mac:bundle`).
// `*` and `?` match inside one slash-separated segment; `**` is a whole segment
// matching zero or more segments, so a trailing `/**` covers everything under a
// path but not the path itself. Matching is case-sensitive and has no negation:
// "the site and everything under it" is two patterns. Other matcher kinds can be
// added later as structured entries without changing this string format.

// Regex metacharacters other than the pattern's own `*` and `?`.
const escaped = /[.+^${}()|[\]\\\/\-]/g;
function segmentSource(segment: string): string {
  return segment.replace(escaped, character => `\\${character}`).replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]');
}

// Undefined means the pattern itself is unusable, which the store reader reports
// as an invalid entry rather than silently matching nothing.
export function environmentPattern(pattern: string): RegExp | undefined {
  if (!pattern || !pattern.isWellFormed() || /[\x00-\x1f\x7f]/.test(pattern)) return undefined;
  const segments = pattern.split('/');
  if (segments.some(segment => !segment || (segment !== '**' && segment.includes('**')))) return undefined;
  let source = '^';
  let pendingSlash = false;
  segments.forEach((segment, index) => {
    if (segment !== '**') {
      source += (pendingSlash ? '/' : '') + segmentSource(segment);
      pendingSlash = true;
      return;
    }
    // A trailing `**` requires at least one more segment; elsewhere it spans
    // zero or more and consumes the slash on whichever side is still pending.
    if (index === segments.length - 1) source += pendingSlash ? '/.+' : '.+';
    else if (pendingSlash) source += '(?:/[^/]+)*';
    else source += '(?:[^/]+/)*';
  });
  return new RegExp(`${source}$`);
}

export function matchesEnvironment(patterns: string[], environmentId: string): boolean {
  return patterns.some(pattern => environmentPattern(pattern)?.test(environmentId) ?? false);
}
