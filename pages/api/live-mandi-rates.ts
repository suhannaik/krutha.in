// pages/api/live-mandi-rates.ts
import { GoogleGenAI } from '@google/genai';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { commodity = 'Arecanut', district = 'Shivamogga', state = 'Karnataka' } = req.body || req.query || {};
  const apiKey = (process.env.GEMINI_API_KEY || '').trim().replace(/^["']|["']$/g, '');

  if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY_HERE') {
    return res.status(500).json({ error: 'GEMINI_API_KEY is not configured on Cloud Run.' });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });

    const prompt = `
Search for the latest real-time daily mandi rates and APMC market prices for the following crop:
- Commodity: ${commodity}
- District/Market: ${district}
- State: ${state}

Find verified market rates reported today or within the last 24 hours. Extract the minimum price, maximum price, modal price (per quintal or specified unit), and the specific market/APMC location.

IMPORTANT: Respond ONLY with a valid JSON object matching this structure:
{
  "commodity": "${commodity}",
  "district": "${district}",
  "marketName": "Name of APMC market",
  "minPrice": number,
  "maxPrice": number,
  "modalPrice": number,
  "unit": "₹/Quintal",
  "lastUpdated": "Date string",
  "sourceUrl": "URL or citation string"
}
Do not include markdown formatting or extra text outside the JSON object.
`;

    let model = 'gemini-3.6-flash';
    let result;
    try {
      result = await ai.models.generateContent({
        model,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          temperature: 0.1,
          tools: [{ googleSearch: {} }]
        }
      });
    } catch (err: any) {
      if (err?.status === 404 || err?.message?.includes('no longer available') || err?.message?.includes('404')) {
        model = 'gemini-flash-latest';
        result = await ai.models.generateContent({
          model,
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          config: {
            temperature: 0.1,
            tools: [{ googleSearch: {} }]
          }
        });
      } else {
        throw err;
      }
    }

    const rawText = result.text || '{}';
    const cleanJsonString = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
    
    let mandiData: any = {};
    try {
      mandiData = JSON.parse(cleanJsonString);
    } catch {
      const match = cleanJsonString.match(/\{[\s\S]*\}/);
      if (match) {
        mandiData = JSON.parse(match[0]);
      } else {
        throw new Error('Failed to parse structured JSON from Grounding Engine');
      }
    }

    if (!mandiData.sourceUrl) {
      const searchChunks = (result as any)?.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (Array.isArray(searchChunks) && searchChunks.length > 0 && searchChunks[0].web?.uri) {
        mandiData.sourceUrl = searchChunks[0].web.uri;
      }
    }

    return res.status(200).json({ status: 'success', data: mandiData });
  } catch (error: any) {
    console.error('Gemini Mandi Search Error:', error);
    return res.status(500).json({ 
      error: 'Unable to retrieve live market rates at this moment.',
      details: error.message 
    });
  }
}
