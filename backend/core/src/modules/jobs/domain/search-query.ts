/**
 * User text -> MySQL boolean full-text query (ngram parser). The words form one required phrase, so "kế toán" finds
 * accounting jobs and not every job that contains "kế" or "toán". Characters that are operators in boolean mode are
 * removed: "c++" or "a -b" must not change the meaning of the query. Parts shorter than one ngram (2) are dropped.
 */
export function toBooleanQuery(text: string): string {
  const words = text.replace(/[+\-<>()~*"@\\]/g, ' ').split(/\s+/).filter((w) => w.length >= 2);
  return words.length ? `+"${words.join(' ')}"` : '';
}
