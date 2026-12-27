import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_CATEGORIES,
  findSection,
  getCategoryName,
  getSectionName,
} from '../shared/catalog.js';
import { DeleteModal } from './components/DeleteModal.jsx';
import { FilterBar } from './components/FilterBar.jsx';
import {
  AlertIcon,
  EmptyBoxIcon,
  LogOutIcon,
  PlusIcon,
  RefreshIcon,
  TagIcon,
  UserIcon,
  XIcon,
} from './components/Icons.jsx';
import { LoginModal } from './components/LoginModal.jsx';
import { ProductCard } from './components/ProductCard.jsx';
import { ProductFormModal } from './components/ProductFormModal.jsx';
import { SearchBox } from './components/SearchBox.jsx';
import { Toast } from './components/Toast.jsx';
import {
  ApiError,
  createProduct,
  deleteProduct,
  fetchProducts,
  updateProduct,
} from './lib/api.js';
import {
  authAvailable,
  getCurrentSession,
  onAuthChange,
  signOut,
} from './lib/auth.js';
import { copyText } from './lib/clipboard.js';
import { buildSearchIndex, searchProducts } from './lib/search.js';

const SUGGESTION_LIMIT = 7;
const SKELETON_COUNT = 8;

function prefersReducedMotion() {
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

export default function App() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [section, setSection] = useState('all');
  const [category, setCategory] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [pendingScrollId, setPendingScrollId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [deletingProduct, setDeletingProduct] = useState(null);
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const notify = useCallback((message, type = 'success') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), type, message });
    toastTimerRef.current = window.setTimeout(
      () => setToast(null),
      type === 'error' ? 4200 : 2800,
    );
  }, []);

  useEffect(
    () => () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    },
    [],
  );

  const loadProducts = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
      setLoadError('');
    }
    try {
      const list = await fetchProducts();
      setProducts(list);
      setLoadError('');
    } catch (error) {
      if (!silent) {
        setLoadError(
          error instanceof ApiError
            ? error.message
            : 'مش قادر أحمل المنتجات دلوقتي. جرّب تحديث الصفحة.',
        );
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthChange((nextSession) => {
      if (active) setSession(nextSession);
    });

    getCurrentSession()
      .then((current) => {
        if (active) setSession(current);
      })
      .catch(() => {
        if (active) setSession(null);
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (authReady && !session) {
      setFormOpen(false);
      setEditingProduct(null);
      setDeletingProduct(null);
    }
  }, [authReady, session]);

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        loadProducts({ silent: true });
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [loadProducts]);

  const indexedProducts = useMemo(() => buildSearchIndex(products), [products]);

  const filteredIndex = useMemo(
    () =>
      indexedProducts.filter(({ product }) => {
        const matchesSection = section === 'all' || product.section === section;
        const matchesCategory = category === 'all' || product.category === category;
        return matchesSection && matchesCategory;
      }),
    [indexedProducts, section, category],
  );

  const searchResults = useMemo(
    () => searchProducts(filteredIndex, query),
    [filteredIndex, query],
  );

  const visibleProducts = useMemo(
    () => searchResults.map((result) => result.product),
    [searchResults],
  );

  const suggestions = useMemo(
    () => visibleProducts.slice(0, SUGGESTION_LIMIT),
    [visibleProducts],
  );

  useEffect(() => {
    if (!pendingScrollId) return;
    const element = document.getElementById(`product-card-${pendingScrollId}`);
    if (element) {
      element.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'center',
      });
    }
    setPendingScrollId(null);
  }, [pendingScrollId, visibleProducts]);

  const trimmedQuery = query.trim();
  const hasActiveFilters = trimmedQuery !== '' || section !== 'all' || category !== 'all';

  const handleCopy = useCallback(
    async (code) => {
      const ok = await copyText(code);
      if (ok) {
        notify(`تم نسخ الكود ${code}`);
      } else {
        notify('تعذر النسخ التلقائي. انسخ الكود يدويًا.', 'error');
      }
      return ok;
    },
    [notify],
  );

  const handleSectionChange = useCallback((nextSection) => {
    setSection(nextSection);
    if (nextSection !== 'all') {
      const validCategoryIds = new Set(
        (findSection(nextSection)?.categories ?? []).map((item) => item.id),
      );
      setCategory((current) =>
        current !== 'all' && !validCategoryIds.has(current) ? 'all' : current,
      );
    }
  }, []);

  const handleCategoryChange = useCallback((nextCategory) => {
    setCategory(nextCategory);
  }, []);

  const handleClearAll = useCallback(() => {
    setQuery('');
    setSection('all');
    setCategory('all');
    setSelectedId(null);
  }, []);

  const handleSelectSuggestion = useCallback((product) => {
    setSelectedId(product.id);
    setPendingScrollId(product.id);
  }, []);

  const handleShowExisting = useCallback((existing) => {
    if (!existing?.id) return;
    setProducts((current) =>
      current.some((item) => item.id === existing.id) ? current : [existing, ...current],
    );
    setQuery('');
    setSection('all');
    setCategory('all');
    setSelectedId(existing.id);
    setPendingScrollId(existing.id);
    setFormOpen(false);
    setEditingProduct(null);
  }, []);

  const canManage = Boolean(session);

  function handleOpenAdd() {
    if (!canManage) return;
    setEditingProduct(null);
    setFormOpen(true);
  }

  function handleOpenEdit(product) {
    if (!canManage) return;
    setEditingProduct(product);
    setFormOpen(true);
  }

  function handleCloseForm() {
    setFormOpen(false);
    setEditingProduct(null);
  }

  function handleLoginSuccess(nextSession) {
    setSession(nextSession);
    setLoginOpen(false);
    notify('تم تسجيل الدخول. دلوقتي تقدر تضيف وتعدّل المنتجات.');
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
      notify('تم تسجيل الخروج.');
    } catch (error) {
      notify(
        error instanceof ApiError ? error.message : 'تعذر تسجيل الخروج. جرّب تاني.',
        'error',
      );
    } finally {
      setSigningOut(false);
    }
  }

  async function handleSaveProduct(input) {
    if (editingProduct) {
      const updated = await updateProduct(editingProduct.id, input);
      setProducts((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setSelectedId(updated.id);
      setPendingScrollId(updated.id);
      setFormOpen(false);
      setEditingProduct(null);
      notify(`تم حفظ تعديلات «${updated.name}»`);
      return;
    }

    const created = await createProduct(input);
    setProducts((current) => [created, ...current.filter((item) => item.id !== created.id)]);
    setQuery('');
    setSection('all');
    setCategory('all');
    setSelectedId(created.id);
    setPendingScrollId(created.id);
    setFormOpen(false);
    setEditingProduct(null);
    notify(`تمت إضافة «${created.name}» بكود ${created.code}`);
  }

  async function handleConfirmDelete(product) {
    let alreadyGone = false;
    try {
      await deleteProduct(product.id);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        alreadyGone = true;
      } else {
        throw error;
      }
    }

    setProducts((current) => current.filter((item) => item.id !== product.id));
    setSelectedId((current) => (current === product.id ? null : current));
    setDeletingProduct(null);
    notify(
      alreadyGone ? 'المنتج كان متمسح بالفعل.' : `تم مسح «${product.name}» من الكتالوج`,
    );
  }

  let heading = 'كل المنتجات';
  if (trimmedQuery) {
    heading = 'نتائج البحث';
  } else if (section !== 'all' && category !== 'all') {
    heading = `${getSectionName(section)} · ${getCategoryName(section, category)}`;
  } else if (section !== 'all') {
    heading = getSectionName(section);
  } else if (category !== 'all') {
    heading = ALL_CATEGORIES.find((item) => item.id === category)?.name ?? 'كل المنتجات';
  }

  const dataReady = !loading && !loadError;
  const showFilters = dataReady && products.length > 0;
  const addDisabled = loading || Boolean(loadError);

  return (
    <div className="site-shell">
      <header className="site-header">
        <div className="container header-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <TagIcon size={20} />
            </span>
            <span className="brand-name">دليل الأكواد</span>
          </div>

          <div className="header-actions">
            {authReady && canManage ? (
              <>
                <button
                  type="button"
                  className="btn btn-ghost auth-button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  aria-label="تسجيل الخروج"
                  title={session?.user?.email ?? 'تسجيل الخروج'}
                >
                  <LogOutIcon size={16} />
                  <span>خروج</span>
                </button>
                <button
                  type="button"
                  className="btn btn-accent add-button"
                  onClick={handleOpenAdd}
                  disabled={addDisabled}
                >
                  <PlusIcon size={18} />
                  <span>أضف منتج</span>
                </button>
              </>
            ) : null}

            {authReady && !canManage ? (
              <button
                type="button"
                className="btn btn-ghost auth-button"
                onClick={() => setLoginOpen(true)}
                disabled={!authAvailable()}
                aria-label="دخول المسؤول"
                title={authAvailable() ? undefined : 'إعدادات Supabase ناقصة'}
              >
                <UserIcon size={16} />
                <span>دخول المسؤول</span>
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="container main-content">
        <h1 className="sr-only">دليل الأكواد — ابحث عن المنتج واعرف كوده</h1>

        <section className="toolbar" aria-label="البحث والفلترة">
          <SearchBox
            query={query}
            onChange={setQuery}
            suggestions={suggestions}
            onSelect={handleSelectSuggestion}
            onCopy={handleCopy}
          />
          {showFilters ? (
            <FilterBar
              section={section}
              category={category}
              onSectionChange={handleSectionChange}
              onCategoryChange={handleCategoryChange}
            />
          ) : null}
        </section>

        <section className="catalog" id="catalog" aria-labelledby="catalog-title">
          <div className="results-head">
            <h2 id="catalog-title">{heading}</h2>
            <div className="results-tools">
              {dataReady && hasActiveFilters ? (
                <button type="button" className="text-btn" onClick={handleClearAll}>
                  <XIcon size={14} />
                  مسح الكل
                </button>
              ) : null}
              {dataReady ? (
                <span className="result-count" aria-live="polite">
                  النتائج: {visibleProducts.length}
                </span>
              ) : null}
            </div>
          </div>

          {loading ? (
            <>
              <p className="sr-only" role="status">
                جاري تحميل المنتجات…
              </p>
              <div className="product-grid" aria-hidden="true">
                {Array.from({ length: SKELETON_COUNT }, (_, index) => (
                  <div className="skeleton-card" key={index}>
                    <div className="skeleton-row">
                      <span className="skeleton-pill" />
                      <span className="skeleton-pill skeleton-pill-short" />
                    </div>
                    <span className="skeleton-line" />
                    <span className="skeleton-line skeleton-line-short" />
                    <div className="skeleton-strip" />
                  </div>
                ))}
              </div>
            </>
          ) : null}

          {!loading && loadError ? (
            <div className="state-card" role="alert">
              <span className="state-icon state-icon-error" aria-hidden="true">
                <AlertIcon size={24} />
              </span>
              <h3>مش قادر أحمل المنتجات</h3>
              <p>{loadError}</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => loadProducts()}
              >
                <RefreshIcon size={17} />
                جرّب تاني
              </button>
            </div>
          ) : null}

          {dataReady && products.length === 0 ? (
            <div className="state-card">
              <span className="state-icon" aria-hidden="true">
                <EmptyBoxIcon size={24} />
              </span>
              <h3>الكتالوج فاضي</h3>
              <p>
                {canManage
                  ? 'أضف أول منتج عشان يظهر لكل الزوار.'
                  : 'مفيش منتجات منشورة حاليًا.'}
              </p>
              {canManage ? (
                <button type="button" className="btn btn-primary" onClick={handleOpenAdd}>
                  <PlusIcon size={18} />
                  إضافة منتج
                </button>
              ) : null}
            </div>
          ) : null}

          {dataReady && products.length > 0 && visibleProducts.length === 0 ? (
            <div className="state-card">
              <span className="state-icon" aria-hidden="true">
                <SearchEmptyIcon />
              </span>
              <h3>مفيش نتائج مطابقة</h3>
              <p>
                {trimmedQuery
                  ? 'جرّب كلمة تانية أو طريقة كتابة مختلفة، أو شيل الفلاتر.'
                  : 'مفيش منتجات في الاختيار ده. جرّب قسم أو تصنيف تاني.'}
              </p>
              <button type="button" className="btn btn-primary" onClick={handleClearAll}>
                <XIcon size={17} />
                مسح البحث والفلاتر
              </button>
            </div>
          ) : null}

          {dataReady && visibleProducts.length > 0 ? (
            <div className="product-grid">
              {visibleProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  selected={selectedId === product.id}
                  canManage={canManage}
                  onCopy={handleCopy}
                  onEdit={handleOpenEdit}
                  onDelete={setDeletingProduct}
                />
              ))}
            </div>
          ) : null}
        </section>
      </main>

      {formOpen ? (
        <ProductFormModal
          product={editingProduct}
          onClose={handleCloseForm}
          onSave={handleSaveProduct}
          onShowExisting={handleShowExisting}
        />
      ) : null}

      {loginOpen ? (
        <LoginModal onClose={() => setLoginOpen(false)} onSuccess={handleLoginSuccess} />
      ) : null}

      {deletingProduct ? (
        <DeleteModal
          product={deletingProduct}
          onClose={() => setDeletingProduct(null)}
          onConfirm={handleConfirmDelete}
        />
      ) : null}

      <Toast toast={toast} />
    </div>
  );
}

function SearchEmptyIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="10.5" cy="10.5" r="6.2" />
      <path d="m15.3 15.3 4.4 4.4M8.2 10.5h4.6" />
    </svg>
  );
}
