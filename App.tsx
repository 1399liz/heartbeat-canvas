import React, { useState } from 'react';
import { InteractiveHeart } from './components/InteractiveHeart';

const App: React.FC = () => {
  const [hasStarted, setHasStarted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleStart = async () => {
    try {
      // Pre-check camera permissions if possible, or just let the component handle it
      setHasStarted(true);
    } catch (err) {
      setError("Unable to access camera. Please ensure you have granted permission.");
    }
  };

  if (hasStarted) {
    return <InteractiveHeart onError={(msg) => setError(msg)} />;
  }

  return (
    <div className="relative w-full h-screen flex flex-col items-center justify-center bg-black overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 z-0 opacity-20">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] bg-purple-600 blur-[100px] rounded-full animate-pulse"></div>
      </div>

      <div className="z-10 text-center max-w-md px-6">
        <h1 className="text-4xl md:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-fuchsia-600 mb-6 tracking-tight">
          Heartbeat Canvas
        </h1>
        <p className="text-gray-300 mb-8 text-lg leading-relaxed">
          An interactive particle simulation. Your movement disrupts the heart. 
          <br/>
          <span className="text-sm text-gray-500 mt-2 block">(Camera access required for interaction)</span>
        </p>
        
        {error && (
          <div className="mb-6 p-3 bg-red-900/30 border border-red-800 text-red-200 rounded-lg text-sm">
            {error}
          </div>
        )}

        <button 
          onClick={handleStart}
          className="group relative px-8 py-4 bg-purple-600 hover:bg-purple-500 text-white font-semibold rounded-full transition-all duration-300 shadow-[0_0_20px_rgba(147,51,234,0.4)] hover:shadow-[0_0_40px_rgba(147,51,234,0.6)] hover:-translate-y-1 active:translate-y-0"
        >
          <span className="relative z-10 flex items-center justify-center gap-2">
            Start Experience
            <svg className="w-5 h-5 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </span>
        </button>
      </div>

      <footer className="absolute bottom-6 text-gray-600 text-xs">
        Powered by React & Canvas API
      </footer>
    </div>
  );
};

export default App;