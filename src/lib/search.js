const ARABIC_DIGIT_MAP = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

const DIACRITICS_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

/**
 * Normalizes Arabic (and Latin) text so spelling variants match each other:
 * hamza alef, taa marbuta, alef maqsura, diacritics, tatweel, digits and case.
 */
export function normalizeArabic(value = '') {
  return String(value)
    .normalize('NFKC')
    .replace(/[٠-٩۰-۹]/g, (digit) => ARABIC_DIGIT_MAP[digit] ?? digit)
    .replace(DIACRITICS_RE, '')
    .replace(/[أإآٱٲٳ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[گڭ]/g, 'ك')
    .replace(/[پ]/g, 'ب')
    .replace(/[چ]/g, 'ج')
    .replace(/[ژ]/g, 'ز')
    .replace(/[ڤ]/g, 'ف')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    // Keep digit runs and letter runs as separate tokens, so "16بار" equals "16 بار"
    // and "50مم" equals "50 مم".
    .replace(/(\p{L})(?=\p{N})/gu, '$1 ')
    .replace(/(\p{N})(?=\p{L})/gu, '$1 ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenize(value = '') {
  const normalized = normalizeArabic(value);
  return normalized ? normalized.split(' ') : [];
}

function uniqueTokens(value) {
  return [...new Set(tokenize(value))];
}

/**
 * Returns edit distance if it is <= maxDistance, otherwise maxDistance + 1.
 */
export function levenshteinWithin(a, b, maxDistance) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > maxDistance) return maxDistance + 1;

  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);

  for (let i = 1; i <= a.length; i += 1) {
    const current = new Array(b.length + 1);
    current[0] = i;
    let rowMin = i;

    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const value = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + cost,
      );
      current[j] = value;
      if (value < rowMin) rowMin = value;
    }

    if (rowMin > maxDistance) return maxDistance + 1;
    previous = current;
  }

  return previous[b.length];
}

function tokenTier(queryToken, candidateTokens) {
  if (!queryToken || !candidateTokens || candidateTokens.length === 0) return 0;

  for (const candidate of candidateTokens) {
    if (candidate === queryToken) return 100;
  }

  let best = 0;
  // Prefix matching needs at least 3 characters; for shorter tokens (like the
  // "بى فى سى" syllables) it would match unrelated words such as "سيكا فيلكس".
  if (queryToken.length >= 3) {
    for (const candidate of candidateTokens) {
      if (candidate.startsWith(queryToken)) {
        best = Math.max(best, 82);
      }
    }
  }
  if (best > 0) return best;

  if (queryToken.length >= 3) {
    for (const candidate of candidateTokens) {
      if (candidate.includes(queryToken)) {
        best = Math.max(best, 62);
      }
    }
    if (best > 0) return best;
  }

  // Typo tolerance for words of 3+ letters only, so short queries stay precise.
  if (queryToken.length >= 3) {
    const maxDistance = queryToken.length <= 5 ? 1 : 2;
    for (const candidate of candidateTokens) {
      if (
        Math.abs(candidate.length - queryToken.length) <= maxDistance &&
        levenshteinWithin(queryToken, candidate, maxDistance) <= maxDistance
      ) {
        best = Math.max(best, 45);
      }
    }
  }

  return best;
}

/**
 * Precomputes normalized tokens once per product list.
 */
export function buildSearchIndex(products) {
  return products.map((product, order) => {
    const nameN = normalizeArabic(product.name);
    const nameTokens = uniqueTokens(product.name);
    const nameTokenSet = new Set(nameTokens);
    const keywordTokens = [
      ...new Set(
        (Array.isArray(product.keywords) ? product.keywords : [])
          .flatMap((keyword) => tokenize(keyword))
          .filter((token) => !nameTokenSet.has(token)),
      ),
    ];

    return { product, order, nameN, nameTokens, keywordTokens };
  });
}

function scoreEntry(entry, queryN, queryTokens) {
  let total = 0;

  for (const token of queryTokens) {
    const nameTier = tokenTier(token, entry.nameTokens);
    const keywordTier = tokenTier(token, entry.keywordTokens) * 0.8;
    const best = Math.max(nameTier, keywordTier);
    if (best <= 0) return null;
    total += best;
  }

  let score = total / queryTokens.length;

  if (entry.nameN === queryN) {
    score += 80;
  } else if (entry.nameN.startsWith(queryN)) {
    score += 32;
  } else if (queryTokens.length === 1 && entry.nameTokens.includes(queryN)) {
    score += 38;
  } else if (entry.nameTokens.some((token) => token.startsWith(queryN))) {
    score += 24;
  } else if (entry.nameN.includes(queryN)) {
    score += 14;
  }

  // Shorter names win ties: a short exact name sits above a longer name containing it.
  score += Math.max(0, 6 - entry.nameTokens.length * 0.4);

  return score;
}

/**
 * Returns matching products sorted by relevance.
 * Every query word must match (in the name or keywords), in any order.
 */
export function searchProducts(indexedProducts, query) {
  const queryN = normalizeArabic(query);
  if (!queryN) {
    return indexedProducts.map((entry) => ({
      product: entry.product,
      score: 0,
      order: entry.order,
    }));
  }

  const queryTokens = [...new Set(queryN.split(' ').filter(Boolean))];
  const results = [];

  for (const entry of indexedProducts) {
    const score = scoreEntry(entry, queryN, queryTokens);
    if (score !== null) {
      results.push({ product: entry.product, score, order: entry.order });
    }
  }

  results.sort((a, b) => b.score - a.score || a.order - b.order);
  return results;
}
