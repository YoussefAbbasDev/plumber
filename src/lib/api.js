export class ApiError extends Error {
  constructor(message, { errors = null, status = 0 } = {}) {
    super(message);
    this.name = 'ApiError';
    this.errors = errors;
    this.status = status;
  }
}

async function request(url, options = {}) {
  const { method = 'GET', body } = options;
  const init = {
    method,
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  };

  if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new ApiError('مش قادر أوصل للسيرفر. اتأكد من الاتصال وجرّب تاني.');
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errorMessage =
      typeof payload?.error === 'string'
        ? payload.error
        : typeof payload?.error?.message === 'string'
          ? payload.error.message
          : `حصلت مشكلة، جرّب تاني. (${response.status})`;
    throw new ApiError(errorMessage, {
      errors: payload?.errors ?? null,
      status: response.status,
    });
  }

  return payload ?? {};
}

export async function fetchProducts() {
  const data = await request('/api/products');
  return Array.isArray(data.products) ? data.products : [];
}

export async function createProduct(input) {
  const data = await request('/api/products', { method: 'POST', body: input });
  return data.product;
}

export async function updateProduct(id, input) {
  const data = await request(`/api/products/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: input,
  });
  return data.product;
}

export async function deleteProduct(id) {
  await request(`/api/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
