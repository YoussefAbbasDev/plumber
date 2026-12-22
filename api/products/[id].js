import { readJsonBody, sendJson } from '../_lib/vercel-handler.js';
import { createBlobStore } from '../_lib/blob-store.js';
import { routeProductRequest, createProductService } from '../_lib/product-service.js';

export default async function handler(req, res) {
  const method = (req.method || 'GET').toUpperCase();
  if (!['PATCH', 'PUT', 'DELETE'].includes(method)) {
    return sendJson(res, 405, { error: 'الطريقة غير مدعومة.' });
  }

  try {
    const rawId = req.query?.id;
    const id = Array.isArray(rawId) ? rawId[0] : rawId;
    const body = method === 'DELETE' ? null : readJsonBody(req);
    const service = createProductService(createBlobStore());
    const result = await routeProductRequest(service, { method, id, body });
    return sendJson(res, result.status, result.body);
  } catch (error) {
    console.error('Product update parsing error:', error);
    return sendJson(res, 400, { error: 'البيانات المرسلة غير صالحة.' });
  }
}
