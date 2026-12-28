const SYNONYMS = {
  sale: 'sale buy buying purchase بيع للبيع شراء vente vendre achat acheter',
  rent: 'rent rental renting lease ايجار للايجار كراء للكراء location louer',
  apartment: 'apartment apartments flat flats studio شقة شقق appartement appartements',
  house: 'house houses home منزل منازل دار بيت maison maisons',
  villa: 'villa villas فيلا فيلات',
  commercial: 'commercial shop shops office offices محل محلات تجاري مكتب commerce bureau',
  land: 'land plot ارض اراضي terrain terrains',
  algiers: 'algiers alger جزاير جزائر العاصمة عاصمة',
  oran: 'oran وهران',
  constantine: 'constantine قسنطينة',
  annaba: 'annaba عنابة',
  blida: 'blida بليدة',
  setif: 'setif سطيف',
  laghouat: 'laghouat اغواط',
  tipaza: 'tipaza tipasa تيبازة',
  bejaia: 'bejaia bougie بجاية',
  tlemcen: 'tlemcen تلمسان',
  batna: 'batna باتنة',
  djelfa: 'djelfa جلفة',
  ghardaia: 'ghardaia غرداية',
  ouargla: 'ouargla ورقلة',
  mostaganem: 'mostaganem مستغانم',
};

const IGNORED = new Set(
  (
    'a an the in at on of to for with and or i me my we want need show find looking search near under less than max ' +
    'maximum minimum min please dzd da dinar dinars price property properties listing listings bed beds bedroom bedrooms room rooms ' +
    'de du des la le les un une et ou en au aux avec pour je cherche veux moins chambre chambres pieces prix ' +
    'في من على مع الى او و اريد ابحث عن اقل غرفة غرف بسعر سعر دينار'
  ).split(' ')
);

function words(text) {
  return (
    String(text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/ـ/g, '')
      .match(/[\p{L}\p{N}]+/gu) || []
  ).map((word) => word.replace(/^ال(?=.{3})/u, ''));
}

const CANONICAL = new Map();
for (const [name, list] of Object.entries(SYNONYMS)) {
  for (const word of words(list)) CANONICAL.set(word, name);
}

const tokens = (text) => new Set(words(text).map((word) => CANONICAL.get(word) || word));

function readNumbers(message) {
  const text = message.replace(/(\d)[ ,.](?=\d{3}(?!\d))/g, '$1');
  const rooms = /(\d{1,2})\s*(?:\+\s*)?(?:bed|room|chambre|pi[eè]ce|غرف)/iu.exec(text);
  const price = (text.match(/\d+/g) || []).map(Number).find((number) => number >= 1000);
  return { rooms: rooms ? Number(rooms[1]) : undefined, budget: price };
}

function rank(properties, message) {
  const query = [...tokens(message)].filter((word) => !IGNORED.has(word) && !/^\d+$/.test(word));
  const documents = properties.map((property) => ({
    property,
    words: tokens(
      [
        property.title,
        property.location,
        property.description,
        property.property_category,
        property.listing_type,
        (property.features || []).join(' '),
      ].join(' ')
    ),
  }));

  const weights = query.map((word) => {
    const frequency = documents.filter((document) => document.words.has(word)).length;
    return [word, Math.log((documents.length + 1) / (frequency + 1)) + 1];
  });

  const scored = documents.map(({ property, words: known }) => {
    const matched = weights.filter(([word]) => known.has(word));
    return {
      property,
      matched: matched.length,
      score: matched.reduce((sum, [, weight]) => sum + weight, 0),
    };
  });

  const best = Math.max(0, ...scored.map((item) => item.matched));
  return {
    understood: query.length > 0,
    exact: best === query.length,
    hits: scored
      .filter((item) => item.matched > 0 && item.matched === best)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.property),
  };
}

module.exports = { rank, readNumbers };
