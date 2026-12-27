import { describe, expect, it } from 'vitest';
import { SEED_PRODUCTS } from '../../shared/seed-products.js';
import {
  buildSearchIndex,
  normalizeArabic,
  searchProducts,
} from './search.js';

const index = buildSearchIndex(SEED_PRODUCTS);
const resultsFor = (query) => searchProducts(index, query);
const namesFor = (query) => resultsFor(query).map((result) => result.product.name);
const codesFor = (query) => resultsFor(query).map((result) => result.product.code);

const PIPE_CODES = SEED_PRODUCTS.filter((product) => product.category === 'pipes').map(
  (product) => product.code,
);
const UV_CODES = ['5011047', '5011048', '5011295', '5011296', '5011633', '5011634'];

describe('normalizeArabic', () => {
  it('unifies alef, taa marbuta, alef maqsura and removes diacritics', () => {
    expect(normalizeArabic('أرز')).toBe('ارز');
    expect(normalizeArabic('إزازة')).toBe('ازازه');
    expect(normalizeArabic('ماسورة')).toBe('ماسوره');
    expect(normalizeArabic('محبس زاوية')).toBe('محبس زاويه');
    expect(normalizeArabic('شاى')).toBe('شاي');
    expect(normalizeArabic('مَكَرُونَة')).toBe('مكرونه');
  });

  it('normalizes Latin case, spaces, punctuation and dotted abbreviations', () => {
    expect(normalizeArabic('  Pepsi -- كبير  ')).toBe('pepsi كبير');
    expect(normalizeArabic('B.V.C')).toBe('b v c');
    expect(normalizeArabic('فلانشة 6 بوصة B.V.C 16 بار')).toBe('فلانشه 6 بوصه b v c 16 بار');
  });

  it('separates digits from letters so attached and spaced units match', () => {
    expect(normalizeArabic('16بار')).toBe('16 بار');
    expect(normalizeArabic('50مم')).toBe('50 مم');
    expect(normalizeArabic('2لاكور')).toBe('2 لاكور');
    expect(normalizeArabic('ماسورة63مم')).toBe('ماسوره 63 مم');
    expect(normalizeArabic('٥٠مم')).toBe('50 مم');
    expect(normalizeArabic('G96320AA')).toBe('g 96320 aa');
  });
});

