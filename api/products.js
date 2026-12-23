import { readJsonBody, sendJson } from './_lib/vercel-handler.js';
import { createBlobStore } from './_lib/blob-store.js';
import { routeProductRequest, createProductService } from './_lib/product-service.js';

export default async function handler(req, res) {
  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'POST') {
    return sendJson(res, 405, { error: 'الطريقة غير مدعومة.' });
  }

  try {
    const body = method === 'POST' ? readJsonBody(req) : undefined;
    const service = createProductService(createBlobStore());
    const result = await routeProductRequest(service, { method, body });
    return sendJson(res, result.status, result.body);
  } catch (error) {
    console.error('Product request parsing error:', error);
    return sendJson(res, 400, { error: 'البيانات المرسلة غير صالحة.' });
  }
}
