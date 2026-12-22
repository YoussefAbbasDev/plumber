import { useEffect, useId, useRef, useState } from 'react';
import { getCategoryName, getSectionName } from '../../shared/catalog.js';
import { CheckIcon, CopyIcon, SearchIcon, XIcon } from './Icons.jsx';

export function SearchBox({ query, onChange, suggestions, onSelect, onCopy }) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [copiedCode, setCopiedCode] = useState(null);
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const optionRefs = useRef([]);
  const copyTimerRef = useRef(null);
  const listboxId = useId();

  const hasQuery = query.trim().length > 0;
  const showPanel = open && hasQuery;

  useEffect(() => {
    function handleOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    }
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, []);

  useEffect(() => {
    if (activeIndex >= suggestions.length) setActiveIndex(-1);
  }, [activeIndex, suggestions.length]);

  useEffect(() => {
    if (activeIndex < 0) return;
    optionRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  useEffect(
    () => () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    },
    [],
  );

  function handleInputChange(event) {
    onChange(event.target.value);
    setOpen(true);
    setActiveIndex(-1);
  }

  function choose(product) {
    setOpen(false);
    setActiveIndex(-1);
    onSelect(product);
  }

  function handleClear() {
    onChange('');
    setOpen(false);
    setActiveIndex(-1);
    inputRef.current?.focus();
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown') {
      if (suggestions.length === 0) return;
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) =>
        current < suggestions.length - 1 ? current + 1 : 0,
      );
    } else if (event.key === 'ArrowUp') {
      if (suggestions.length === 0) return;
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) =>
        current > 0 ? current - 1 : suggestions.length - 1,
      );
    } else if (event.key === 'Enter') {
      if (showPanel && activeIndex >= 0 && suggestions[activeIndex]) {
        event.preventDefault();
        choose(suggestions[activeIndex]);
      }
    } else if (event.key === 'Escape') {
      if (showPanel) {
        event.preventDefault();
        setOpen(false);
        setActiveIndex(-1);
      }
    }
  }

  async function handleCopyClick(event, code) {
    event.stopPropagation();
    const ok = await onCopy(code);
    if (!ok) return;
    setCopiedCode(code);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedCode(null), 1600);
  }

  const optionId = (index) => `${listboxId}-option-${index}`;

  return (
    <div className="search-box" ref={containerRef}>
      <div className="search-field">
        <SearchIcon size={21} className="search-field-icon" />
        <input
          ref={inputRef}
          id="product-search"
          type="text"
          role="combobox"
          aria-label="ابحث باسم المنتج"
          aria-expanded={showPanel}
          aria-controls={showPanel ? listboxId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={
            showPanel && activeIndex >= 0 ? optionId(activeIndex) : undefined
          }
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          maxLength={70}
          placeholder="ابحث باسم المنتج…"
          value={query}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            if (query.trim()) setOpen(true);
          }}
          onClick={() => {
            if (query.trim()) setOpen(true);
          }}
        />

        {query ? (
          <button
            type="button"
            className="search-clear"
            onClick={handleClear}
            aria-label="مسح البحث"
            title="مسح البحث"
          >
            <XIcon size={17} />
          </button>
        ) : null}
      </div>

      {showPanel ? (
        <div className="search-panel">
          {suggestions.length > 0 ? (
            <ul
              className="suggestion-list"
              id={listboxId}
              role="listbox"
              aria-label="المنتجات المقترحة"
            >
              {suggestions.map((product, index) => {
                const active = index === activeIndex;
                const copied = copiedCode === product.code;
                return (
                  <li
                    key={product.id}
                    id={optionId(index)}
                    role="option"
                    aria-selected={active}
                    ref={(element) => {
                      optionRefs.current[index] = element;
                    }}
                    className={`suggestion${active ? ' is-active' : ''}`}
                    onClick={() => choose(product)}
                    onMouseEnter={() => setActiveIndex(index)}
                  >
                    <span className="suggestion-main">
                      <span className="suggestion-name">{product.name}</span>
                      <span className="suggestion-meta">
                        {getSectionName(product.section)}
                        <span aria-hidden="true">·</span>
                        {getCategoryName(product.section, product.category)}
                      </span>
                    </span>
                    <span className="suggestion-code" dir="ltr">
                      {product.code}
                    </span>
                    <button
                      type="button"
                      className={`icon-btn suggestion-copy${copied ? ' is-copied' : ''}`}
                      onClick={(event) => handleCopyClick(event, product.code)}
                      aria-label={`نسخ كود ${product.name}`}
                      title={copied ? 'تم النسخ' : 'نسخ الكود'}
                    >
                      {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="search-empty" role="status">
              مفيش منتج بالاسم ده.
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
