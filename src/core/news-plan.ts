export interface PendingNewsRow {
  id: string;
  urlHash: string;
  symbol: string;
  publishedAt: Date;
  matchedKeywords: string[];
  attempts: number;
}
export interface NewsGroup<T> {
  urlHash: string;
  primary: T;
  rows: T[];
  symbols: string[];
  keywords: string[];
}
export interface NewsSendPlan<T> {
  groups: NewsGroup<T>[];
  duplicateIds: string[];
  staleIds: string[];
}

/** รวมข่าวเดียวกันของหลายหุ้นเป็นข้อความเดียว (17A) และข้ามข่าวที่เคยส่งแล้วหรือเก่าเกิน */
export function planNewsSend<T extends PendingNewsRow>(
  pending: T[],
  sentHashes: ReadonlySet<string>,
  now: Date,
  maxAgeMs: number,
  maxGroups: number,
): NewsSendPlan<T> {
  const cutoff = now.getTime() - maxAgeMs;
  const byHash = new Map<string, T[]>();
  const duplicateIds: string[] = [];
  const staleIds: string[] = [];
  const sorted = [...pending].sort(
    (a, b) =>
      a.publishedAt.getTime() - b.publishedAt.getTime() ||
      a.id.localeCompare(b.id),
  );
  for (const r of sorted) {
    if (r.publishedAt.getTime() < cutoff) staleIds.push(r.id);
    else if (sentHashes.has(r.urlHash)) duplicateIds.push(r.id);
    else byHash.set(r.urlHash, [...(byHash.get(r.urlHash) ?? []), r]);
  }
  const groups = [...byHash.entries()]
    .slice(0, Math.max(0, maxGroups))
    .map(([urlHash, rows]) => {
      const kw = new Map<string, string>();
      for (const k of rows.flatMap((r) => r.matchedKeywords))
        if (!kw.has(k.toLowerCase())) kw.set(k.toLowerCase(), k);
      return {
        urlHash,
        rows,
        primary: rows[0],
        symbols: [...new Set(rows.map((r) => r.symbol))].sort(),
        keywords: [...kw.values()],
      };
    });
  return { groups, duplicateIds, staleIds };
}
