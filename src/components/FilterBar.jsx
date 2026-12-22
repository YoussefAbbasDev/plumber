import { ALL_CATEGORIES, SECTIONS, findSection } from '../../shared/catalog.js';

export function FilterBar({ section, category, onSectionChange, onCategoryChange }) {
  const categories =
    section === 'all' ? ALL_CATEGORIES : (findSection(section)?.categories ?? []);

  return (
    <div className="filters" role="region" aria-label="فلترة المنتجات">
      <div className="filter-row">
        <span className="filter-label" id="filter-section-label">
          القسم
        </span>
        <div className="chip-group" role="group" aria-labelledby="filter-section-label">
          <button
            type="button"
            className={`chip${section === 'all' ? ' is-active' : ''}`}
            aria-pressed={section === 'all'}
            onClick={() => onSectionChange('all')}
          >
            الكل
          </button>
          {SECTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`chip${section === item.id ? ' is-active' : ''}`}
              aria-pressed={section === item.id}
              onClick={() => onSectionChange(item.id)}
            >
              {item.name}
            </button>
          ))}
        </div>
      </div>

      <div className="filter-row">
        <span className="filter-label" id="filter-category-label">
          التصنيف
        </span>
        <div className="chip-group" role="group" aria-labelledby="filter-category-label">
          <button
            type="button"
            className={`chip${category === 'all' ? ' is-active' : ''}`}
            aria-pressed={category === 'all'}
            onClick={() => onCategoryChange('all')}
          >
            الكل
          </button>
          {categories.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`chip${category === item.id ? ' is-active' : ''}`}
              aria-pressed={category === item.id}
              onClick={() => onCategoryChange(item.id)}
            >
              {item.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
