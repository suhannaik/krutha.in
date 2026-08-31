// prompts/guruPrompt.ts

export const buildContextualPrompt = (userPrompt: string, context: any = {}) => {
  const district = context.district || context.location || "Shivamogga";
  const soilContextStr = context.soilProfile || context.soilData
    ? `SOIL HEALTH DATA: pH: ${(context.soilProfile || context.soilData).ph || '6.5'}, Nitrogen: ${(context.soilProfile || context.soilData).nitrogenStatus || (context.soilProfile || context.soilData).nitrogen || 'Low'}, Phosphorus: ${(context.soilProfile || context.soilData).phosphorusStatus || (context.soilProfile || context.soilData).phosphorus || 'Medium'}, Potassium: ${(context.soilProfile || context.soilData).potassiumStatus || (context.soilProfile || context.soilData).potassium || 'High'}`
    : `SOIL HEALTH DATA: pH: 6.5, Nitrogen: Low, Phosphorus: Medium, Potassium: High (Standard regional soil profile for ${district})`;

  const weatherContextStr = context.weather || context.weatherData
    ? `CURRENT LOCAL WEATHER (${district}): ${(context.weather || context.weatherData).tempC || 28}°C, Humidity: ${(context.weather || context.weatherData).humidity || 75}%, Condition: ${(context.weather || context.weatherData).condition || 'Clear/Partly Cloudy'}, Rain Risk Next 6-12 hrs: ${(context.weather || context.weatherData).rainForecast ? 'HIGH' : 'LOW'}`
    : `CURRENT LOCAL WEATHER (${district}): 28°C, Humidity: 75%, Rain Risk: LOW`;

  return `
[INJECTED CONTEXT]
District: ${district}
${soilContextStr}
${weatherContextStr}

FARMER QUESTION: "${userPrompt}"

OPERATIONAL DIRECTIVES:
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
"💡 Would you like to check current market rates for [Recommended Fertilizer/Pesticide Name] at authorized agri-dealers near your location in ${district}?"
`;
};

export default buildContextualPrompt;
