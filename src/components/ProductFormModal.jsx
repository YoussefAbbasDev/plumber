import { useState } from 'react';
import { PRODUCT_LIMITS, SECTIONS, findSection } from '../../shared/catalog.js';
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

export function ProductFormModal({ product, onClose, onSave }) {
  const isEdit = Boolean(product);
  const [values, setValues] = useState(() => getInitialValues(product));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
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
      const firstInvalid = FIELD_ORDER.find((field) => validation.errors[field]);
      if (firstInvalid) document.getElementById(`product-${firstInvalid}`)?.focus();
      return;
    }

    setSubmitting(true);
    setErrors({});
    setFormError('');

    try {
      await onSave(validation.value);
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.errors) setErrors(error.errors);
        setFormError(error.message || 'تعذر حفظ المنتج.');
      } else {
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
