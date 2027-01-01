// Registry of logo images the datamosh field moshes (FuzzMark registers here).
export interface FuzzTarget {
  el: HTMLImageElement;
}

export const fuzzTargets = new Set<FuzzTarget>();

export function registerFuzz(target: FuzzTarget) {
  fuzzTargets.add(target);
  return () => {
    fuzzTargets.delete(target);
    delete target.el.dataset.static;
  };
}
