/**
 * Error Sanitization Utility for Krutha AI
 * Farmer-facing errors must be understandable, actionable, concise, localized,
 * and completely free of technical stack traces, raw URLs, and internal implementation details.
 */

export function sanitizeFarmerErrorMessage(
  rawError: any, 
  isKannada: boolean, 
  action: 'save' | 'delete' | 'fetch' | 'update' = 'save'
): string {
  const text = typeof rawError === 'string' ? rawError : rawError?.message || '';

  const isTechnical = 
    !text ||
    /FirebaseError|PERMISSION_DENIED|INTERNAL|500|404|403|fetch|NetworkError|TypeError|SyntaxError|at (?:server|node|dist|src)\b|http:\/\/|https:\/\/|apiKey|process\.env/i.test(text);

  if (isTechnical) {
    if (action === 'delete') {
      return isKannada 
        ? 'ನೆನಪನ್ನು ಅಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' 
        : 'Unable to delete farm memory. Please try again.';
    }
    if (action === 'fetch') {
      return isKannada 
        ? 'ನೆನಪುಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಇಂಟರ್ನೆಟ್ ಪರಿಶೀಲಿಸಿ.' 
        : 'Unable to load farm memories. Please check your connection.';
    }
    return isKannada 
      ? 'ಈ ಮಾಹಿತಿಯನ್ನು ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' 
      : 'Unable to save this information. Please try again.';
  }

  return text;
}

export function sanitizeChatErrorMessage(rawError: any, isKannada: boolean): string {
  const text = typeof rawError === 'string' ? rawError : rawError?.message || '';

  const isTechnical =
    !text ||
    /FirebaseError|PERMISSION_DENIED|INTERNAL|500|404|403|fetch|NetworkError|TypeError|SyntaxError|at (?:server|node|dist|src)\b|http:\/\/|https:\/\/|apiKey|process\.env/i.test(text);

  if (isTechnical) {
    return isKannada
      ? 'ಕೃಷಿ ಗುರು ಸೇವೆ ಪ್ರಸ್ತುತ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕವನ್ನು ಪರೀಕ್ಷಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
      : 'Guru AI service is temporarily unavailable. Please check your connection and try again.';
  }

  return text;
}
