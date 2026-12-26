import { useEffect, useRef, useState } from 'react';
import { getCategoryName, getSectionName } from '../../shared/catalog.js';
import { CheckIcon, CopyIcon, PencilIcon, TrashIcon } from './Icons.jsx';

export function ProductCard({ product, selected, canManage, onCopy, onEdit, onDelete }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(null);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  async function handleCopy() {
    const ok = await onCopy(product.code);
    if (!ok) return;
    setCopied(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <article
      id={`product-card-${product.id}`}
      className={`product-card${selected ? ' is-selected' : ''}`}
      aria-label={`${product.name}، الكود ${product.code}`}
    >
      <div className="card-top">
        <div className="card-badges">
          <span className="badge badge-section">{getSectionName(product.section)}</span>
          <span className="badge badge-category">
            {getCategoryName(product.section, product.category)}
          </span>
        </div>
        {canManage ? (
          <div className="card-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={() => onEdit(product)}
              aria-label={`تعديل ${product.name}`}
              title="تعديل المنتج"
            >
              <PencilIcon size={17} />
            </button>
            <button
              type="button"
              className="icon-btn icon-btn-danger"
              onClick={() => onDelete(product)}
              aria-label={`مسح ${product.name}`}
              title="مسح المنتج"
            >
              <TrashIcon size={17} />
            </button>
          </div>
        ) : null}
      </div>

      <h3 className="product-name">{product.name}</h3>

      <div className="code-strip">
        <span className="code-label">الكود</span>
        <span className="code-value" dir="ltr">
          {product.code}
        </span>
        <button
          type="button"
          className={`copy-btn${copied ? ' is-copied' : ''}`}
          onClick={handleCopy}
          aria-label={`نسخ كود ${product.name}`}
          title="نسخ الكود"
        >
          {copied ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
          <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
        </button>
      </div>
    </article>
  );
}
