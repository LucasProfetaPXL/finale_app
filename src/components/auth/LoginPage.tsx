import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { getCurrentSession, isSessionValid } from '../../utils/sessionManager';
import toast from 'react-hot-toast';

interface LoginPageProps {
  onLogin: (username: string, password: string) => Promise<boolean>;
}

function LoginPage({ onLogin }: LoginPageProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [sessionWarning, setSessionWarning] = useState<string | null>(null);

  // Check for existing active session on component mount
  React.useEffect(() => {
    const existingSession = getCurrentSession();
    if (existingSession && isSessionValid(existingSession)) {
      const timeRemaining = Math.ceil((30 * 60 * 1000 - (Date.now() - existingSession.lastActivity)) / (60 * 1000));
      setSessionWarning(
        `Er is al iemand ingelogd als "${existingSession.username}". ` +
        `Deze sessie verloopt automatisch over ${timeRemaining} minuten, ` +
        `of u kunt nu inloggen om de andere sessie te beëindigen.`
      );
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const success = await onLogin(username, password);
      
      if (success) {
        setSessionWarning(null);
        // Success message is handled in App.tsx
      } else {
        // Error message is handled in App.tsx
      }
    } catch (error) {
      console.error('Login error:', error);
      toast.error('Er is een fout opgetreden bij het inloggen');
    } finally {
      setIsLoading(false);
    }
  };

  const handleBackToWebsite = () => {
    window.location.href = '/';
  };
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50 flex items-center justify-center relative overflow-hidden">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-5">
        <div className="absolute top-0 left-0 w-full h-full" 
             style={{
               backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23004aad' fill-opacity='0.1'%3E%3Ccircle cx='30' cy='30' r='2'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
               backgroundSize: '60px 60px'
             }}>
        </div>
      </div>

      {/* Floating Elements */}
      <div className="absolute top-20 left-20 w-32 h-32 bg-blue-100 rounded-full opacity-20 animate-pulse"></div>
      <div className="absolute bottom-20 right-20 w-24 h-24 bg-blue-200 rounded-full opacity-30 animate-pulse" style={{ animationDelay: '1s' }}></div>
      <div className="absolute top-1/2 left-10 w-16 h-16 bg-blue-300 rounded-full opacity-25 animate-pulse" style={{ animationDelay: '2s' }}></div>

      {/* Back Button */}
      <button
        onClick={handleBackToWebsite}
        className="absolute top-8 left-8 flex items-center text-gray-600 hover:text-blue-600 transition-all duration-300 group z-10"
        title="Terug naar website"
      >
        <div className="p-2 rounded-full bg-white shadow-md group-hover:shadow-lg transition-all duration-300 group-hover:bg-blue-50">
          <ArrowLeft size={20} className="group-hover:-translate-x-1 transition-transform duration-300" />
        </div>
        <span className="ml-3 text-sm font-medium opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          Terug naar website
        </span>
      </button>

      {/* Main Login Card */}
      <div className="relative z-10">
        <div className="bg-white/80 backdrop-blur-xl p-8 rounded-2xl shadow-2xl w-full max-w-md border border-white/20">
          {/* Logo Section */}
          <div className="text-center mb-8">
            <div className="flex items-center justify-center mb-6">
              <div className="relative">
                <img 
                  src="/Black_and_Ivory_Modern_Name_YouTube_Channel_Art-removebg-preview.png" 
                  alt="Aproxx Logo" 
                  className="h-16 w-auto filter drop-shadow-lg"
                />
                <div className="absolute -inset-2 bg-gradient-to-r from-blue-600/20 to-blue-400/20 rounded-lg blur-xl -z-10"></div>
              </div>
            </div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-gray-800 to-blue-600 bg-clip-text text-transparent mb-2">
              Bordbeheer Systeem
            </h1>
            <p className="text-gray-600 font-medium">Welkom terug bij Aproxx</p>
            <div className="w-16 h-1 bg-gradient-to-r from-blue-500 to-blue-600 rounded-full mx-auto mt-3"></div>
          </div>
          
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Session Warning */}
            {sessionWarning && (
              <div className="p-4 bg-orange-50 border border-orange-200 rounded-xl">
                <div className="flex items-start">
                  <div className="w-5 h-5 rounded-full bg-orange-500 flex items-center justify-center mr-3 mt-0.5">
                    <span className="text-white text-xs font-bold">!</span>
                  </div>
                  <div>
                    <p className="text-sm text-orange-800 font-medium mb-1">Actieve Sessie Gedetecteerd</p>
                    <p className="text-xs text-orange-700 leading-relaxed">{sessionWarning}</p>
                  </div>
                </div>
              </div>
            )}
            
            {/* Username Field */}
            <div className="space-y-2">
              <label htmlFor="username" className="block text-sm font-semibold text-gray-700">
                Gebruikersnaam
              </label>
              <div className="relative">
                <input
                  id="username"
                  type="text"
                  className="w-full px-4 py-3 bg-white/70 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300 placeholder-gray-400"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Voer uw gebruikersnaam in"
                  required
                />
                <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-blue-500/5 to-transparent pointer-events-none"></div>
              </div>
            </div>
            
            {/* Password Field */}
            <div className="space-y-2">
              <label htmlFor="password" className="block text-sm font-semibold text-gray-700">
                Wachtwoord
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  className="w-full px-4 py-3 pr-12 bg-white/70 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300 placeholder-gray-400"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Voer uw wachtwoord in"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors duration-200"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
                <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-blue-500/5 to-transparent pointer-events-none"></div>
              </div>
            </div>
            
            {/* Login Button */}
            <button
              type="submit"
              className={`w-full py-3 px-6 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold rounded-xl shadow-lg hover:shadow-xl transform transition-all duration-300 ${
                isLoading 
                  ? 'opacity-75 cursor-wait scale-95' 
                  : 'hover:scale-105 hover:from-blue-700 hover:to-blue-800'
              }`}
              disabled={isLoading}
            >
              {isLoading ? (
                <div className="flex items-center justify-center">
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                  Inloggen...
                </div>
              ) : (
                'Inloggen'
              )}
            </button>
          </form>
          
          {/* Footer */}
          <div className="mt-8 text-center">
            <div className="w-full h-px bg-gradient-to-r from-transparent via-gray-300 to-transparent mb-6"></div>
            
            <p className="text-sm text-gray-500 leading-relaxed">
              Heeft u nog geen toegang?<br />
              <span className="text-blue-600 font-medium">info@aproxx.com</span>
            </p>
          </div>
        </div>
        
        {/* Decorative Elements */}
        <div className="absolute -top-4 -left-4 w-8 h-8 bg-blue-500 rounded-full opacity-20"></div>
        <div className="absolute -bottom-4 -right-4 w-6 h-6 bg-blue-400 rounded-full opacity-30"></div>
        <div className="absolute top-1/2 -right-6 w-4 h-4 bg-blue-300 rounded-full opacity-25"></div>
      </div>

      {/* Bottom Branding */}
      <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 text-center">
        <p className="text-xs text-gray-400 font-medium">
          Powered by <span className="text-blue-600">Aproxx</span> • Real Estate Light Signs
        </p>
      </div>
    </div>
  );
}

export default LoginPage;