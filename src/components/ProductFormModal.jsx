import { useState } from 'react';
import {
  PRODUCT_LIMITS,
  SECTIONS,
  findSection,
  getCategoryName,
  getSectionName,
} from '../../shared/catalog.js';
import { validateProductInput } from '../../shared/validation.js';
import { ApiError } from '../lib/api.js';
import { AlertIcon, CheckIcon, PlusIcon } from './Icons.jsx';
import { Modal } from './Modal.jsx';

function getInitialValues(product) {
  const sectionId =
    product?.section && findSection(product.section) ? product.section : SECTIONS[0].id;
  const section = findSection(sectionId);
  const categoryId = section.categories.some((item) => item.id === product?.category)
    ? product.category
    : section.categories[0]?.id ?? '';

  return {
    name: product?.name ?? '',
    code: product?.code ?? '',
    section: sectionId,
    category: categoryId,
    keywords: Array.isArray(product?.keywords) ? product.keywords.join('، ') : '',
  };
}

const FIELD_ORDER = ['name', 'code', 'section', 'category', 'keywords'];

function duplicateReasonLabel(reasons) {
  const labels = [];
  if (reasons.includes('name')) labels.push('نفس الاسم');
  if (reasons.includes('code')) labels.push('نفس الكود');
  return labels.join(' و ');
}

