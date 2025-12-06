import { useState } from 'react';
import { clsx } from 'clsx';
import { useBuildStore } from '../stores/buildStore';
import { PassiveTree } from '../components/PassiveTree';
import { useLanguage } from '../i18n/LanguageContext';
import type { PoBSkillGroup, PoBItem } from '../utils/pobImport';

type TabId = 'tree' | 'skills' | 'items' | 'calcs' | 'config' | 'notes';

const classes = ['Warrior', 'Ranger', 'Witch', 'Mercenary', 'Monk', 'Sorceress'];

export function BuildPage() {
  const [activeTab, setActiveTab] = useState<TabId>('tree');
  const { t } = useLanguage();

  const tabs: { id: TabId; label: string }[] = [
    { id: 'tree', label: t('tree') },
    { id: 'skills', label: t('skills') },
    { id: 'items', label: t('items') },
    { id: 'calcs', label: t('calcs') },
    { id: 'config', label: t('config') },
    { id: 'notes', label: t('notes') },
  ];

  // Get build data from store
  const buildName = useBuildStore((state) => state.buildName);
  const className = useBuildStore((state) => state.className);
  const ascendancy = useBuildStore((state) => state.ascendancy);
  const level = useBuildStore((state) => state.level);
  const passiveNodes = useBuildStore((state) => state.passiveNodes);
  const buildXml = useBuildStore((state) => state.buildXml);
  const skills = useBuildStore((state) => state.skills);
  const items = useBuildStore((state) => state.items);
  const mainSkillIndex = useBuildStore((state) => state.mainSkillIndex);

  // Store actions
  const setBuildName = useBuildStore((state) => state.setBuildName);
  const setClassName = useBuildStore((state) => state.setClassName);
  const setLevel = useBuildStore((state) => state.setLevel);

  return (
    <div className="flex h-[calc(100vh-3.5rem)]">
      {/* Left sidebar - Character info & Stats */}
      <aside className="w-64 bg-poe-bg-light border-r border-poe-border flex flex-col">
        {/* Character header */}
        <div className="p-4 border-b border-poe-border">
          <input
            type="text"
            placeholder={t('buildName')}
            className="input text-lg font-semibold mb-2"
            value={buildName}
            onChange={(e) => setBuildName(e.target.value)}
          />
          <div className="flex gap-2 text-sm">
            <select
              className="input py-1"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
            >
              {classes.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="number"
              className="input py-1 w-20"
              placeholder={t('level')}
              value={level}
              onChange={(e) => setLevel(parseInt(e.target.value) || 1)}
              min={1}
              max={100}
            />
          </div>
          {ascendancy && (
            <div className="mt-2 text-sm text-poe-gold">
              {ascendancy}
            </div>
          )}
        </div>

        {/* Stats summary */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <StatSection title={t('attributes')}>
            <StatRow label={t('strength')} value={14} />
            <StatRow label={t('dexterity')} value={14} />
            <StatRow label={t('intelligence')} value={14} />
          </StatSection>

          <StatSection title={t('defence')}>
            <StatRow label={t('life')} value={50} className="res-life" />
            <StatRow label={t('mana')} value={40} className="res-mana" />
            <StatRow label={t('energyShield')} value={0} className="res-es" />
            <StatRow label={t('armour')} value={0} />
            <StatRow label={t('evasion')} value={0} />
          </StatSection>

          <StatSection title={t('resistances')}>
            <StatRow label={t('fire')} value={0} suffix="%" className="dmg-fire" />
            <StatRow label={t('cold')} value={0} suffix="%" className="dmg-cold" />
            <StatRow label={t('lightning')} value={0} suffix="%" className="dmg-lightning" />
            <StatRow label={t('chaos')} value={0} suffix="%" className="dmg-chaos" />
          </StatSection>

          <StatSection title={t('offence')}>
            <StatRow label={t('totalDps')} value={0} format />
          </StatSection>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col">
        {/* Tabs */}
        <div className="bg-poe-bg-light border-b border-poe-border flex">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={clsx(
                activeTab === tab.id ? 'tab-active' : 'tab'
              )}
            >
              {tab.label}
            </button>
          ))}
          <div className="flex-1" />
          <div className="flex items-center gap-2 px-4">
            <button className="btn py-1 px-3 text-sm">{t('save')}</button>
            <button className="btn py-1 px-3 text-sm">{t('share')}</button>
          </div>
        </div>

        {/* Tab content */}
        <div className="flex-1 overflow-hidden">
          {activeTab === 'tree' && <PassiveTree allocatedNodes={passiveNodes} selectedAscendancy={ascendancy} />}
          {activeTab === 'skills' && <SkillsTabContent skills={skills} mainSkillIndex={mainSkillIndex} />}
          {activeTab === 'items' && <ItemsTabContent items={items} />}
          {activeTab === 'calcs' && <PlaceholderContent title={t('calculations')} />}
          {activeTab === 'config' && <PlaceholderContent title={t('configuration')} />}
          {activeTab === 'notes' && <NotesTabContent xml={buildXml} />}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Helper Components
// ============================================================================

function StatSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-poe-gold text-sm font-semibold mb-2">{title}</h3>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function StatRow({
  label,
  value,
  suffix = '',
  className = '',
  format = false,
}: {
  label: string;
  value: number;
  suffix?: string;
  className?: string;
  format?: boolean;
}) {
  const formattedValue = format
    ? value.toLocaleString('en-US', { maximumFractionDigits: 1 })
    : value;

  return (
    <div className="flex justify-between text-sm">
      <span className="text-poe-text-dim">{label}</span>
      <span className={className}>
        {formattedValue}
        {suffix}
      </span>
    </div>
  );
}

