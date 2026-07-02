
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User } from '../types';
import { PhoneIcon } from '@heroicons/react/24/outline';
import { auth, googleProvider } from '../src/firebase';
import { signInWithPopup, RecaptchaVerifier, signInWithPhoneNumber, ConfirmationResult } from 'firebase/auth';

interface LoginProps {
  onLogin: (user: User) => void;
}

const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const [mode, setMode] = useState<'selection' | 'phone'>('selection');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);

  React.useEffect(() => {
    // Check for existing session or handle initial state
    setIsLoading(false);
  }, []);

  const setupRecaptcha = () => {
    if ((window as any).recaptchaVerifier) return (window as any).recaptchaVerifier;
    
    const verifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
      'size': 'invisible',
      'callback': () => {
        console.log('Recaptcha verified');
      }
    });
    (window as any).recaptchaVerifier = verifier;
    return verifier;
  };

  const handleGoogleLogin = () => {
    setError('');
    setIsLoading(true);
    
    console.log('[AUTH] Starting Google Login Popup...');
    // Using signInWithPopup instead of signInWithRedirect for better compatibility in iframes
    signInWithPopup(auth, googleProvider)
      .then(async (result) => {
        const fbUser = result.user;
        console.log('[AUTH] Google Sign-In Success:', fbUser.email);
        
        // Sync with our backend to create session/profile
        console.log('[AUTH] Syncing with backend...');
        const syncRes = await fetch('/api/auth/firebase-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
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
            console.error('Failed to parse sync response:', text.substring(0, 100));
            setError('Server returned invalid data during sync. Please try again.');
            setIsLoading(false);
          }
        } else {
          const errorText = await syncRes.text();
          console.error('Sync failed with status:', syncRes.status, errorText);
          setError(`Backend Sync Failed (${syncRes.status}): ${errorText.substring(0, 50)}`);
          setIsLoading(false);
        }
      })
      .catch((err: any) => {
        console.error('Firebase Auth Error Detail:', err);
        setIsLoading(false);
        
        let msg = err.message || 'Failed to start Google login';
        const errorCode = err.code || '';
        
        // Detailed error analysis
        if (errorCode === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain') || msg.includes('unauthorized_client')) {
          msg = `Firebase Unauthorized Domain Error\n\n` +
                `This happens because your Firebase App has not registered this website's domain yet.\n\n` +
                `👉 TO SOLVE THIS IN 2 MINUTES:\n\n` +
                `Step 1: Go to your Firebase Console:\n` +
                `https://console.firebase.google.com/project/krutha-51338/authentication/providers\n\n` +
                `Step 2: Scroll to "Authorized domains" (or click the "Settings" tab at the top, then click "Authorized domains" on the sidebar).\n\n` +
                `Step 3: Click "Add domain" and add the following domains:\n` +
                `• krutha.in\n` +
                `• www.krutha.in\n` +
                `• ${window.location.hostname}\n\n` +
                `Step 4: Go to Google Cloud Console Credentials:\n` +
                `https://console.cloud.google.com/apis/credentials?project=krutha-51338\n\n` +
                `Step 5: Edit your "OAuth 2.0 Client ID" (usually named 'Web client') and add these same domains under "Authorized JavaScript origins":\n` +
                `• https://krutha.in\n` +
                `• https://www.krutha.in\n` +
                `• https://${window.location.hostname}`;
        } else if (errorCode === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed') || msg.includes('configuration-not-found') || msg.includes('provider-disabled')) {
          msg = `Firebase Google Sign-In Provider Disabled\n\n` +
                `This happens because Google Sign-In is not enabled as a Provider in your Firebase Authentication settings.\n\n` +
                `👉 TO SOLVE THIS IN 1 MINUTE:\n\n` +
                `Step 1: Go to your Firebase Console:\n` +
                `https://console.firebase.google.com/project/krutha-51338/authentication/providers\n\n` +
                `Step 2: Click the "Add new provider" button.\n\n` +
                `Step 3: Select "Google" from the list.\n\n` +
                `Step 4: Enable the switch (toggle "Enable"), select your "Project support email" from the dropdown, and click "Save".\n\n` +
                `Step 5: Refresh this page and try signing in again!`;
        } else if (errorCode === 'auth/popup-blocked' || msg.includes('popup-blocked') || msg.includes('popup_blocked')) {
          msg = `Browser Popup Blocked\n\n` +
                `Your browser has blocked the login popup window.\n\n` +
                `👉 TO SOLVE THIS:\n` +
                `Click the lock/settings icon in your browser address bar and enable "Popups and redirects" for this website, then try clicking the corporate login button again.`;
        } else if (msg.includes('popup_closed_by_user') || errorCode === 'auth/popup-closed-by-user') {
          msg = 'Login popup was closed before completion. Please try again and complete the login in the popup window.';
        } else if (errorCode?.includes('invalid-api-key') || msg.includes('invalid-api-key') || errorCode?.includes('internal-error') || msg.includes('internal-error') || msg.includes('API key')) {
          msg = `Google Cloud Billing Suspension Recovery Guide\n\n` +
                `This happens because Google Cloud has not refreshed your API Credentials yet after you cleared your unpaid bills.\n\n` +
                `👉 TO SOLVE THIS IN 2 MINUTES WITH NO DELAYS:\n\n` +
                `Step 1: Restart your API Key in GCP Panel:\n` +
                `• Go to your Google Cloud Console Credentials:\n` +
                `  https://console.cloud.google.com/apis/credentials?project=krutha-51338\n` +
                `• Click on your Web Key / Browser Key (auto-created by Firebase) under "API Keys".\n` +
                `• Simply scroll to the bottom of the key's settings page and click the "SAVE" button (or change any settings restriction briefly and save).\n` +
                `  *This forces Google's credentials engine to refresh your billing status immediately, bypassing the 24-hour automatic wait.* \n\n` +
                `Step 2: Restart the Identity Toolkit API:\n` +
                `• Open this page:\n` +
                `  https://console.cloud.google.com/apis/library/identitytoolkit.googleapis.com?project=krutha-51338\n` +
                `• If the API is disabled, click "Enable". If it is already enabled, click "Manage", then click "Disable API", wait 15 seconds, and click "Enable" back on to restart the authentication service.\n\n` +
                `Step 3: Force Link Your Firebase Billing Plan:\n` +
                `• Open your Firebase Console Overview:\n` +
                `  https://console.firebase.google.com/project/krutha-51338/overview\n` +
                `• At the bottom-left sidebar, make sure it shows "Blaze Plan (Pay as you go)". If it fell back to Spark, click on it to re-link to your active billing account.`;
        } else if (msg.includes('Unexpected token') || msg.includes('not valid JSON')) {
          msg = 'Server Configuration Error: The backend returned an HTML page instead of JSON. This usually happens during deployment updates. Please refresh the page and try again.';
        } else if (msg.includes('Failed to fetch') || msg.includes('network error')) {
          msg = `Network Error (Failed to fetch). This usually means the browser blocked the request or insertion of authentication cookies as this page is nested inside an iframe.`;
        }

        // Always append raw debugging info so they can see the exact error
        msg += `\n\n--- DEBUGGING DETAILS ---\n` +
               `• Error Code: ${errorCode || 'N/A'}\n` +
               `• Error Details: ${err.message || err.toString()}\n` +
               `• Current Hostname: ${window.location.hostname}`;

        setError(msg);
      });
  };

  const handleDemoLogin = async () => {
    setError('');
    setIsLoading(true);
    console.log('[AUTH] Syncing Demo User with database...');
    try {
      const syncRes = await fetch('/api/auth/firebase-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: 'demo_farmer_suhan',
          email: 'suhannaik521@gmail.com', // Grants full admin access
          displayName: 'Farmer Suhan',
          photoURL: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=120'
        })
      });

      if (syncRes.ok) {
        console.log('[AUTH] Demo User backend sync successful');
        const text = await syncRes.text();
        const user = JSON.parse(text);
        onLogin(user);
      } else {
        const errorText = await syncRes.text();
        console.error('Demo sync failed status:', syncRes.status, errorText);
        setError(`Failed to sync demo user with backend: ${errorText.substring(0, 50)}`);
        setIsLoading(false);
      }
    } catch (err: any) {
      console.error('Demo Login Error:', err);
      // Client-side only fallback if the backend fetch fails
      onLogin({
        id: 'demo_farmer_suhan',
        name: 'Farmer Suhan',
        email: 'suhannaik521@gmail.com',
        picture: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=120'
      });
      setIsLoading(false);
    }
  };

  const handlePhoneRequest = async () => {
    if (!phoneNumber) return;
    setError('');
    setIsLoading(true);
    
    if (isDemoMode) {
      setTimeout(() => {
        setStep('otp');
        setIsLoading(false);
      }, 1000);
      return;
    }

    try {
      const appVerifier = setupRecaptcha();
      const formattedNumber = phoneNumber.startsWith('+') ? phoneNumber : `+91${phoneNumber}`;
      const result = await signInWithPhoneNumber(auth, formattedNumber, appVerifier);
      setConfirmationResult(result);
      setStep('otp');
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/billing-not-enabled') {
        setError('Real SMS is disabled on the free plan. Would you like to use Demo Mode instead?');
      } else {
        setError(err.message || 'Failed to send OTP. Please check your number.');
      }
      if ((window as any).recaptchaVerifier) {
        (window as any).recaptchaVerifier.clear();
        (window as any).recaptchaVerifier = null;
      }
    } finally {
      if (!isDemoMode) setIsLoading(false);
    }
  };

  const handlePhoneVerify = async () => {
    if (!otp) return;
    setError('');
    setIsLoading(true);

    if (isDemoMode) {
      if (otp === '123456') {
        onLogin({
          id: phoneNumber,
          name: `Farmer ${phoneNumber.slice(-4)}`,
          phoneNumber: phoneNumber
        });
      } else {
        setError('Invalid Demo OTP. Use 123456');
        setIsLoading(false);
      }
      return;
    }

    if (!confirmationResult) return;
    try {
      const result = await confirmationResult.confirm(otp);
      const fbUser = result.user;

      // Sync with our backend
      const syncRes = await fetch('/api/auth/firebase-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: fbUser.uid,
          email: fbUser.email,
          displayName: fbUser.displayName || `Farmer ${fbUser.phoneNumber?.slice(-4)}`,
          photoURL: fbUser.photoURL
        })
      });

      if (syncRes.ok) {
        const text = await syncRes.text();
        try {
          const user = JSON.parse(text);
          onLogin(user);
        } catch (parseErr) {
          console.error('Failed to parse phone sync response:', text.substring(0, 100));
          setError('Server returned invalid data during verification.');
        }
      } else {
        const errorText = await syncRes.text();
        console.error('Phone sync failed status:', syncRes.status, errorText);
        setError(`Failed to sync user with backend (${syncRes.status})`);
      }
    } catch (err: any) {
      console.error('OTP Verification Error:', err);
      setError(err.message || 'Invalid OTP. Please try again.');
    } finally {
      setIsLoading(false);
    }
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

        <AnimatePresence mode="wait">
        {mode === 'selection' ? (
          <motion.div 
            key="selection"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-4"
          >
            {window.self !== window.top && (
              <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 text-amber-800 text-[11px] font-medium leading-relaxed flex items-start gap-3 shadow-xs">
                <span className="text-amber-500 shrink-0 text-sm mt-0.5">⚠️</span>
                <div>
                  <strong className="font-bold text-amber-900 block mb-0.5">Preview Iframe Detected</strong>
                  Browsers often block Google login popups inside preview panels. If Google sign-in fails or is slow, please click the dark button below to login instantly with a <strong className="font-bold underline text-amber-900">Demo Account</strong>!
                </div>
              </div>
            )}

            <button 
              onClick={handleGoogleLogin}
              disabled={isLoading}
              className="w-full p-4 bg-white border border-stone-200 rounded-2xl flex items-center justify-center gap-3 hover:border-green-500 hover:bg-green-50 transition-all shadow-sm active:scale-[0.98] disabled:opacity-50"
            >
              <img src="https://www.google.com/favicon.ico" className="w-5 h-5" alt="Google" />
              <span className="font-semibold text-stone-700">
                {isLoading ? 'Connecting...' : 'Continue with Google'}
              </span>
            </button>

            <div className="relative my-4 flex items-center justify-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-stone-150"></div>
              </div>
              <span className="relative px-3 bg-white text-[10px] uppercase tracking-widest font-black text-stone-400">or</span>
            </div>

            <button 
              onClick={handleDemoLogin}
              disabled={isLoading}
              className="w-full p-4 bg-stone-900 border border-stone-950 text-white rounded-2xl flex items-center justify-center gap-3 hover:bg-stone-800 transition-all shadow-md active:scale-[0.98] disabled:opacity-50 font-black uppercase tracking-wider text-xs"
            >
              <svg className="w-5 h-5 text-green-400 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" strokeWidth="3" />
              </svg>
              <span>{isLoading ? 'Connecting Demo...' : 'Proceed with Demo Farmer Account'}</span>
            </button>
            
            <p className="text-center font-bold text-[9px] text-green-700 mt-1 uppercase tracking-widest leading-normal">
              ⚡ Recommended for Iframe & Quick Preview
            </p>
            
            <p className="text-center text-[10px] text-stone-400 mt-6 leading-relaxed">
              By continuing, you agree to Krutha's <br/>
              <span className="underline cursor-pointer">Terms of Service</span> and <span className="underline cursor-pointer">Privacy Policy</span>
            </p>
          </motion.div>
        ) : (
          <motion.div 
            key="phone"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-4"
          >
            {step === 'phone' ? (
              <>
                <div className="space-y-2">
                  <label className="text-xs font-black uppercase text-stone-400 tracking-widest ml-2">Phone Number</label>
                  <input 
                    type="tel" 
                    placeholder="98765 43210"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="w-full p-4 bg-stone-50 border-2 border-stone-100 rounded-2xl outline-none focus:border-green-500 font-bold text-lg"
                  />
                  <p className="text-[10px] text-stone-400 ml-2">Include country code if not from India (e.g. +1...)</p>
                </div>
                <button 
                  onClick={handlePhoneRequest}
                  disabled={isLoading || !phoneNumber}
                  className="w-full p-4 bg-green-700 text-white rounded-2xl font-bold uppercase tracking-widest shadow-lg disabled:opacity-50"
                >
                  {isLoading ? 'Sending...' : 'Send OTP'}
                </button>
                <div id="recaptcha-container"></div>
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <label className="text-xs font-black uppercase text-stone-400 tracking-widest ml-2">Enter OTP (Try 123456)</label>
                  <input 
                    type="text" 
                    maxLength={6}
                    placeholder="000000"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    className="w-full p-4 bg-stone-50 border-2 border-stone-100 rounded-2xl outline-none focus:border-green-500 font-bold text-center text-2xl tracking-[0.5em]"
                  />
                </div>
                <button 
                  onClick={handlePhoneVerify}
                  disabled={isLoading || !otp}
                  className="w-full p-4 bg-green-700 text-white rounded-2xl font-bold uppercase tracking-widest shadow-lg disabled:opacity-50"
                >
                  {isLoading ? 'Verifying...' : 'Verify & Login'}
                </button>
                <button 
                  onClick={() => setStep('phone')}
                  className="w-full text-sm font-bold text-stone-400 hover:text-stone-600"
                >
                  Change Number
                </button>
              </>
            )}
            <button 
              onClick={() => setMode('selection')}
              className="w-full text-sm font-bold text-stone-400 hover:text-stone-600 mt-4"
            >
              ← Back to options
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {error && (
        <div className="mt-4 p-5 bg-red-50 rounded-2xl border border-red-100 flex flex-col gap-4 max-h-[400px] overflow-y-auto">
          <div className="text-left text-red-700 text-xs font-semibold leading-relaxed whitespace-pre-wrap">
            {error}
          </div>
          
          <button 
            onClick={handleDemoLogin}
            className="w-full p-3 bg-green-700 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-green-800 transition-all shadow-sm flex items-center justify-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            Bypass & Use Demo Account
          </button>

          {error.includes('Demo Mode') && (
            <button 
              onClick={() => {
                setIsDemoMode(true);
                setError('');
              }}
              className="w-full p-2 bg-white border border-red-200 text-red-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-600 hover:text-white transition-all"
            >
              Activate Demo Mode
            </button>
          )}
        </div>
      )}
      </div>
    </div>
  );
};

export default Login;
