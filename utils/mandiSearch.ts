import Fuse from 'fuse.js';

// Dictionary mapping local vernacular terms and transliterations to official Agmarknet listing names
export const COMMODITY_SYNONYMS: Record<string, string> = {
  'adike': 'Arecanut',
  'ಅಡಿಕೆ': 'Arecanut',
  'adaka': 'Arecanut',
  'betelnut': 'Arecanut',
  'supari': 'Arecanut',
  'bette': 'Arecanut',
  'rashi': 'Arecanut',
  'chali': 'Arecanut',
  'hulsu': 'Paddy',
  'bhatta': 'Paddy',
  'ಭತ್ತ': 'Paddy',
  'paddy': 'Paddy',
  'rice': 'Paddy',
  'kabbina': 'Sugarcane',
  'ಕಬ್ಬು': 'Sugarcane',
  'kabbu': 'Sugarcane',
  'sugarcane': 'Sugarcane',
  'tengina kai': 'Coconut',
  'ತೆಂಗಿನಕಾಯಿ': 'Coconut',
  'tengu': 'Coconut',
  'coconut': 'Coconut',
  'menasinakai': 'Chilli',
  'ಮೆಣಸಿನಕಾಯಿ': 'Chilli',
  'chilli': 'Chilli',
  'chilli red': 'Chilli',
  'menasu': 'Black Pepper',
  'ಕಾಳುಮೆಣಸು': 'Black Pepper',
  'pepper': 'Black Pepper',
  'elakki': 'Cardamom',
  'ಏಲಕ್ಕಿ': 'Cardamom',
  'cardamom': 'Cardamom',
  'shunti': 'Ginger',
  'ಶುಂಠಿ': 'Ginger',
  'ginger': 'Ginger',
  'hatti': 'Cotton',
  'ಹತ್ತಿ': 'Cotton',
  'cotton': 'Cotton',
  'jola': 'Jowar',
  'ಜೋಳ': 'Jowar',
  'mekkejola': 'Maize',
  'ಮೆಕ್ಕೆಜೋಳ': 'Maize',
  'maize': 'Maize',
  'corn': 'Maize',
  'eerulli': 'Onion',
  'ಈರುಳ್ಳಿ': 'Onion',
  'onion': 'Onion',
  'tomato': 'Tomato',
  'ಟೊಮೆಟೊ': 'Tomato'
};

export interface MandiItem {
  commodity: string;
  market?: string;
  mandi?: string;
  district: string;
  state?: string;
  minPrice: number;
  maxPrice: number;
  modalPrice: number;
  price?: string;
  unit?: string;
  arrivalDate?: string;
  lastUpdated?: string;
  trend?: string;
}

export const normalizeCommodityQuery = (query: string): string => {
  if (!query) return '';
  const cleanQuery = query.toLowerCase().trim();
  return COMMODITY_SYNONYMS[cleanQuery] || cleanQuery;
};

export const searchMandiRates = (query: string, rawMandiData: MandiItem[]): MandiItem[] => {
  if (!query.trim()) return rawMandiData;

  const cleanQuery = query.toLowerCase().trim();
  const normalizedQuery = COMMODITY_SYNONYMS[cleanQuery] || cleanQuery;

  const fuseOptions = {
    keys: [
      { name: 'commodity', weight: 0.5 },
      { name: 'market', weight: 0.25 },
      { name: 'mandi', weight: 0.25 },
      { name: 'district', weight: 0.2 }
    ],
    threshold: 0.35, // Allows slight typos (e.g., "ArekNut" -> "Arecanut")
    ignoreLocation: true
  };

  const fuse = new Fuse(rawMandiData, fuseOptions);
  const results = fuse.search(normalizedQuery);

  return results.map(result => result.item);
};

export default searchMandiRates;
