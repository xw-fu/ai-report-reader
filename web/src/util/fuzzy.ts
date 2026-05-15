export function fuzzyScore(query: string, target: string): number {
  if (!query) return 1;
  const q = query.toLowerCase();
  const t = target.toLowerCase();
  let score = 0;
  let qi = 0;
  let lastMatchIndex = -2;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] !== q[qi]) continue;
    let bonus = 1;
    if (ti === 0) bonus += 5;                                      // prefix
    if (ti > 0 && /[\/_\-\s.]/.test(t[ti - 1])) bonus += 2;        // post-separator
    if (ti === lastMatchIndex + 1) bonus += 3;                     // consecutive
    score += bonus;
    lastMatchIndex = ti;
    qi++;
  }
  return qi === q.length ? score : 0;
}
