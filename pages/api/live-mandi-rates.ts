// pages/api/live-mandi-rates.ts
// Mandi 2.0: Strictly verified market data from data.gov.in / Agmarknet.
// Zero Gemini usage. Zero estimation. No fake fallback prices.

import { fetchVerifiedMandiRates } from '../../services/mandiService';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || '127.0.0.1';
  const { commodity, district, state = 'Karnataka', market } = req.body || req.query || {};

  try {
    const result = await fetchVerifiedMandiRates({
      params: {
        commodity: typeof commodity === 'string' ? commodity : undefined,
        district: typeof district === 'string' ? district : undefined,
        state: typeof state === 'string' ? state : 'Karnataka',
        market: typeof market === 'string' ? market : undefined,
        limit: 20
      },
      clientIp
    });

    if (!result.success) {
      const statusCode = result.errorCode === 'RATE_LIMITED' ? 429 : result.errorCode === 'INVALID_INPUT' ? 400 : 200;
      return res.status(statusCode).json(result);
    }

    return res.status(200).json(result);
  } catch (error: any) {
    console.error('Verified Mandi handler error:', error.message);
    return res.status(200).json({
      success: false,
      errorCode: 'UPSTREAM_UNAVAILABLE',
      error: 'Market data is currently unavailable'
    });
  }
}