export function ProductFormModal({ product, onClose, onSave, onShowExisting }) {
  const isEdit = Boolean(product);
  const [values, setValues] = useState(() => getInitialValues(product));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [duplicates, setDuplicates] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const section = findSection(values.section) ?? SECTIONS[0];
  const categories = section.categories;

  function clearFieldErrors(fields) {
    setErrors((current) => {
      if (!fields.some((field) => current[field])) return current;
      const next = { ...current };
      fields.forEach((field) => delete next[field]);
      return next;
    });
    setDuplicates((current) => (current.length ? [] : current));
    if (formError) setFormError('');
  }

  function setField(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    clearFieldErrors([field]);
  }

  function handleSectionChange(event) {
    const nextSectionId = event.target.value;
    const nextCategories = findSection(nextSectionId)?.categories ?? [];
    setValues((current) => {
      const keepCategory = nextCategories.some((item) => item.id === current.category);
      return {
        ...current,
        section: nextSectionId,
        category: keepCategory ? current.category : nextCategories[0]?.id ?? '',
      };
    });
    clearFieldErrors(['section', 'category']);
  }

  function handleClose() {
    if (!submitting) onClose();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    const validation = validateProductInput(values);

    if (!validation.ok) {
      setErrors(validation.errors);
      setFormError('');
      setDuplicates([]);
      const firstInvalid = FIELD_ORDER.find((field) => validation.errors[field]);
      if (firstInvalid) document.getElementById(`product-${firstInvalid}`)?.focus();
      return;
    }

    setSubmitting(true);
    setErrors({});
    setFormError('');
    setDuplicates([]);

    try {
      await onSave(validation.value);
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.errors) setErrors(error.errors);
        setDuplicates(Array.isArray(error.duplicates) ? error.duplicates : []);
        setFormError(error.message || 'تعذر حفظ المنتج.');
      } else {
        setDuplicates([]);
        setFormError('تعذر حفظ المنتج. جرّب تاني.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title={isEdit ? 'تعديل المنتج' : 'إضافة منتج جديد'}
      subtitle={
        isEdit
          ? 'عدّل البيانات ثم احفظ التغييرات.'
          : 'اكتب البيانات الأساسية، والمنتج هيظهر لكل الزوار فورًا.'
      }
      onClose={handleClose}
    >
      <form className="product-form" onSubmit={handleSubmit} noValidate>
        {formError ? (
          <div className="form-alert" role="alert">
            <AlertIcon size={17} />
            <span>{formError}</span>
          </div>
        ) : null}

        {duplicates.length > 0 ? (
          <div className="duplicate-panel" role="region" aria-label="الصنف الموجود بالفعل">
            <p className="duplicate-panel-title">الصنف الموجود في الكتالوج:</p>
            <ul className="duplicate-list">
              {duplicates.map(({ product: existing, reasons }) => (
                <li className="duplicate-card" key={existing.id}>
                  <div className="duplicate-card-info">
                    <p className="duplicate-name">{existing.name}</p>
                    <div className="duplicate-meta">
                      <span className="duplicate-code" dir="ltr">
                        {existing.code}
                      </span>
                      <span className="duplicate-category">
                        {getSectionName(existing.section)} ·{' '}
                        {getCategoryName(existing.section, existing.category)}
                      </span>
                    </div>
                  </div>
                  <div className="duplicate-card-side">
                    <span className="duplicate-reason">
                      {duplicateReasonLabel(reasons)}
                    </span>
                    {onShowExisting ? (
                      <button
                        type="button"
                        className="btn btn-ghost duplicate-show"
                        onClick={() => onShowExisting(existing)}
                      >
                        عرض في الكتالوج
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="form-row form-row-name-code">
          <div className="field">
            <label htmlFor="product-name">
              اسم المنتج <span className="req" aria-hidden="true">*</span>
            </label>
            <input
              id="product-name"
              data-autofocus
              type="text"
              value={values.name}
              onChange={(event) => setField('name', event.target.value)}
              placeholder="مثال: ماسورة 50مم 16 بار"
              maxLength={PRODUCT_LIMITS.nameMax}
              autoComplete="off"
              disabled={submitting}
              aria-invalid={errors.name ? 'true' : undefined}
              aria-describedby={errors.name ? 'product-name-error' : undefined}
            />
            {errors.name ? (
              <p className="field-error" id="product-name-error">
                {errors.name}
              </p>
            ) : null}
          </div>

          <div className="field">
            <label htmlFor="product-code">
              الكود <span className="req" aria-hidden="true">*</span>
            </label>
            <input
              id="product-code"
              className="code-input"
              type="text"
              dir="ltr"
              value={values.code}
              onChange={(event) => setField('code', event.target.value)}
              placeholder="5011078"
              maxLength={PRODUCT_LIMITS.codeMax}
              autoComplete="off"
              disabled={submitting}
              aria-invalid={errors.code ? 'true' : undefined}
              aria-describedby={errors.code ? 'product-code-error' : undefined}
            />
            {errors.code ? (
              <p className="field-error" id="product-code-error">
                {errors.code}
              </p>
            ) : null}
          </div>
        </div>

        <div className="form-row">
          <div className="field">
            <label htmlFor="product-section">
              القسم <span className="req" aria-hidden="true">*</span>
            </label>
            <select
              id="product-section"
              value={values.section}
              onChange={handleSectionChange}
              disabled={submitting}
              aria-invalid={errors.section ? 'true' : undefined}
              aria-describedby={errors.section ? 'product-section-error' : undefined}
            >
              {SECTIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            {errors.section ? (
              <p className="field-error" id="product-section-error">
                {errors.section}
              </p>
            ) : null}
          </div>

          <div className="field">
            <label htmlFor="product-category">
              التصنيف <span className="req" aria-hidden="true">*</span>
            </label>
            <select
              id="product-category"
              value={values.category}
              onChange={(event) => setField('category', event.target.value)}
              disabled={submitting || categories.length === 0}
              aria-invalid={errors.category ? 'true' : undefined}
              aria-describedby={errors.category ? 'product-category-error' : undefined}
            >
              {categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            {errors.category ? (
              <p className="field-error" id="product-category-error">
                {errors.category}
              </p>
            ) : null}
          </div>
        </div>

        <div className="field">
          <label htmlFor="product-keywords">
            كلمات بحث إضافية <span className="optional">اختياري</span>
          </label>
          <input
            id="product-keywords"
            type="text"
            value={values.keywords}
            onChange={(event) => setField('keywords', event.target.value)}
            placeholder="مثال: مواسير، ماسوره"
            maxLength={500}
            autoComplete="off"
            disabled={submitting}
            aria-invalid={errors.keywords ? 'true' : undefined}
            aria-describedby={
              errors.keywords ? 'product-keywords-error' : 'product-keywords-hint'
            }
          />
          {errors.keywords ? (
            <p className="field-error" id="product-keywords-error">
              {errors.keywords}
            </p>
          ) : (
            <p className="field-hint" id="product-keywords-hint">
              افصل بين الكلمات بفاصلة. استخدمها للأسماء الشائعة أو طرق الكتابة المختلفة.
            </p>
          )}
        </div>

        <div className="form-actions">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleClose}
            disabled={submitting}
          >
            إلغاء
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? (
              <span className="spinner" aria-hidden="true" />
            ) : isEdit ? (
              <CheckIcon size={18} />
            ) : (
              <PlusIcon size={18} />
            )}
            {submitting ? 'جاري الحفظ…' : isEdit ? 'حفظ التعديلات' : 'إضافة المنتج'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