function TreeTabContent({ passiveNodes }: { passiveNodes: number[] }) {
  return (
    <div className="h-full flex items-center justify-center bg-poe-bg">
      <div className="text-center">
        <div className="text-6xl mb-4 text-poe-gold">
          {/* Tree icon placeholder */}
          <svg
            className="w-24 h-24 mx-auto"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1}
              d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
            />
          </svg>
        </div>
        <h2 className="text-xl text-poe-gold mb-2">Passive Tree</h2>
        {passiveNodes.length > 0 ? (
          <>
            <p className="text-poe-text mb-2">
              <span className="text-poe-gold font-semibold">{passiveNodes.length}</span> passive nodes allocated
            </p>
            <p className="text-poe-text-dim text-sm">
              Node IDs: {passiveNodes.slice(0, 10).join(', ')}{passiveNodes.length > 10 ? '...' : ''}
            </p>
          </>
        ) : (
          <p className="text-poe-text-dim">
            Canvas-based passive tree will be rendered here
          </p>
        )}
        <p className="text-poe-text-dim text-sm mt-4">
          Pan: Click + Drag | Zoom: Scroll | Allocate: Click node
        </p>
      </div>
    </div>
  );
}

function PlaceholderContent({ title }: { title: string }) {
  const { t } = useLanguage();
  return (
    <div className="h-full flex items-center justify-center">
      <div className="text-center text-poe-text-dim">
        <h2 className="text-xl mb-2">{title}</h2>
        <p>{t('comingSoon')}</p>
      </div>
    </div>
  );
}

