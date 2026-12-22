import {
  PRODUCT_LIMITS,
  findCategory,
  findSection,
} from './catalog.js';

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

export function toLatinDigits(value) {
  return String(value ?? '').replace(/[٠-٩۰-۹]/g, (digit) => ARABIC_DIGIT_MAP[digit] ?? digit);
}

function cleanSpaces(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeCodeKey(code) {
  return toLatinDigits(cleanSpaces(code)).toLowerCase();
}

export function parseKeywords(input) {
  const rawList = Array.isArray(input)
    ? input
    : typeof input === 'string'
      ? input.split(/[,،;\n]+/)
      : [];

  const seen = new Set();
  const keywords = [];

  for (const raw of rawList) {
    if (typeof raw !== 'string') continue;
    const keyword = cleanSpaces(raw).replace(/^#+/, '').trim();
    if (!keyword) continue;
    const key = keyword.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    keywords.push(keyword);
  }

  return keywords;
}

// Source documents can list the same code on more than one distinct item,
// so codes are intentionally not unique; any valid code is accepted.
export function validateProductInput(input) {
  const errors = {};
  const source = input && typeof input === 'object' ? input : {};

  const name = cleanSpaces(source.name);
  if (!name) {
    errors.name = 'اكتب اسم المنتج.';
  } else if (name.length < PRODUCT_LIMITS.nameMin) {
    errors.name = `اسم المنتج لازم يكون ${PRODUCT_LIMITS.nameMin} حروف على الأقل.`;
  } else if (name.length > PRODUCT_LIMITS.nameMax) {
    errors.name = `اسم المنتج أطول من ${PRODUCT_LIMITS.nameMax} حرف.`;
  }

  const code = toLatinDigits(cleanSpaces(source.code));
  if (!code) {
    errors.code = 'اكتب كود المنتج.';
  } else if (code.length > PRODUCT_LIMITS.codeMax) {
    errors.code = `الكود أطول من ${PRODUCT_LIMITS.codeMax} حرف.`;
  } else if (!/^[\p{L}\p{N}_-]+$/u.test(code)) {
    errors.code = 'الكود لازم يكون أرقام أو حروف أو شرطة بدون مسافات.';
  }

  const section = typeof source.section === 'string' ? source.section : '';
  const category = typeof source.category === 'string' ? source.category : '';

  if (!findSection(section)) {
    errors.section = 'اختار القسم.';
  }
  if (!findCategory(section, category)) {
    errors.category = 'اختار التصنيف المناسب للقسم.';
  }

  const keywords = parseKeywords(source.keywords);
  if (keywords.length > PRODUCT_LIMITS.keywordsMax) {
    errors.keywords = `أقصى عدد لكلمات البحث ${PRODUCT_LIMITS.keywordsMax} كلمة.`;
  } else {
    const longKeyword = keywords.find((keyword) => keyword.length > PRODUCT_LIMITS.keywordMaxLength);
    if (longKeyword) {
      errors.keywords = `كل كلمة بحث لازم تكون ${PRODUCT_LIMITS.keywordMaxLength} حرف كحد أقصى.`;
    }
  }

  const ok = Object.keys(errors).length === 0;
  return {
    ok,
    errors,
    value: ok ? { name, code, section, category, keywords } : null,
  };
}
