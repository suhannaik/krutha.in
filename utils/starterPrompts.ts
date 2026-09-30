import { FarmerProfile } from '../types';

const KAN_DISTRICTS: Record<string, string> = {
  'shivamogga': 'ಶಿವಮೊಗ್ಗ',
  'shimoga': 'ಶಿವಮೊಗ್ಗ',
  'chikkamagaluru': 'ಚಿಕ್ಕಮಗಳೂರು',
  'chikmagalur': 'ಚಿಕ್ಕಮಗಳೂರು',
  'uttara kannada': 'ಉತ್ತರ ಕನ್ನಡ',
  'dakshina kannada': 'ದಕ್ಷಿಣ ಕನ್ನಡ',
  'udupi': 'ಉಡುಪಿ',
  'hassan': 'ಹಾಸನ',
  'kodagu': 'ಕೊಡಗು',
  'coorg': 'ಕೊಡಗು',
  'davanagere': 'ದಾವಣಗೆರೆ',
  'chitradurga': 'ಚಿತ್ರದುರ್ಗ',
  'tumakuru': 'ತುಮಕೂರು',
  'tumkur': 'ತುಮಕೂರು',
  'dharwad': 'ಧಾರವಾಡ',
  'belagavi': 'ಬೆಳಗಾವಿ',
  'belgaum': 'ಬೆಳಗಾವಿ',
  'mysuru': 'ಮೈಸೂರು',
  'mysore': 'ಮೈಸೂರು',
  'mandya': 'ಮಂಡ್ಯ',
  'ballari': 'ಬಳ್ಳಾರಿ',
  'bellary': 'ಬಳ್ಳಾರಿ',
  'haveri': 'ಹಾವೇರಿ'
};

