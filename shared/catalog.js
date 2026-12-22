export const SECTIONS = [
  {
    id: 'plumbing',
    name: 'السباكة',
    categories: [
      { id: 'pools', name: 'حمام السباحة' },
      { id: 'pipes', name: 'المواسير' },
      { id: 'valves', name: 'محابس وحنفيات' },
      { id: 'duravit', name: 'ديورافيت' },
      { id: 'filters', name: 'فلاتر المياه' },
      { id: 'hoses', name: 'وصلات وخراطيم' },
      { id: 'clamps', name: 'قفيز فشر وكوليه' },
      { id: 'flush-tank', name: 'الفلاش تانك' },
      { id: 'steel', name: 'حديد مجلفن وسملس' },
      { id: 'bvc', name: 'B.V.C' },
      { id: 'drainage', name: 'صرف كاسل' },
      { id: 'nickel', name: 'نواكل' },
      { id: 'poly', name: 'بولى' },
      { id: 'general', name: 'لوازم عامة' },
    ],
  },
];

export const PRODUCT_LIMITS = {
  nameMin: 2,
  nameMax: 60,
  codeMax: 20,
  keywordsMax: 12,
  keywordMaxLength: 30,
  maxProducts: 2000,
};

export const ALL_CATEGORIES = SECTIONS.flatMap((section) =>
  section.categories.map((category) => ({
    ...category,
    sectionId: section.id,
    sectionName: section.name,
  })),
);

export function findSection(sectionId) {
  return SECTIONS.find((section) => section.id === sectionId) ?? null;
}

export function findCategory(sectionId, categoryId) {
  const section = findSection(sectionId);
  if (!section) return null;
  return section.categories.find((category) => category.id === categoryId) ?? null;
}

export function getSectionName(sectionId) {
  return findSection(sectionId)?.name ?? '';
}

export function getCategoryName(sectionId, categoryId) {
  return findCategory(sectionId, categoryId)?.name ?? '';
}

export function isValidSectionCategory(sectionId, categoryId) {
  return Boolean(findCategory(sectionId, categoryId));
}
