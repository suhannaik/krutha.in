import React, { useState } from 'react';
import { motion } from 'motion/react';
import { User } from '../types';
import { auth, googleProvider } from '../src/firebase';
import { signInWithPopup } from 'firebase/auth';

interface LoginProps {
  onLogin: (user: User) => void;
  isKannada?: boolean;
}

interface FarmerAuthError {
  kannada: string;
  english: string;
}

export const Login: React.FC<LoginProps> = ({ onLogin, isKannada }) => {
  const [authError, setAuthError] = useState<FarmerAuthError | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleGoogleLogin = () => {
    setAuthError(null);
    setIsLoading(true);
    
    console.log('[AUTH] Starting Google Login Popup...');
    signInWithPopup(auth, googleProvider)
      .then(async (result) => {
        const fbUser = result.user;
        console.log('[AUTH] Google Sign-In Success:', fbUser.email);
        
        const idToken = await fbUser.getIdToken();
        
        // Sync with our backend to create session/profile with verified token
        console.log('[AUTH] Syncing with backend...');
        const syncRes = await fetch('/api/auth/firebase-sync', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${idToken}`
          },
          body: JSON.stringify({
            idToken,
            uid: fbUser.uid,
            email: fbUser.email,
            displayName: fbUser.displayName,
            photoURL: fbUser.photoURL
          })
        });

        if (syncRes.ok) {
          console.log('[AUTH] Backend sync successful');
          const text = await syncRes.text();
          try {
            const user = JSON.parse(text);
            onLogin(user);
          } catch (parseErr) {
            console.error('[AUTH] Failed to parse sync response:', parseErr);
            setAuthError({
              kannada: 'ಸರ್ವರ್‌ನಿಂದ ಅಮಾನ್ಯ ಪ್ರತಿಕ್ರಿಯೆ ಬಂದಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ.',
              english: 'Server returned an invalid response during sign-in. Please try again.'
            });
            setIsLoading(false);
          }
        } else {
          console.error('[AUTH] Sync failed with status:', syncRes.status);
          setAuthError({
            kannada: 'ಸರ್ವರ್ ಸಂಪರ್ಕದಲ್ಲಿ ತಾತ್ಕಾಲಿಕ ಅಡಚಣೆಯಾಗಿದೆ. ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಪ್ರಯತ್ನಿಸಿ.',
            english: 'Unable to complete sign-in at this moment. Please try again in a few moments.'
          });
          setIsLoading(false);
        }
      })
      .catch((err: any) => {
        // Technical error logged to browser console for telemetry/debugging
        console.error('[AUTH] Firebase Auth Error:', err);
        setIsLoading(false);
        
        const errorCode = err?.code || '';
        const msg = (err?.message || '').toLowerCase();
        
        if (errorCode === 'auth/popup-blocked' || msg.includes('popup-blocked') || msg.includes('popup_blocked')) {
          setAuthError({
            kannada: 'ನಿಮ್ಮ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಲಾಗಿನ್ ವಿಂಡೋ ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಪಾಪ್-ಅಪ್ ಅನುಮತಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
            english: 'Login popup was blocked by your browser. Please allow popups for this site and try again.'
          });
        } else if (errorCode === 'auth/popup-closed-by-user' || msg.includes('popup_closed_by_user') || msg.includes('popup-closed-by-user')) {
          setAuthError({
            kannada: 'ಲಾಗಿನ್ ಪ್ರಕ್ರಿಯೆ ಪೂರ್ಣಗೊಳ್ಳುವ ಮುನ್ನ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ.',
            english: 'Sign-in window was closed before completion. Please try again.'
          });
        } else if (errorCode === 'auth/network-request-failed' || msg.includes('network') || msg.includes('failed to fetch')) {
          setAuthError({
            kannada: 'ಇಂಟರ್ನೆಟ್ ಅಥವಾ ನೆಟ್‌ವರ್ಕ್ ಸಂಪರ್ಕದಲ್ಲಿ ತೊಂದರೆಯಾಗಿದೆ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಸಂಪರ್ಕ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
            english: 'Network connection issue. Please check your internet connection and try again.'
          });
        } else {
          // Farmer-safe generic failure: hides all GCP/Firebase URLs, API keys, and stack traces
          setAuthError({
            kannada: 'ದೃಢೀಕರಣ ಸೇವೆ ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
            english: 'Authentication service is temporarily unavailable. Please try again in a few moments.'
          });
        }
      });
  };

  return (
    <div className="max-w-md mx-auto overflow-hidden bg-white rounded-[40px] shadow-2xl border border-stone-100 relative">
      {/* Decorative Background Elements */}
      <div className="absolute top-0 left-0 w-full h-32 bg-linear-to-b from-green-50 to-transparent opacity-60" />
      
      <div className="p-8 relative z-10">
        <div className="text-center mb-10">
          <div className="w-20 h-20 bg-white rounded-3xl flex items-center justify-center shadow-lg mx-auto mb-6 border border-stone-100 overflow-hidden">
            <img 
              src="/logo.png" 
              className="w-full h-full object-contain p-2" 
              alt="Krutha Logo" 
            />
          </div>
          <h2 className="text-4xl font-serif font-bold text-stone-900 tracking-tight">Krutha</h2>
          <p className="text-stone-500 font-medium mt-1 italic">"Empowering Bharat's Soil"</p>
          
          <div className="mt-6 flex justify-center gap-2">
            <div className="px-3 py-1 bg-green-50 text-green-700 text-[10px] font-bold uppercase tracking-wider rounded-full border border-green-100">
              Farmer First
            </div>
            <div className="px-3 py-1 bg-stone-50 text-stone-600 text-[10px] font-bold uppercase tracking-wider rounded-full border border-stone-100">
              AI Powered
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <button 
            id="btn-google-login"
            onClick={handleGoogleLogin}
            disabled={isLoading}
            className="w-full p-4 bg-white border-2 border-stone-200 hover:border-green-600 rounded-2xl flex items-center justify-center gap-3 hover:bg-green-50/50 transition-all shadow-sm active:scale-[0.98] disabled:opacity-50 cursor-pointer font-bold text-stone-800 text-sm"
          >
            <img src="https://www.google.com/favicon.ico" className="w-5 h-5" alt="Google" />
            <span>
              {isLoading ? 'Connecting to Google...' : 'Continue with Google'}
            </span>
          </button>

          <p className="text-center text-[11px] text-stone-400 mt-6 leading-relaxed">
            By continuing, you agree to Krutha's <br/>
            <span className="underline cursor-pointer text-stone-500 hover:text-stone-700">Terms of Service</span> and <span className="underline cursor-pointer text-stone-500 hover:text-stone-700">Privacy Policy</span>
          </p>
        </div>

        {authError && (
          <div className="mt-4 p-4 bg-amber-50 dark:bg-amber-950/40 rounded-2xl border border-amber-200 dark:border-amber-800 text-left space-y-2 shadow-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-bold text-xs">
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                <span>{authError.kannada}</span>
              </div>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="text-amber-700 hover:text-amber-900 dark:text-amber-400 dark:hover:text-amber-200 text-xs font-bold px-1.5 py-0.5 rounded cursor-pointer shrink-0"
                title="Dismiss"
              >
                ✕
              </button>
            </div>
            <p className="text-[11px] text-stone-600 dark:text-stone-400 pl-4 leading-relaxed font-medium">
              {authError.english}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Login;
