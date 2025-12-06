import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ImportModal } from '../ImportModal';
import { useLanguage } from '../../i18n/LanguageContext';

export function Header() {
  const [isImportOpen, setIsImportOpen] = useState(false);
  const { language, setLanguage, t } = useLanguage();

  return (
    <>
      <header className="bg-poe-bg-light border-b border-poe-border">
        <div className="container mx-auto px-4 h-14 flex items-center justify-between">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2">
            <span className="text-poe-gold font-bold text-xl">{t('siteName')}</span>
          </Link>

          {/* Navigation */}
          <nav className="flex items-center gap-4">
            <Link to="/build" className="btn">
              {t('newBuild')}
            </Link>
            <button className="btn" onClick={() => setIsImportOpen(true)}>
              {t('import')}
            </button>
            <Link to="/gamedata" className="btn">
              {t('gameInfo')}
            </Link>
          </nav>

          {/* User section & Language */}
          <div className="flex items-center gap-4">
            {/* Language switcher */}
            <div className="flex items-center gap-1 bg-poe-bg rounded border border-poe-border">
              <button
                onClick={() => setLanguage('ru')}
                className={`px-2 py-1 text-sm transition-colors ${
                  language === 'ru' ? 'text-poe-gold bg-poe-bg-light' : 'text-poe-text-dim hover:text-poe-text'
                }`}
              >
                RU
              </button>
              <button
                onClick={() => setLanguage('en')}
                className={`px-2 py-1 text-sm transition-colors ${
                  language === 'en' ? 'text-poe-gold bg-poe-bg-light' : 'text-poe-text-dim hover:text-poe-text'
                }`}
              >
                EN
              </button>
            </div>
            <button className="btn-primary">
              {t('signIn')}
            </button>
          </div>
        </div>
      </header>

      <ImportModal isOpen={isImportOpen} onClose={() => setIsImportOpen(false)} />
    </>
  );
}
