// prompts/guruPrompt.ts

export const buildContextualPrompt = (userPrompt: string, context: any = {}) => {
  const district = context.district || "Shivamogga";
  const soilContextStr = context.soilProfile
    ? `SOIL HEALTH DATA: pH: ${context.soilProfile.ph || '6.5'}, Nitrogen: ${context.soilProfile.nitrogenStatus || context.soilProfile.nitrogen || 'Low'}, Phosphorus: ${context.soilProfile.phosphorusStatus || context.soilProfile.phosphorus || 'Medium'}, Potassium: ${context.soilProfile.potassiumStatus || context.soilProfile.potassium || 'High'}`
    : `SOIL HEALTH DATA: Standard regional soil profile for ${district}.`;

  const weatherContextStr = context.weather
    ? `CURRENT LOCAL WEATHER (${district}): ${context.weather.tempC}°C, Humidity: ${context.weather.humidity}%, Condition: ${context.weather.condition}, Rain Risk Next 6 hrs: ${context.weather.rainForecast ? 'HIGH' : 'LOW'}`
    : `CURRENT LOCAL WEATHER: Normal seasonal climate for ${district}.`;

  return `
[SYSTEM CONTEXT INJECTION]
FARMER LOCATION: ${district}
${soilContextStr}
${weatherContextStr}

STRICT OPERATIONAL DIRECTIVES:
1. DIAGNOSIS: Analyze the farmer's problem. If weather condition shows high rain risk or high humidity, include an explicit application timing warning (e.g., "Do not spray pesticides within 4 hours if rain is expected").
2. SOIL ADJUSTMENT: Adjust fertilizer dosage recommendations based explicitly on the Soil Health Data provided above.
3. CLEAR RECOMMENDED FERTILIZER / INPUT: Name the exact chemical/organic fertilizer required per acre or per liter.
4. MANDATORY PRICE CTA CLOSING: You MUST end your response with a clear closing sentence asking if they want to check local market rates for the recommended input, formatted like:
"💡 Would you like to check current market rates for [Recommended Fertilizer Name] at authorized agri-dealers near ${district}?"

FARMER QUESTION: "${userPrompt}"
`;
};

export default buildContextualPrompt;
