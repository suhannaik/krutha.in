import { auth } from '../src/firebase';

/**
 * Robust Network Interceptor with Session Auto-Recovery
 * Prevents zombie 401 Unauthorized states during spotty 2G/3G/4G network transitions.
 */
export const fetchWithAuth = async (url: string, options: RequestInit = {}): Promise<Response> => {
  let response = await fetch(url, options);

  // If session expired or network dropped authentication cookie/headers
  if (response.status === 401) {
    try {
      console.warn(`[NETWORK INTERCEPTOR] Received 401 for ${url}. Attempting background session recovery...`);
      
      const currentUser = auth.currentUser;
      let refreshSuccess = false;

      if (currentUser) {
        // Recover session using active Firebase Auth state with verified ID token
        const idToken = await currentUser.getIdToken();
        const syncRes = await fetch('/api/auth/firebase-sync', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${idToken}`
          },
          body: JSON.stringify({
            idToken,
            uid: currentUser.uid,
            email: currentUser.email,
            displayName: currentUser.displayName,
            photoURL: currentUser.photoURL
          })
        });

        if (syncRes.ok) {
          refreshSuccess = true;
          console.log('[NETWORK INTERCEPTOR] Session successfully recovered via Firebase Auth sync.');
        }
      } else {
        // Attempt anonymous or cookie-based session verification
        const refreshRes = await fetch('/api/auth/me');
        if (refreshRes.ok) {
          refreshSuccess = true;
          console.log('[NETWORK INTERCEPTOR] Session successfully recovered via active session token.');
        }
      }

      if (refreshSuccess) {
        // Retry the original request with renewed credentials
        response = await fetch(url, options);
      }
    } catch (err) {
      console.error('[NETWORK INTERCEPTOR] Session auto-recovery failed:', err);
    }
  }

  return response;
};

export default fetchWithAuth;
