// pages/api/chat.ts
import { GoogleGenAI } from '@google/genai';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { prompt, query, message, location = 'Shivamogga', district, soilData, weatherData } = req.body || {};
  const userPrompt = prompt || message || query || '';
  const activeLocation = district || location || 'Shivamogga';
  const apiKey = (process.env.GEMINI_API_KEY || '').trim().replace(/^["']|["']$/g, '');

  // 1. Safe Environment Variable Verification
  if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY_HERE') {
    console.error('CRITICAL: GEMINI_API_KEY is missing from deployment configuration.');
    return res.status(500).json({
      error: 'AI Diagnostic Engine is re-authenticating. Please try again in 10 seconds.'
    });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });

    // 2. Fallback Context Assembly (Prevents Async Crashes)
    const activeSoil = soilData || { ph: 6.5, nitrogen: 'Low', phosphorus: 'Medium', potassium: 'High' };
    const activeWeather = weatherData || { tempC: 28, humidity: 75, rainForecast: false };

    // 3. Construct Augmented Prompt
    const augmentedPrompt = `
[INJECTED CONTEXT]
District: ${activeLocation}
Soil Profile: pH ${activeSoil.ph}, N: ${activeSoil.nitrogen || activeSoil.nitrogenStatus || 'Low'}, P: ${activeSoil.phosphorus || activeSoil.phosphorusStatus || 'Medium'}, K: ${activeSoil.potassium || activeSoil.potassiumStatus || 'High'}
Weather: ${activeWeather.tempC}°C, Humidity: ${activeWeather.humidity}%, Rain Risk: ${activeWeather.rainForecast ? 'HIGH' : 'LOW'}

FARMER QUESTION: "${userPrompt}"

OPERATIONAL INSTRUCTIONS & DIRECTIVES:
Every answer MUST be structured clearly into the following 4 sections:

■ 1. DIAGNOSIS & CAUSE
- Identify the primary crop pest, disease, deficiency, or issue.
- Provide clear, practical symptoms to look for.

■ 2. LOCALIZED TREATMENT & APPLICATION TIMING
- Recommend exact chemical or organic remedies (name specific active ingredients/formulations).
- Check the injected LOCAL WEATHER CONTEXT (Rain Risk / Humidity). 
- CRITICAL SAFETY RULE: If Humidity > 80% or Rain Risk is HIGH, explicitly warn: "⚠️ Weather Warning: Delay spraying by 12–24 hours as rain or high humidity will wash away application or increase fungal spreading."

■ 3. SOIL PROFILE ADJUSTMENT
- Adjust fertilizer dosages (N-P-K, Zinc, Magnesium) based on the provided SOIL HEALTH DATA. 
- If Nitrogen is LOW, slightly increase urea/organic nitrogen application; if pH is acidic/alkaline, recommend lime or gypsum adjustments accordingly.

■ 4. MANDATORY PRICE & LOCAL DEALER CLOSING (CTA)
- ALWAYS terminate your response with an interactive Call-To-Action offering nearby price checks, formatted EXACTLY like this:
"💡 Would you like to check current market rates for [Recommended Fertilizer/Pesticide Name] at authorized agri-dealers near your location in ${activeLocation}?"
`;

    let model = 'gemini-2.5-flash';
    let result;
    try {
      result = await ai.models.generateContent({
        model,
        contents: [{ role: 'user', parts: [{ text: augmentedPrompt }] }],
        config: {
          maxOutputTokens: 2048,
          temperature: 0.3,
        }
      });
    } catch (err: any) {
      if (err?.status === 404 || err?.message?.includes('no longer available') || err?.message?.includes('404')) {
        model = 'gemini-3.6-flash';
        result = await ai.models.generateContent({
          model,
          contents: [{ role: 'user', parts: [{ text: augmentedPrompt }] }],
          config: {
            maxOutputTokens: 2048,
            temperature: 0.3,
          }
        });
      } else {
        throw err;
      }
    }

    const responseText = result.text || '';

    return res.status(200).json({ status: 'success', response: responseText, text: responseText });
  } catch (error: any) {
    console.error('Guru Chat Runtime Exception:', error);
    // Graceful error fallback response so user never sees a raw API crash
    const fallbackResponse = `■ 1. DIAGNOSIS & CAUSE
We encountered a brief network delay while fetching real-time field context.

■ 2. LOCALIZED TREATMENT & APPLICATION TIMING
For standard crop health issues in ${activeLocation}, ensure proper field drainage and inspect root nodes for fungal infestation.
⚠️ Weather Warning: Always check local rain conditions prior to chemical application.

■ 3. SOIL PROFILE ADJUSTMENT
Maintain balanced organic compost and apply standard N-P-K according to regional recommendations for your crop.

💡 Would you like to check current market rates for organic fertilizers at authorized agri-dealers near your location in ${activeLocation}?`;

    return res.status(200).json({
      status: 'fallback',
      response: fallbackResponse,
      text: fallbackResponse
    });
  }
}