describe('smart search on the plumbing catalog', () => {
  it('returns all products in catalog order for an empty query', () => {
    expect(SEED_PRODUCTS).toHaveLength(387);
    expect(namesFor('')).toHaveLength(SEED_PRODUCTS.length);
    expect(namesFor('   ')).toHaveLength(SEED_PRODUCTS.length);
    expect(codesFor('')).toEqual(SEED_PRODUCTS.map((product) => product.code));
  });

  it('suggests pipes from a short prefix and ignores hamza / taa marbuta spelling', () => {
    const prefixResults = resultsFor('ماس');
    expect(prefixResults).toHaveLength(PIPE_CODES.length);
    expect(prefixResults.every((result) => result.product.category === 'pipes')).toBe(true);
    expect(prefixResults[0].product.name.startsWith('ماسورة')).toBe(true);

    expect([...codesFor('ماسوره')].sort()).toEqual([...PIPE_CODES].sort());
    expect([...codesFor('ماسورة')].sort()).toEqual([...PIPE_CODES].sort());
  });

  it('matches words in any order and with attached or detached units', () => {
    for (const query of ['ماسورة 50', '50 ماسورة', 'ماسورة 50 مم', '50مم ماسورة']) {
      expect(codesFor(query)).toEqual(expect.arrayContaining(['5011078', '5011090']));
    }

    expect(codesFor('ماسورة 50 16')).toEqual(['5011078', '5011090']);
    expect(codesFor('16 50 ماسورة')).toEqual(['5011078', '5011090']);
    expect(codesFor('ماسورة 16 50')).toEqual(['5011078', '5011090']);

    expect(codesFor('16بار')).toEqual(codesFor('16 بار'));
    expect(codesFor('16بار')).toContain('5011078');
    expect(codesFor('50مم')).toEqual(codesFor('50 مم'));
    expect(codesFor('2لاكور')).toEqual(codesFor('2 لاكور'));
    expect(codesFor('2لاكور')).toContain('5011032');
  });

  it('matches plural keywords for products whose names are singular', () => {
    expect(codesFor('مواسير')).toContain('5011078');
    expect(codesFor('محابس')).toContain('5011021');
    expect(codesFor('فلاتر')).toContain('5011016');
    expect(codesFor('خلاطات')).toContain('5011135');
    expect(codesFor('طبات')).toContain('5011354');
    expect(codesFor('مسامير')).toContain('5011122');
    expect(codesFor('مفاتيح')).toContain('5011314');
  });

  it('finds the whole B.V.C category however the name is typed', () => {
    for (const query of ['bvc', 'BVC', 'B.V.C', 'b v c', 'بى فى سى']) {
      const results = resultsFor(query);
      expect(results).toHaveLength(42);
      expect(results.every((result) => result.product.category === 'bvc')).toBe(true);
    }
  });

  it('finds UV filter parts by UV, يوفى or يو فى', () => {
    expect(codesFor('UV').sort()).toEqual([...UV_CODES].sort());
    for (const query of ['يو فى', 'يوفى']) {
      expect(codesFor(query)).toEqual(expect.arrayContaining(UV_CODES));
    }
  });

  it('tolerates small typos and source spelling variants', () => {
    expect([...codesFor('ماسورا')].sort()).toEqual([...PIPE_CODES].sort());
    expect(namesFor('ماسورا')[0].startsWith('ماسورة')).toBe(true);

    expect(codesFor('باسقط')).toEqual(expect.arrayContaining(['5011317', '5011605']));
    expect(codesFor('اسنلس')[0]).toBe('5011084');
    expect(codesFor('يوفى')).toEqual(expect.arrayContaining(UV_CODES));
    expect(codesFor('سنيورك')).toContain('5017011');
  });

  it('finds pools, brands and manual aliases through keywords', () => {
    const poolResults = resultsFor('مسبح');
    expect(poolResults).toHaveLength(22);
    expect(poolResults.every((result) => result.product.category === 'pools')).toBe(true);

    const duravitResults = resultsFor('Duravit');
    expect(duravitResults.length).toBeGreaterThan(0);
    expect(duravitResults.every((result) => result.product.category === 'duravit')).toBe(true);
    expect(duravitResults.map((result) => result.product.code)).toContain('5011215');

    expect(codesFor('ideal standard')).toEqual(
      expect.arrayContaining(['5011046', '5011640', '5011372']),
    );
    expect(codesFor('G96320AA')[0]).toBe('5005838');
    expect(codesFor('يدخلاط')[0]).toBe('5005838');
  });

  it('finds the added plumbing batch and keeps old aliases searchable', () => {
    expect(namesFor('صفيحة منشار بولاندى')).toEqual(['صفيحة منشار بولاندى']);
    expect(namesFor('شداد حوض وش')).toEqual(['شداد حوض وش']);
    expect(codesFor('بليه 6204')).toContain('5001112');
    expect(namesFor('مقبض هاند مكسر')).toEqual(['مقبض هاند مكسر ايديال استندر']);
  });

  it('keeps distinct products that share a source code separately searchable', () => {
    const laser = resultsFor('ليزر')[0].product;
    expect(laser).toMatchObject({ name: 'خلاط ليزر', code: '5011001' });

    const boiler = resultsFor('غلاية')[0].product;
    expect(boiler).toMatchObject({ name: 'حنفية غلاية شاي', code: '5011001' });
    expect(boiler.id).not.toBe(laser.id);
  });

  it('returns an empty list instead of unrelated results', () => {
    expect(namesFor('منتج غير موجود خالص')).toEqual([]);
    expect(namesFor('zzzzz')).toEqual([]);
  });

  it('runs fast on a large catalog', () => {
    const large = [];
    for (let i = 0; i < 3000; i += 1) {
      const base = SEED_PRODUCTS[i % SEED_PRODUCTS.length];
      large.push({ ...base, id: `p-${i}`, name: `${base.name} ${i}`, keywords: [...base.keywords] });
    }
    const largeIndex = buildSearchIndex(large);
    const startedAt = performance.now();
    const results = searchProducts(largeIndex, 'ماسورة 50');
    const elapsed = performance.now() - startedAt;

    expect(results.length).toBeGreaterThan(0);
    expect(elapsed).toBeLessThan(150);
  });
});
