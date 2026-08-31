import React, { useState } from 'react';
import { motion } from 'motion/react';
import { User } from '../types';
import { auth, googleProvider } from '../src/firebase';
import { signInWithPopup } from 'firebase/auth';

interface LoginProps {
  onLogin: (user: User) => void;
}

export const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isDemoLoading, setIsDemoLoading] = useState(false);

  const handleDemoLogin = async (role: 'farmer' | 'admin' = 'farmer') => {
    setError('');
    setIsDemoLoading(true);
    try {
      const res = await fetch('/api/auth/demo-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role })
      });

      if (res.ok) {
        const user = await res.json();
        onLogin(user);
      } else {
        const text = await res.text();
        setError(`Demo login failed (${res.status}): ${text}`);
      }
    } catch (err: any) {
      setError(`Network error during demo login: ${err.message}`);
    } finally {
      setIsDemoLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    setError('');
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
        
        if (errorCode === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain') || msg.includes('unauthorized_client')) {
          msg = `Firebase Unauthorized Domain Error\n\n` +
                `This happens because your Firebase App has not registered this website's domain yet.\n\n` +
                `👉 TO SOLVE THIS IN 2 MINUTES:\n\n` +
                `Step 1: Go to your Firebase Console:\n` +
                `https://console.firebase.google.com/project/krutha-51338/authentication/providers\n\n` +
                `Step 2: Scroll to "Authorized domains".\n\n` +
                `Step 3: Click "Add domain" and add the following domains:\n` +
                `• krutha.in\n` +
                `• www.krutha.in\n` +
                `• ${window.location.hostname}\n\n` +
                `Step 4: Go to Google Cloud Console Credentials:\n` +
                `https://console.cloud.google.com/apis/credentials?project=krutha-51338\n\n` +
                `Step 5: Edit your "OAuth 2.0 Client ID" and add these domains under "Authorized JavaScript origins":\n` +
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
                `Click the lock/settings icon in your browser address bar and enable "Popups and redirects" for this website, then try clicking the login button again.`;
        } else if (msg.includes('popup_closed_by_user') || errorCode === 'auth/popup-closed-by-user') {
          msg = 'Login popup was closed before completion. Please try again and complete the login in the popup window.';
        } else if (errorCode?.includes('invalid-api-key') || msg.includes('invalid-api-key') || errorCode?.includes('internal-error') || msg.includes('internal-error') || msg.includes('API key')) {
          msg = `Google Cloud Billing Suspension Recovery Guide\n\n` +
                `This happens because Google Cloud has not refreshed your API Credentials yet after updating billing status.\n\n` +
                `👉 TO SOLVE THIS IN 2 MINUTES:\n\n` +
                `Step 1: Restart your API Key in GCP Panel:\n` +
                `• Go to your Google Cloud Console Credentials:\n` +
                `  https://console.cloud.google.com/apis/credentials?project=krutha-51338\n` +
                `• Click on your Web Key / Browser Key under "API Keys" and click "SAVE".\n\n` +
                `Step 2: Restart the Identity Toolkit API in Google Cloud Library.\n\n` +
                `Step 3: Make sure Firebase Console shows Blaze Plan active.`;
        } else if (msg.includes('Failed to fetch') || msg.includes('network error')) {
          msg = `Network Error (Failed to fetch). This usually means the browser blocked the request or authentication cookies inside an iframe.`;
        }

        msg += `\n\n--- DEBUGGING DETAILS ---\n` +
               `• Error Code: ${errorCode || 'N/A'}\n` +
               `• Error Details: ${err.message || err.toString()}\n` +
               `• Current Hostname: ${window.location.hostname}`;

        setError(msg);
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
            disabled={isLoading || isDemoLoading}
            className="w-full p-4 bg-white border-2 border-stone-200 hover:border-green-600 rounded-2xl flex items-center justify-center gap-3 hover:bg-green-50/50 transition-all shadow-sm active:scale-[0.98] disabled:opacity-50 cursor-pointer font-bold text-stone-800 text-sm"
          >
            <img src="https://www.google.com/favicon.ico" className="w-5 h-5" alt="Google" />
            <span>
              {isLoading ? 'Connecting to Google...' : 'Continue with Google'}
            </span>
          </button>

          {/* Quick Demo Login Option for Instant Testing */}
          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-stone-200" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-3 text-stone-400 font-bold text-[10px] tracking-wider">
                Or Instant Demo Access
              </span>
            </div>
          </div>

          <button 
            id="btn-demo-farmer-login"
            onClick={() => handleDemoLogin('farmer')}
            disabled={isLoading || isDemoLoading}
            className="w-full p-3.5 bg-green-50 hover:bg-green-100 border border-green-200 rounded-2xl flex items-center justify-between px-4 transition-all shadow-xs active:scale-[0.98] disabled:opacity-50 cursor-pointer text-left group"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-green-600 text-white flex items-center justify-center font-black text-xs shadow-xs">
                🌾
              </div>
              <div>
                <p className="text-xs font-black text-green-900 leading-tight">Demo Farmer Account</p>
                <p className="text-[10px] text-green-700 font-mono">demo.farmer@krutha.in</p>
              </div>
            </div>
            <span className="text-[11px] font-bold text-green-700 bg-white/80 group-hover:bg-white px-2.5 py-1 rounded-full border border-green-200 shadow-xs">
              {isDemoLoading ? 'Loading...' : '1-Click Test →'}
            </span>
          </button>

          <button 
            id="btn-demo-admin-login"
            onClick={() => handleDemoLogin('admin')}
            disabled={isLoading || isDemoLoading}
            className="w-full p-3 bg-stone-50 hover:bg-stone-100 border border-stone-200 rounded-2xl flex items-center justify-between px-4 transition-all shadow-xs active:scale-[0.98] disabled:opacity-50 cursor-pointer text-left group"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-stone-800 text-white flex items-center justify-center font-black text-xs shadow-xs">
                🛡️
              </div>
              <div>
                <p className="text-xs font-black text-stone-900 leading-tight">Demo Admin Account</p>
                <p className="text-[10px] text-stone-500 font-mono">suhannaik521@gmail.com</p>
              </div>
            </div>
            <span className="text-[11px] font-bold text-stone-700 bg-white group-hover:bg-stone-200 px-2.5 py-1 rounded-full border border-stone-200 shadow-xs">
              Admin Mode →
            </span>
          </button>

          <p className="text-center text-[11px] text-stone-400 mt-6 leading-relaxed">
            By continuing, you agree to Krutha's <br/>
            <span className="underline cursor-pointer text-stone-500 hover:text-stone-700">Terms of Service</span> and <span className="underline cursor-pointer text-stone-500 hover:text-stone-700">Privacy Policy</span>
          </p>
        </div>

        {error && (
          <div className="mt-4 p-5 bg-red-50 rounded-2xl border border-red-100 flex flex-col gap-4 max-h-[400px] overflow-y-auto">
            <div className="text-left text-red-700 text-xs font-semibold leading-relaxed whitespace-pre-wrap">
              {error}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Login;
