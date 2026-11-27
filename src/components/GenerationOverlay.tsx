import React from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';

interface GenerationOverlayProps {
  isGenerating: boolean;
  progressStep?: string;
  error?: string | null;
  onClose?: () => void;
}

export const GenerationOverlay: React.FC<GenerationOverlayProps> = ({
  isGenerating,
  progressStep = 'Generating slides with AI...',
  error,
  onClose
}) => {
  if (!isGenerating && !error) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
      <div className="bg-slate-900 rounded-3xl p-8 max-w-md w-full shadow-2xl border border-slate-800 text-center animate-in zoom-in-95">
        {error ? (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-950/80 text-red-400 border border-red-800 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">Generation Notice</h3>
            <p className="text-sm text-slate-300">{error}</p>
            {onClose && (
              <button
                onClick={onClose}
                className="mt-4 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-xl text-sm transition"
              >
                Back to Form
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-6 py-4">
            <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
              <Loader2 className="w-12 h-12 text-indigo-500 animate-spin" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white mb-1">Building Your Deck</h3>
              <p className="text-sm text-indigo-300 animate-pulse">{progressStep}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default GenerationOverlay;