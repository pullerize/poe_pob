import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { decodePoBCode, type PoBBuild } from '../utils/pobImport';
import { useBuildStore } from '../stores/buildStore';
import { useLanguage } from '../i18n/LanguageContext';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ImportModal({ isOpen, onClose }: ImportModalProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [parsedBuild, setParsedBuild] = useState<PoBBuild | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const loadFromPoBBuild = useBuildStore((state) => state.loadFromPoBBuild);
  const { t } = useLanguage();

  if (!isOpen) return null;

  const handleDecode = () => {
    if (!code.trim()) {
      setError(t('pleaseEnterCode'));
      return;
    }

    setIsLoading(true);
    setError(null);
    setParsedBuild(null);

    try {
      const build = decodePoBCode(code);
      setParsedBuild(build);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to decode share code');
    } finally {
      setIsLoading(false);
    }
  };

  const handleImport = () => {
    if (!parsedBuild) return;

    // Load build data directly into the store
    loadFromPoBBuild(parsedBuild);

    // Close modal and navigate
    onClose();
    navigate('/build/imported');
  };

  const handleClose = () => {
    setCode('');
    setError(null);
    setParsedBuild(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/70"
        onClick={handleClose}
      />

      {/* Modal */}
      <div className="relative bg-poe-bg-light border border-poe-border rounded-lg shadow-xl w-full max-w-lg mx-4">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-poe-border">
          <h2 className="text-lg font-semibold text-poe-gold">{t('importBuildTitle')}</h2>
          <button
            onClick={handleClose}
            className="text-poe-text-dim hover:text-poe-text transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          <div>
            <label className="block text-sm text-poe-text-dim mb-2">
              {t('pobShareCode')}
            </label>
            <textarea
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setError(null);
                setParsedBuild(null);
              }}
              placeholder={t('pastePobCode')}
              className="input w-full h-32 resize-none font-mono text-sm"
              autoFocus
            />
          </div>

          {error && (
            <div className="p-3 bg-red-900/30 border border-red-700 rounded text-red-400 text-sm">
              {error}
            </div>
          )}

          {parsedBuild && (
            <div className="p-3 bg-poe-bg border border-poe-border rounded space-y-2">
              <h3 className="text-poe-gold font-semibold">{t('buildInfo')}</h3>
              <div className="grid grid-cols-2 gap-2 text-sm">
                {parsedBuild.className && (
                  <div>
                    <span className="text-poe-text-dim">{t('class')}: </span>
                    <span>{parsedBuild.className}</span>
                  </div>
                )}
                {parsedBuild.ascendancy && (
                  <div>
                    <span className="text-poe-text-dim">{t('ascendancy')}: </span>
                    <span>{parsedBuild.ascendancy}</span>
                  </div>
                )}
                {parsedBuild.level && (
                  <div>
                    <span className="text-poe-text-dim">{t('level')}: </span>
                    <span>{parsedBuild.level}</span>
                  </div>
                )}
                {parsedBuild.passiveNodes && (
                  <div>
                    <span className="text-poe-text-dim">{t('passivePoints')}: </span>
                    <span>{parsedBuild.passiveNodes.length}</span>
                  </div>
                )}
                {parsedBuild.treeVersion && (
                  <div className="col-span-2">
                    <span className="text-poe-text-dim">{t('treeVersion')}: </span>
                    <span>{parsedBuild.treeVersion}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 p-4 border-t border-poe-border">
          <button onClick={handleClose} className="btn">
            {t('cancel')}
          </button>
          {!parsedBuild ? (
            <button
              onClick={handleDecode}
              disabled={isLoading || !code.trim()}
              className="btn-primary disabled:opacity-50"
            >
              {isLoading ? t('decoding') : t('decode')}
            </button>
          ) : (
            <button onClick={handleImport} className="btn-primary">
              {t('importBuild')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
