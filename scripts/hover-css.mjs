/**
 * A PostCSS plugin: every `:hover` look applies only where there's a pointer that can hover. A touch screen
 * gives `:hover` to whatever was tapped last and keeps it there, so the look would stick. A rule that also has
 * other selectors (`:focus-visible`) keeps those as they were.
 */
export function hoverOnlyWithPointer() {
  return {
    postcssPlugin: 'spill-hover-only-with-pointer',
    OnceExit(root, { AtRule }) {
      root.walkRules(/:hover/, (rule) => {
        const parent = rule.parent;
        if (parent?.type === 'atrule' && parent.name === 'media' && parent.params.includes('(hover: hover)')) return;
        const hover = rule.selectors.filter((s) => s.includes(':hover'));
        const rest = rule.selectors.filter((s) => !s.includes(':hover'));
        const media = new AtRule({ name: 'media', params: '(hover: hover)', source: rule.source });
        rule.after(media);
        media.append(rule.clone({ selectors: hover }));
        if (rest.length > 0) rule.selectors = rest;
        else rule.remove();
      });
    },
  };
}
