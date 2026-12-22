import { readJsonBody, sendJson } from './vercel-handler.js';
import { createBlobStore } from './blob-store.js';
import { routeProductRequest, createProductService } from './product-service.js';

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
