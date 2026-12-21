export function tokens(text) {
  return new Set(
    (
      text
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .replace(/ـ/g, '')
        .match(/[\p{L}\p{N}]+/gu) || []
    ).map((w) => w.replace(/^ال(?=.{3})/u, ''))
  );
}
export function rank(properties, query) {
  const terms = {
    sale: 'بيع للبيع vente vendre',
    rent: 'ايجار للايجار كراء للكراء location louer',
    apartment: 'شقة شقق appartement',
    house: 'منزل دار maison',
    villa: 'فيلا',
    commercial: 'محل تجاري local',
    land: 'ارض terrain',
  };
  const docs = properties
    .filter((p) => p.status === 'available')
    .map((p) => ({
      ...p,
      words: tokens(
        [
          p.title,
          p.city,
          p.description,
          p.type,
          p.purpose,
          terms[p.type],
          terms[p.purpose],
        ].join(' ')
      ),
    }));
  const weights = [...tokens(query)].map((word) => [
    word,
    Math.log(
      (docs.length + 1) / (docs.filter((d) => d.words.has(word)).length + 1)
    ) + 1,
  ]);
  return docs
    .map(({ words, ...item }) => {
      const hits = weights.filter(([word]) => words.has(word));
      return {
        ...item,
        matched: hits.map(([w]) => w),
        score: hits.reduce((s, [, w]) => s + w, 0),
      };
    })
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score);
}
