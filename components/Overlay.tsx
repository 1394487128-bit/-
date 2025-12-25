import React from 'react';
import { AppState } from '../constants';

interface OverlayProps {
  isLoading: boolean;
  loadingText: string;
  onStartCamera: () => void;
  statusText: string;
  currentState: AppState;
  hasCameraPermission: boolean;
  cameraError: string | null;
}

export const Overlay: React.FC<OverlayProps> = ({
  isLoading,
  loadingText,
  onStartCamera,
  statusText,
  currentState,
  hasCameraPermission,
  cameraError,
}) => {
  return (
    <div className="absolute inset-0 pointer-events-none z-10 flex flex-col justify-between">
      {/* Loading Screen */}
      {isLoading && (
        <div className="absolute inset-0 bg-[#020205] flex flex-col justify-center items-center z-50 transition-opacity duration-1000 pointer-events-auto">
          <div className="w-12 h-12 border-4 border-white/30 border-t-white rounded-full animate-spin mb-6 shadow-[0_0_20px_rgba(255,255,255,0.5)]"></div>
          <div className="text-white tracking-widest text-lg font-light mb-8 text-center px-4">
            {loadingText}
          </div>
          
          {!hasCameraPermission && !cameraError && (
             <button
             onClick={onStartCamera}
             className="px-8 py-4 rounded-full border border-yellow-400/80 bg-yellow-400/20 text-yellow-300 uppercase tracking-widest hover:bg-yellow-400/40 hover:scale-105 transition-all duration-300 shadow-[0_0_15px_rgba(255,215,0,0.3)] backdrop-blur-sm"
           >
             Start Camera Experience
           </button>
          )}

          {cameraError && (
            <div className="text-red-400 mt-4 max-w-md text-center px-6">
              {cameraError}
              <div className="mt-4 text-sm text-gray-400">Please refresh and allow camera access.</div>
            </div>
          )}
        </div>
      )}

      {/* Status Pill */}
      {!isLoading && (
        <div className="w-full flex justify-center pt-8">
          <div 
            className={`
              px-8 py-2 rounded-full backdrop-blur-md border transition-all duration-300 text-sm uppercase tracking-widest shadow-lg
              ${currentState === AppState.TREE 
                ? 'bg-black/40 border-white text-white shadow-white/20' 
                : 'bg-yellow-900/40 border-yellow-200/50 text-yellow-100 shadow-none'}
            `}
          >
            {statusText}
          </div>
        </div>
      )}

      {/* Gesture Guide */}
      {!isLoading && (
        <div className="p-8 pointer-events-none">
          <div className="bg-black/30 backdrop-blur-md border border-white/20 rounded-2xl p-6 inline-block text-gray-300 text-sm space-y-3 shadow-lg">
            <div className="flex items-center">
              <span className="text-white font-bold w-24 drop-shadow-[0_0_5px_rgba(255,255,255,0.8)]">👋 Move</span>
              <span>Rotate View</span>
            </div>
            <div className="flex items-center">
              <span className="text-white font-bold w-24 drop-shadow-[0_0_5px_rgba(255,255,255,0.8)]">🖐 Open</span>
              <span>Scatter Particles</span>
            </div>
            <div className="flex items-center">
              <span className="text-white font-bold w-24 drop-shadow-[0_0_5px_rgba(255,255,255,0.8)]">✊ Fist</span>
              <span>Form Tree</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
