import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ImportModal } from '../components/ImportModal';
import { useLanguage } from '../i18n/LanguageContext';

export function HomePage() {
  const [isImportOpen, setIsImportOpen] = useState(false);
  const { t } = useLanguage();

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Hero section */}
      <section className="text-center py-16">
        <h1 className="text-4xl font-bold text-poe-gold mb-4">
          {t('heroTitle')}
        </h1>
        <p className="text-xl text-poe-text-dim mb-8 max-w-2xl mx-auto">
          {t('heroDescription')}
        </p>
        <div className="flex justify-center gap-4">
          <Link to="/build" className="btn-primary text-lg px-8 py-3">
            {t('createNewBuild')}
          </Link>
          <button className="btn text-lg px-8 py-3" onClick={() => setIsImportOpen(true)}>
            {t('importBuild')}
          </button>
        </div>
      </section>

      <ImportModal isOpen={isImportOpen} onClose={() => setIsImportOpen(false)} />

      {/* Features */}
      <section className="grid md:grid-cols-3 gap-6 py-8">
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-poe-gold mb-2">
            {t('passiveTree')}
          </h3>
          <p className="text-poe-text-dim">
            {t('passiveTreeDesc')}
          </p>
        </div>
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-poe-gold mb-2">
            {t('fullCalculations')}
          </h3>
          <p className="text-poe-text-dim">
            {t('fullCalculationsDesc')}
          </p>
        </div>
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-poe-gold mb-2">
            {t('shareBuilds')}
          </h3>
          <p className="text-poe-text-dim">
            {t('shareBuildsDesc')}
          </p>
        </div>
      </section>

      {/* Recent builds section (placeholder) */}
      <section className="py-8">
        <h2 className="text-2xl font-semibold mb-4">{t('yourRecentBuilds')}</h2>
        <div className="card p-8 text-center text-poe-text-dim">
          <p>{t('signInToSeeSaved')}</p>
        </div>
      </section>
    </div>
  );
}