export function getRegionalStarterPrompts(profile: FarmerProfile, isKannada: boolean): string[] {
  // Use existing FarmProfile crop if provided (safely accessed via profile.crop or profile.preferredCrops)
  const crop = (((profile as any)?.crop || (profile.preferredCrops && profile.preferredCrops.length > 0 ? profile.preferredCrops[0] : '')) as string).trim();
  const rawDistrict = (profile.district || profile.location || '').trim();
  const district = isKannada ? ((rawDistrict && KAN_DISTRICTS[rawDistrict.toLowerCase()]) || rawDistrict) : rawDistrict;
  const lowerCrop = crop.toLowerCase();

  // If farmer has specified Arecanut
  if (lowerCrop.includes('arecanut') || lowerCrop.includes('adike') || lowerCrop.includes('ಅಡಿಕೆ')) {
    return isKannada ? [
      district ? `${district} ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಇಂದಿನ ಅಡಿಕೆ (ರಾಶಿ/ಬೆಟ್ಟೆ) ಎಪಿಎಂಸಿ ದರ ಎಷ್ಟು?` : "ಶಿವಮೊಗ್ಗ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಇಂದಿನ ಅಡಿಕೆ (ರಾಶಿ/ಬೆಟ್ಟೆ) ಎಪಿಎಂಸಿ ದರ ಎಷ್ಟು?",
      "ಮಳೆಗಾಲಕ್ಕೆ ಮುನ್ನ ಅಡಿಕೆ ತೋಟದಲ್ಲಿ ಕೊಳೆ ರೋಗ / ಮಹಾಳಿ ನಿಯಂತ್ರಣ ಹೇಗೆ?",
      "ಅಡಿಕೆ ಮರಗಳಿಗೆ ಸಾವಯವ ಗೊಬ್ಬರ ಮತ್ತು ಪೋಷಕಾಂಶ ನಿರ್ವಹಣೆ ಹೇಗೆ?",
      "ಅಡಿಕೆ ತೋಟದಲ್ಲಿ ಕಾಳುಮೆಣಸು ಮಿಶ್ರಬೆಳೆ ನಿರ್ವಹಣಾ ವಿಧಾನವೇನು?"
    ] : [
      district ? `Today's APMC Mandi price for Arecanut in ${district}?` : "Today's APMC Mandi price for Arecanut in Shivamogga?",
      "How to prevent Kole Roga (fruit rot) in Arecanut before monsoon?",
      "Recommended organic compost and nutrient schedule for Arecanut?",
      "Best practices for intercropping Black Pepper in Arecanut?"
    ];
  }

  // If farmer has specified Coffee
  if (lowerCrop.includes('coffee') || lowerCrop.includes('ಕಾಫಿ')) {
    return isKannada ? [
      district ? `${district} ಭಾಗದಲ್ಲಿ ಅರೇಬಿಕಾ ಮತ್ತು ರೋಬಸ್ಟಾ ಕಾಫಿಯ ಇಂದಿನ ಮಾರುಕಟ್ಟೆ ದರ ಎಷ್ಟು?` : "ಅರೇಬಿಕಾ ಮತ್ತು ರೋಬಸ್ಟಾ ಕಾಫಿಯ ಪ್ರಸ್ತುತ ಮಾರುಕಟ್ಟೆ ದರ ಎಷ್ಟು?",
      "ಕಾಫಿ ತೋಟದಲ್ಲಿ ನೆರಳು ಮರಗಳ ಸಮತೋಲನ ನಿರ್ವಹಣೆ ಹೇಗೆ?",
      "ಕಾಫಿ ಕಾಯಿಕೊರಕ (Berry Borer) ಕೀಟ ಹಾನಿ ತಡೆಗಟ್ಟುವುದು ಹೇಗೆ?",
      "ಕಾಫಿ ಕೊಯ್ಲಿನ ನಂತರ ಹಣ್ಣು ಒಣಗಿಸುವ ಮತ್ತು ಶೇಖರಣಾ ಮುನ್ನೆಚ್ಚರಿಕೆಗಳೇನು?"
    ] : [
      district ? `Today's market rates for Arabica and Robusta Coffee in ${district}?` : "Current market rates for Arabica and Robusta Coffee?",
      "Effective shade tree management in Coffee plantation?",
      "How to monitor and control Coffee Berry Borer?",
      "Post-harvest drying and parchment moisture precautions?"
    ];
  }

  // If farmer has specified Black Pepper
  if (lowerCrop.includes('pepper') || lowerCrop.includes('ಮೆಣಸು')) {
    return isKannada ? [
      district ? `${district} ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಇಂದಿನ ಕಾಳುಮೆಣಸು ದರ ಎಷ್ಟು?` : "ಇಂದಿನ ಎಪಿಎಂಸಿ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಕಾಳುಮೆಣಸು ದರ ಎಷ್ಟು?",
      "ಕಾಳುಮೆಣಸು ಬೆಳೆಯಲ್ಲಿ ದ್ರುತ ಸೊರಗು (Quick Wilt) ರೋಗ ತಡೆಗಟ್ಟುವುದು ಹೇಗೆ?",
      "ಕಾಳುಮೆಣಸು ಬಳ್ಳಿ ಹಬ್ಬಿಸುವಿಕೆ ಮತ್ತು ಆಧಾರ ಮರಗಳ ನಿರ್ವಹಣೆ ಹೇಗೆ?",
      "ಕಾಳುಮೆಣಸು ಬೇರುಗಳಿಗೆ ಜೈವಿಕ ಶಿಲೀಂಧ್ರನಾಶಕ (ಟ್ರೈಕೋಡರ್ಮಾ) ಬಳಕೆ ಹೇಗೆ?"
    ] : [
      district ? `Current APMC Mandi rate for Black Pepper in ${district}?` : "Current APMC Mandi rate for Black Pepper in Karnataka?",
      "Symptoms and prevention of Quick Wilt in Black Pepper?",
      "Vessel support and vine pruning tips for Black Pepper?",
      "Organic bio-fungicide (Trichoderma) application for Pepper roots?"
    ];
  }

  // If farmer has specified Coconut
  if (lowerCrop.includes('coconut') || lowerCrop.includes('ತೆಂಗು')) {
    return isKannada ? [
      district ? `${district} ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಇಂದಿನ ತೆಂಗಿನಕಾಯಿ ಮತ್ತು ಕೊಬ್ಬರಿ ದರ ಎಷ್ಟು?` : "ಕರ್ನಾಟಕದ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಇಂದಿನ ತೆಂಗಿನಕಾಯಿ ಮತ್ತು ಕೊಬ್ಬರಿ ದರ ಎಷ್ಟು?",
      "ತೆಂಗಿನಲ್ಲಿ ಕಪ್ಪು ತಲೆ ಹುಳು ಮತ್ತು ನುಸಿ ಪೀಡೆ ನಿಯಂತ್ರಣ ಹೇಗೆ?",
      "ತೆಂಗಿನ ಮರಗಳಿಗೆ ಬೇಸಿಗೆಯಲ್ಲಿ ಹನಿ ನೀರಾವರಿ ಮತ್ತು ಮಣ್ಣಿನ ತೇವಾಂಶ ರಕ್ಷಣೆ?",
      "ತೆಂಗಿಗೆ ಸಾವಯವ ಗೊಬ್ಬರ ಮತ್ತು ಪೊಟ್ಯಾಷ್ ಪೋಷಕಾಂಶ ನಿರ್ವಹಣೆ ಹೇಗೆ?"
    ] : [
      district ? `Current Copra and Coconut Mandi rates in ${district}?` : "Current Copra and Coconut Mandi rates in Karnataka?",
      "Integrated pest management for Rhinoceros beetle and mites in Coconut?",
      "Summer irrigation and basin mulching for Coconut palms?",
      "Organic compost and balanced potash schedule for Coconut?"
    ];
  }

  // If farmer has specified Paddy / Rice
  if (lowerCrop.includes('paddy') || lowerCrop.includes('rice') || lowerCrop.includes('ಭತ್ತ')) {
    return isKannada ? [
      district ? `${district} ಎಪಿಎಂಸಿ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಭತ್ತದ ಇಂದಿನ ದರ ಎಷ್ಟು?` : "ಕರ್ನಾಟಕದ ಎಪಿಎಂಸಿ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಭತ್ತದ ಇಂದಿನ ದರ ಎಷ್ಟು?",
      "ಭತ್ತದ ತೆನೆ ಬರುವ ಹಂತದಲ್ಲಿ ನೀರು ಮತ್ತು ತೇವಾಂಶ ನಿರ್ವಹಣೆ ಹೇಗೆ?",
      "ಭತ್ತದಲ್ಲಿ ಬೆಂಕಿ ರೋಗ (Blast) ಲಕ್ಷಣಗಳು ಮತ್ತು ತಡೆಗಟ್ಟುವಿಕೆ ಹೇಗೆ?",
      "ಭತ್ತದ ಬೆಳೆಗೆ ಸಮತೋಲಿತ ಪೋಷಕಾಂಶಗಳ ನಿರ್ವಹಣೆ ಹೇಗೆ?"
    ] : [
      district ? `Today's APMC Mandi price for Paddy in ${district}?` : "Today's APMC Mandi price for Paddy in Karnataka?",
      "Water management tips during Paddy tillering stage?",
      "Prevention and early symptoms of Blast disease in Paddy?",
      "Balanced nutrient and organic matter application for Paddy?"
    ];
  }

  // If farmer has another specified crop from Farm Profile
  if (crop) {
    return isKannada ? [
      district ? `${district} ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಇಂದಿನ ${crop} ಎಪಿಎಂಸಿ ದರ ಎಷ್ಟು?` : `ಇಂದಿನ ಎಪಿಎಂಸಿ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ${crop} ದರ ಎಷ್ಟು?`,
      `${crop} ಬೆಳೆಗೆ ಸರಿಯಾದ ಪೋಷಕಾಂಶ ಮತ್ತು ನೀರಾವರಿ ನಿರ್ವಹಣೆ ಹೇಗೆ?`,
      `${crop} ಬೆಳೆಯಲ್ಲಿ ಕೀಟ ಹಾಗೂ ರೋಗ ಬಾಧೆ ತಡೆಗಟ್ಟುವ ಕ್ರಮಗಳೇನು?`,
      `${crop} ಬೆಳೆಯ ಕೊಯ್ಲು ಮತ್ತು ಶೇಖರಣಾ ಮುನ್ನೆಚ್ಚರಿಕೆಗಳೇನು?`
    ] : [
      district ? `Today's APMC Mandi rate for ${crop} in ${district}?` : `Today's APMC Mandi rate for ${crop}?`,
      `Best nutrient and irrigation practices for ${crop}?`,
      `Pest and disease prevention tips for ${crop}?`,
      `Recommended harvest and post-harvest care for ${crop}?`
    ];
  }

  // DEFAULT (when NO crop is available): authentic Karnataka/Malnad staples combinations
  return isKannada ? [
    district ? `${district} ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಇಂದಿನ ಅಡಿಕೆ (ರಾಶಿ/ಬೆಟ್ಟೆ) ಎಪಿಎಂಸಿ ದರ ಎಷ್ಟು?` : "ಶಿವಮೊಗ್ಗ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಇಂದಿನ ಅಡಿಕೆ (ರಾಶಿ/ಬೆಟ್ಟೆ) ಎಪಿಎಂಸಿ ದರ ಎಷ್ಟು?",
    "ಮಳೆಗಾಲಕ್ಕೆ ಮುನ್ನ ಅಡಿಕೆ ತೋಟದಲ್ಲಿ ಕೊಳೆ ರೋಗ / ಮಹಾಳಿ ನಿಯಂತ್ರಣ ಹೇಗೆ?",
    "ಕಾಫಿ ತೋಟದಲ್ಲಿ ನೆರಳು ನಿರ್ವಹಣೆ ಮತ್ತು ಕಾಯಿಕೊರಕ ಮುನ್ನೆಚ್ಚರಿಕೆ ಕ್ರಮಗಳೇನು?",
    "ಅಡಿಕೆ ತೋಟದಲ್ಲಿ ಕಾಳುಮೆಣಸು ಮಿಶ್ರಬೆಳೆ ನಿರ್ವಹಣೆ ಹೇಗೆ?"
  ] : [
    district ? `Today's APMC Mandi rate for Arecanut in ${district}?` : "Today's APMC Mandi rate for Arecanut in Shivamogga?",
    "How to manage Kole Roga (fruit rot) in Arecanut before monsoon?",
    "Shade management and berry borer precautions for Coffee?",
    "Best intercropping practices for Black Pepper in Arecanut plantation?"
  ];
}