function SkillsTabContent({ skills, mainSkillIndex }: { skills: PoBSkillGroup[]; mainSkillIndex: number }) {
  const { t } = useLanguage();
  if (skills.length === 0) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center text-poe-text-dim">
          <h2 className="text-xl mb-2">{t('skills')}</h2>
          <p>{t('noSkillsLoaded')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto p-4">
      <h2 className="text-lg text-poe-gold mb-4">{t('skillGroups')} ({skills.length})</h2>
      <div className="space-y-4">
        {skills.map((group, idx) => (
          <div
            key={idx}
            className={clsx(
              'card p-4',
              idx === mainSkillIndex && 'border-poe-gold',
              !group.enabled && 'opacity-50'
            )}
          >
            <div className="flex items-center gap-2 mb-2">
              {idx === mainSkillIndex && (
                <span className="text-xs bg-poe-gold text-poe-bg px-2 py-0.5 rounded">MAIN</span>
              )}
              <h3 className="text-poe-gold font-semibold">
                {group.label || `Skill Group ${idx + 1}`}
              </h3>
              {group.slot && (
                <span className="text-xs text-poe-text-dim">({group.slot})</span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {group.gems.map((gem, gemIdx) => (
                <div
                  key={gemIdx}
                  className={clsx(
                    'px-3 py-1 rounded text-sm',
                    gem.enabled ? 'bg-poe-bg-light' : 'bg-poe-bg opacity-50',
                    gemIdx === 0 && 'border border-poe-gold'
                  )}
                >
                  <span className={gem.enabled ? 'text-poe-text' : 'text-poe-text-dim'}>
                    {gem.name}
                  </span>
                  <span className="text-poe-text-dim text-xs ml-1">
                    Lv{gem.level}
                    {gem.quality > 0 && ` Q${gem.quality}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ItemsTabContent({ items }: { items: PoBItem[] }) {
  const { t } = useLanguage();
  if (items.length === 0) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center text-poe-text-dim">
          <h2 className="text-xl mb-2">{t('items')}</h2>
          <p>{t('noItemsLoaded')}</p>
        </div>
      </div>
    );
  }

  // Group items by slot
  const equippedItems = items.filter(i => i.slot);
  const otherItems = items.filter(i => !i.slot);

  const slotOrder = [
    'Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots',
    'Amulet', 'Ring 1', 'Ring 2', 'Belt'
  ];

  const sortedEquipped = [...equippedItems].sort((a, b) => {
    const aIdx = slotOrder.indexOf(a.slot || '');
    const bIdx = slotOrder.indexOf(b.slot || '');
    return (aIdx === -1 ? 999 : aIdx) - (bIdx === -1 ? 999 : bIdx);
  });

  const getRarityColor = (rarity: string) => {
    switch (rarity) {
      case 'Unique': return 'text-orange-400';
      case 'Rare': return 'text-yellow-400';
      case 'Magic': return 'text-blue-400';
      default: return 'text-poe-text';
    }
  };

  return (
    <div className="h-full overflow-auto p-4">
      <h2 className="text-lg text-poe-gold mb-4">{t('equipment')} ({items.length})</h2>

      {sortedEquipped.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm text-poe-text-dim mb-2">{t('equipped')}</h3>
          <div className="grid grid-cols-2 gap-3">
            {sortedEquipped.map((item) => (
              <div key={item.id} className="card p-3">
                <div className="text-xs text-poe-text-dim mb-1">{item.slot}</div>
                <div className={clsx('font-semibold', getRarityColor(item.rarity))}>
                  {item.name}
                </div>
                <div className="text-xs text-poe-text-dim">{item.base}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {otherItems.length > 0 && (
        <div>
          <h3 className="text-sm text-poe-text-dim mb-2">{t('otherItems')}</h3>
          <div className="grid grid-cols-3 gap-2">
            {otherItems.slice(0, 20).map((item) => (
              <div key={item.id} className="card p-2 text-sm">
                <div className={clsx(getRarityColor(item.rarity))}>{item.name}</div>
              </div>
            ))}
          </div>
          {otherItems.length > 20 && (
            <p className="text-poe-text-dim text-sm mt-2">
              ...{t('andMoreItems', { count: otherItems.length - 20 })}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function NotesTabContent({ xml }: { xml?: string }) {
  const { t } = useLanguage();
  if (!xml) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center text-poe-text-dim">
          <h2 className="text-xl mb-2">{t('notes')}</h2>
          <p>{t('noBuildData')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto p-4">
      <h2 className="text-lg text-poe-gold mb-2">{t('importedBuildXml')}</h2>
      <pre className="bg-poe-bg p-4 rounded text-xs text-poe-text-dim overflow-auto max-h-[calc(100%-3rem)] whitespace-pre-wrap">
        {xml}
      </pre>
    </div>
  );
}
