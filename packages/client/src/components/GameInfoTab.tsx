import { useState, useEffect, useCallback } from 'react';
import { clsx } from 'clsx';
import { useLanguage } from '../i18n/LanguageContext';

type Category = 'gems' | 'items' | 'uniques' | 'classes' | 'modifiers' | 'poe2db';

interface GameDataStats {
  skillGems: number;
  supportGems: number;
  baseItems: number;
  uniqueItems: number;
  modifiers: number;
  passiveNodes: number;
  classes: number;
  ascendancies: number;
}

interface Gem {
  id: string;
  name: string;
  nameRu: string;
  type: string;
  color: string;
  tags: string[];
  requiredLevel: number;
  description?: string;
  iconUrl?: string;
  castTime?: number;
  critChance?: number;
  manaCost?: number;
  damageInfo?: {
    level1Text?: string;
    level20Text?: string;
  };
}

interface BaseItem {
  id: string;
  name: string;
  nameRu: string;
  type: string;
  subType: string;
  requiredLevel: number;
  iconUrl?: string;
}

interface UniqueItem {
  id: string;
  name: string;
  nameRu: string;
  type: string;
  subType: string;
  baseName: string;
  explicitMods: string[];
  flavourText?: string;
  iconUrl?: string;
}

interface CharacterClass {
  id: string;
  name: string;
  nameRu: string;
  baseStr: number;
  baseDex: number;
  baseInt: number;
  ascendancies: string[];
}

interface Ascendancy {
  id: string;
  name: string;
  nameRu: string;
  classId: string;
  description?: string;
}

export function GameInfoTab() {
  const { t, language } = useLanguage();
  const [category, setCategory] = useState<Category>('gems');
  const [stats, setStats] = useState<GameDataStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load stats on mount
  useEffect(() => {
    fetch('/api/gamedata/stats')
      .then(res => res.json())
      .then(data => {
        setStats(data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to load stats:', err);
        setError('Failed to load game data');
        setLoading(false);
      });
  }, []);

  const categories: { id: Category; label: string }[] = [
    { id: 'gems', label: t('skillGems') },
    { id: 'items', label: t('baseItems') },
    { id: 'uniques', label: t('uniqueItems') },
    { id: 'classes', label: t('classesAscendancies') },
    { id: 'modifiers', label: t('modifiers') },
    { id: 'poe2db', label: t('poe2dbData') },
  ];

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-poe-text-dim">{t('loading')}...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-red-500">{error}</div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Stats bar */}
      <div className="bg-poe-bg-light border-b border-poe-border p-3 flex flex-wrap gap-4">
        <StatBadge label={t('skillGems')} value={stats?.skillGems || 0} />
        <StatBadge label={t('supportGems')} value={stats?.supportGems || 0} />
        <StatBadge label={t('baseItems')} value={stats?.baseItems || 0} />
        <StatBadge label={t('uniqueItems')} value={stats?.uniqueItems || 0} />
        <StatBadge label={t('modifiers')} value={stats?.modifiers || 0} />
        <StatBadge label={t('passiveNodes')} value={stats?.passiveNodes || 0} />
        <StatBadge label={t('classes')} value={stats?.classes || 0} />
        <StatBadge label={t('ascendancies')} value={stats?.ascendancies || 0} />
      </div>

      {/* Category tabs */}
      <div className="bg-poe-bg-lighter border-b border-poe-border flex">
        {categories.map(cat => (
          <button
            key={cat.id}
            onClick={() => setCategory(cat.id)}
            className={clsx(
              'px-4 py-2 text-sm transition-colors',
              category === cat.id
                ? 'bg-poe-bg-light text-poe-gold border-b-2 border-poe-gold'
                : 'text-poe-text-dim hover:text-poe-text'
            )}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto">
        {category === 'gems' && <GemsContent language={language} />}
        {category === 'items' && <ItemsContent language={language} />}
        {category === 'uniques' && <UniquesContent language={language} />}
        {category === 'classes' && <ClassesContent language={language} />}
        {category === 'modifiers' && <ModifiersContent language={language} />}
        {category === 'poe2db' && <POE2DBContent />}
      </div>
    </div>
  );
}

function StatBadge({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-poe-text-dim text-xs">{label}:</span>
      <span className="text-poe-gold font-semibold">{value.toLocaleString()}</span>
    </div>
  );
}

// ============================================================================
// Gems Content
// ============================================================================
function GemsContent({ language }: { language: string }) {
  const { t } = useLanguage();
  const [gems, setGems] = useState<Gem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [gemType, setGemType] = useState<'all' | 'skill' | 'support'>('all');

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (gemType !== 'all') params.set('type', gemType);
    if (search) params.set('search', search);
    params.set('limit', '100');

    fetch(`/api/gamedata/gems?${params}`)
      .then(res => res.json())
      .then(data => {
        setGems(data.items || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [search, gemType]);

  return (
    <div className="p-4">
      {/* Filters */}
      <div className="flex gap-4 mb-4">
        <input
          type="text"
          placeholder={t('searchGems')}
          className="input flex-1"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select
          className="input"
          value={gemType}
          onChange={e => setGemType(e.target.value as 'all' | 'skill' | 'support')}
        >
          <option value="all">{t('allGems')}</option>
          <option value="skill">{t('skillGems')}</option>
          <option value="support">{t('supportGems')}</option>
        </select>
      </div>

      {loading ? (
        <div className="text-center text-poe-text-dim py-8">{t('loading')}...</div>
      ) : gems.length === 0 ? (
        <div className="text-center text-poe-text-dim py-8">{t('noResults')}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {gems.map(gem => (
            <div key={gem.id} className="card p-3 hover:border-poe-gold transition-colors">
              <div className="flex items-start gap-3">
                {gem.iconUrl && (
                  <img
                    src={gem.iconUrl}
                    alt={gem.name}
                    className="w-10 h-10 object-contain"
                    onError={e => (e.currentTarget.style.display = 'none')}
                  />
                )}
                <div className="flex-1 min-w-0">
                  <div className={clsx(
                    'font-semibold truncate',
                    gem.color === 'strength' && 'text-red-400',
                    gem.color === 'dexterity' && 'text-green-400',
                    gem.color === 'intelligence' && 'text-blue-400',
                    !gem.color && 'text-poe-gold'
                  )}>
                    {language === 'ru' ? gem.nameRu : gem.name}
                  </div>
                  <div className="text-xs text-poe-text-dim flex flex-wrap gap-x-2">
                    <span>{gem.type === 'skill' ? t('skillGem') : t('supportGem')}</span>
                    <span>Lv {gem.requiredLevel}</span>
                    {gem.castTime && <span>{gem.castTime}s</span>}
                    {gem.critChance && <span>{gem.critChance}% crit</span>}
                    {gem.manaCost && <span>{gem.manaCost} mana</span>}
                  </div>
                  {gem.damageInfo?.level1Text && (
                    <div className="text-xs text-blue-300 mt-1">
                      Lv1: {gem.damageInfo.level1Text.replace(/\[([^\]]+)\]/g, '$1')}
                    </div>
                  )}
                  {gem.damageInfo?.level20Text && (
                    <div className="text-xs text-blue-400">
                      Lv20: {gem.damageInfo.level20Text.replace(/\[([^\]]+)\]/g, '$1')}
                    </div>
                  )}
                  {gem.description && (
                    <div className="text-xs text-poe-text-dim mt-1 line-clamp-2">
                      {gem.description}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Items Content
// ============================================================================
function ItemsContent({ language }: { language: string }) {
  const { t } = useLanguage();
  const [items, setItems] = useState<BaseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [itemType, setItemType] = useState<string>('');

  const itemTypes = [
    { value: '', label: t('allTypes') },
    { value: 'weapon', label: t('weapons') },
    { value: 'armour', label: t('armour') },
    { value: 'accessory', label: t('accessories') },
    { value: 'flask', label: t('flasks') },
    { value: 'jewel', label: t('jewels') },
    { value: 'charm', label: t('charms') },
  ];

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (itemType) params.set('type', itemType);
    if (search) params.set('search', search);
    params.set('limit', '100');

    fetch(`/api/gamedata/items?${params}`)
      .then(res => res.json())
      .then(data => {
        setItems(data.items || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [search, itemType]);

  return (
    <div className="p-4">
      {/* Filters */}
      <div className="flex gap-4 mb-4">
        <input
          type="text"
          placeholder={t('searchItems')}
          className="input flex-1"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select
          className="input"
          value={itemType}
          onChange={e => setItemType(e.target.value)}
        >
          {itemTypes.map(type => (
            <option key={type.value} value={type.value}>{type.label}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="text-center text-poe-text-dim py-8">{t('loading')}...</div>
      ) : items.length === 0 ? (
        <div className="text-center text-poe-text-dim py-8">{t('noResults')}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {items.map(item => (
            <div key={item.id} className="card p-3 hover:border-poe-gold transition-colors">
              <div className="font-semibold text-poe-text truncate">
                {language === 'ru' ? item.nameRu : item.name}
              </div>
              <div className="text-xs text-poe-text-dim">
                {item.type} / {item.subType}
              </div>
              <div className="text-xs text-poe-text-dim mt-1">
                Lv {item.requiredLevel}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Uniques Content
// ============================================================================
function UniquesContent({ language }: { language: string }) {
  const { t } = useLanguage();
  const [items, setItems] = useState<UniqueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    params.set('limit', '100');

    fetch(`/api/gamedata/uniques?${params}`)
      .then(res => res.json())
      .then(data => {
        setItems(data.items || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [search]);

  return (
    <div className="p-4">
      {/* Filters */}
      <div className="mb-4">
        <input
          type="text"
          placeholder={t('searchUniques')}
          className="input w-full md:w-1/2"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="text-center text-poe-text-dim py-8">{t('loading')}...</div>
      ) : items.length === 0 ? (
        <div className="text-center text-poe-text-dim py-8">{t('noResults')}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map(item => (
            <div key={item.id} className="card p-4 hover:border-poe-unique transition-colors border-poe-unique/50">
              <div className="font-semibold text-orange-400">
                {language === 'ru' ? item.nameRu : item.name}
              </div>
              <div className="text-xs text-poe-text-dim mb-2">
                {item.baseName} ({item.type})
              </div>
              {item.explicitMods && item.explicitMods.length > 0 && (
                <div className="text-xs text-blue-400 space-y-0.5">
                  {(typeof item.explicitMods === 'string'
                    ? JSON.parse(item.explicitMods)
                    : item.explicitMods
                  ).slice(0, 5).map((mod: string, idx: number) => (
                    <div key={idx}>{mod}</div>
                  ))}
                </div>
              )}
              {item.flavourText && (
                <div className="text-xs text-orange-300/70 italic mt-2">
                  "{item.flavourText}"
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Classes Content
// ============================================================================
function ClassesContent({ language }: { language: string }) {
  const { t } = useLanguage();
  const [data, setData] = useState<{ classes: CharacterClass[]; ascendancies: Ascendancy[] } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/gamedata/classes')
      .then(res => res.json())
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="text-center text-poe-text-dim py-8">{t('loading')}...</div>;
  }

  if (!data) {
    return <div className="text-center text-poe-text-dim py-8">{t('noResults')}</div>;
  }

  return (
    <div className="p-4">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {data.classes.map(cls => {
          const classAscendancies = data.ascendancies.filter(a => a.classId === cls.id);

          return (
            <div key={cls.id} className="card p-4">
              <h3 className="text-lg font-semibold text-poe-gold mb-2">
                {language === 'ru' ? cls.nameRu : cls.name}
              </h3>
              <div className="text-xs text-poe-text-dim mb-3 flex gap-4">
                <span className="text-red-400">{t('strength')}: {cls.baseStr}</span>
                <span className="text-green-400">{t('dexterity')}: {cls.baseDex}</span>
                <span className="text-blue-400">{t('intelligence')}: {cls.baseInt}</span>
              </div>

              {classAscendancies.length > 0 && (
                <div>
                  <div className="text-xs text-poe-text-dim mb-2">{t('ascendancies')}:</div>
                  <div className="space-y-2">
                    {classAscendancies.map(asc => (
                      <div key={asc.id} className="bg-poe-bg p-2 rounded">
                        <div className="text-sm text-poe-gold">
                          {language === 'ru' ? asc.nameRu : asc.name}
                        </div>
                        {asc.description && (
                          <div className="text-xs text-poe-text-dim mt-1 line-clamp-2">
                            {asc.description}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// Modifiers Content
// ============================================================================
function ModifiersContent({ language: _language }: { language: string }) {
  const { t } = useLanguage();
  const [modifiers, setModifiers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modType, setModType] = useState<string>('');

  const modTypes = [
    { value: '', label: t('allTypes') },
    { value: 'prefix', label: t('prefix') },
    { value: 'suffix', label: t('suffix') },
    { value: 'implicit', label: t('implicit') },
    { value: 'corrupted', label: t('corrupted') },
  ];

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (modType) params.set('type', modType);
    if (search) params.set('search', search);
    params.set('limit', '100');

    fetch(`/api/gamedata/modifiers?${params}`)
      .then(res => res.json())
      .then(data => {
        setModifiers(data.items || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [search, modType]);

  return (
    <div className="p-4">
      {/* Filters */}
      <div className="flex gap-4 mb-4">
        <input
          type="text"
          placeholder={t('searchModifiers')}
          className="input flex-1"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select
          className="input"
          value={modType}
          onChange={e => setModType(e.target.value)}
        >
          {modTypes.map(type => (
            <option key={type.value} value={type.value}>{type.label}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="text-center text-poe-text-dim py-8">{t('loading')}...</div>
      ) : modifiers.length === 0 ? (
        <div className="text-center text-poe-text-dim py-8">{t('noResults')}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {modifiers.map(mod => (
            <div key={mod.id} className="card p-3 hover:border-poe-gold transition-colors">
              <div className="font-semibold text-poe-text truncate">
                {mod.name}
              </div>
              <div className="text-xs text-poe-text-dim flex gap-2 mt-1">
                <span className={clsx(
                  'px-1.5 py-0.5 rounded',
                  mod.type === 'prefix' && 'bg-green-900/50 text-green-400',
                  mod.type === 'suffix' && 'bg-blue-900/50 text-blue-400',
                  mod.type === 'implicit' && 'bg-yellow-900/50 text-yellow-400',
                  mod.type === 'corrupted' && 'bg-red-900/50 text-red-400',
                )}>
                  {mod.type}
                </span>
                <span>T{mod.tier}</span>
                <span>Lv {mod.requiredLevel}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// POE2DB Content - Full POE2DB data browser
// ============================================================================
type POE2DBCategory = 'gems' | 'uniques' | 'passives' | 'base-items' | 'keywords' | 'ascendancy' | 'mods';

interface POE2DBStats {
  generatedAt: string;
  source: string;
  language: string;
  counts: Record<string, number>;
  totalItems: number;
}

interface POE2DBItem {
  url: string;
  name?: string;
  parsedName?: string;
  parsedType?: string;
  rawText?: string;
  tags?: string[];
  modValues?: string[];
  [key: string]: any;
}

function POE2DBContent() {
  const { t } = useLanguage();
  const [stats, setStats] = useState<POE2DBStats | null>(null);
  const [category, setCategory] = useState<POE2DBCategory>('gems');
  const [items, setItems] = useState<POE2DBItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const limit = 50;

  // Load stats
  useEffect(() => {
    fetch('/api/gamedata/poe2db/stats')
      .then(res => res.json())
      .then(data => setStats(data))
      .catch(console.error);
  }, []);

  // Load items for current category
  const loadItems = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    params.set('limit', String(limit));
    params.set('offset', String(offset));

    fetch(`/api/gamedata/poe2db/${category}?${params}`)
      .then(res => res.json())
      .then(data => {
        setItems(data.items || []);
        setTotal(data.total || 0);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [category, search, offset]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  // Reset offset when category or search changes
  useEffect(() => {
    setOffset(0);
  }, [category, search]);

  const categories: { id: POE2DBCategory; label: string; count: number }[] = [
    { id: 'gems', label: t('poe2dbGems'), count: stats?.counts?.gem || 0 },
    { id: 'uniques', label: t('poe2dbUniques'), count: stats?.counts?.unique || 0 },
    { id: 'passives', label: t('poe2dbPassives'), count: stats?.counts?.passive || 0 },
    { id: 'base-items', label: t('poe2dbBaseItems'), count: stats?.counts?.base_item || 0 },
    { id: 'keywords', label: t('poe2dbKeywords'), count: stats?.counts?.keyword || 0 },
    { id: 'ascendancy', label: t('poe2dbAscendancy'), count: stats?.counts?.ascendancy || 0 },
    { id: 'mods', label: t('poe2dbMods'), count: stats?.counts?.mod || 0 },
  ];

  const totalPages = Math.ceil(total / limit);
  const currentPage = Math.floor(offset / limit) + 1;

  return (
    <div className="h-full flex flex-col">
      {/* Stats header */}
      <div className="bg-gradient-to-r from-poe-bg-light to-poe-bg-lighter border-b border-poe-border p-4">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className="text-lg font-semibold text-poe-gold">POE2DB</div>
            <div className="text-sm text-poe-text-dim">
              {t('totalItems')}: <span className="text-poe-gold font-medium">{stats?.totalItems?.toLocaleString() || 0}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {categories.map(cat => (
              <button
                key={cat.id}
                onClick={() => setCategory(cat.id)}
                className={clsx(
                  'px-3 py-1.5 text-xs rounded-full transition-all',
                  category === cat.id
                    ? 'bg-poe-gold text-poe-bg font-medium'
                    : 'bg-poe-bg hover:bg-poe-bg-light text-poe-text-dim hover:text-poe-text border border-poe-border'
                )}
              >
                {cat.label} ({cat.count})
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="p-4 border-b border-poe-border bg-poe-bg-light">
        <input
          type="text"
          placeholder={t('searchPoe2db')}
          className="input w-full"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* Items grid */}
      <div className="flex-1 overflow-auto p-4">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <div className="text-poe-text-dim">{t('loading')}</div>
          </div>
        ) : items.length === 0 ? (
          <div className="flex items-center justify-center h-32">
            <div className="text-poe-text-dim">{t('noResults')}</div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {items.map((item, idx) => (
              <POE2DBItemCard key={item.url || idx} item={item} category={category} />
            ))}
          </div>
        )}
      </div>

      {/* Pagination */}
      {total > limit && (
        <div className="border-t border-poe-border bg-poe-bg-light p-3 flex items-center justify-between">
          <div className="text-sm text-poe-text-dim">
            {offset + 1}-{Math.min(offset + limit, total)} из {total}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setOffset(Math.max(0, offset - limit))}
              disabled={offset === 0}
              className="px-3 py-1 text-sm bg-poe-bg border border-poe-border rounded hover:border-poe-gold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              ←
            </button>
            <span className="px-3 py-1 text-sm text-poe-text-dim">
              {currentPage} / {totalPages}
            </span>
            <button
              onClick={() => setOffset(offset + limit)}
              disabled={offset + limit >= total}
              className="px-3 py-1 text-sm bg-poe-bg border border-poe-border rounded hover:border-poe-gold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// POE2DB Item Card Component
function POE2DBItemCard({ item, category }: { item: POE2DBItem; category: POE2DBCategory }) {
  const [expanded, setExpanded] = useState(false);
  const { t } = useLanguage();

  // Extract the name from parsedName or first line of rawText
  const name = item.parsedName || item.name || item.rawText?.split('\n')[0]?.trim() || 'Unknown';

  // Get color based on category
  const getCategoryColor = () => {
    switch (category) {
      case 'gems': return 'text-blue-400 border-blue-500/30';
      case 'uniques': return 'text-orange-400 border-orange-500/30';
      case 'passives': return 'text-yellow-400 border-yellow-500/30';
      case 'base-items': return 'text-poe-text border-poe-border';
      case 'keywords': return 'text-purple-400 border-purple-500/30';
      case 'ascendancy': return 'text-red-400 border-red-500/30';
      case 'mods': return 'text-green-400 border-green-500/30';
      default: return 'text-poe-text border-poe-border';
    }
  };

  // Parse rawText into lines for display
  const lines = item.rawText?.split('\n').map(l => l.trim()).filter(Boolean) || [];
  const displayLines = expanded ? lines : lines.slice(0, 4);

  return (
    <div
      className={clsx(
        'card p-3 transition-all hover:shadow-lg cursor-pointer',
        getCategoryColor()
      )}
      onClick={() => setExpanded(!expanded)}
    >
      <div className={clsx('font-semibold truncate mb-2', getCategoryColor().split(' ')[0])}>
        {name}
      </div>

      {item.parsedType && (
        <div className="text-xs text-poe-text-dim mb-2">{item.parsedType}</div>
      )}

      {/* Content preview */}
      <div className="text-xs space-y-0.5">
        {displayLines.slice(1).map((line, idx) => (
          <div
            key={idx}
            className={clsx(
              'truncate',
              line.startsWith('+') || line.includes('увелич') ? 'text-blue-300' :
              line.startsWith('-') || line.includes('уменьш') ? 'text-red-300' :
              line.includes('%') ? 'text-green-300' :
              'text-poe-text-dim'
            )}
          >
            {line}
          </div>
        ))}
      </div>

      {/* Tags */}
      {item.tags && item.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {item.tags.slice(0, expanded ? undefined : 3).map((tag, idx) => (
            <span
              key={idx}
              className="px-1.5 py-0.5 text-xs bg-poe-bg rounded text-poe-text-dim"
            >
              {tag}
            </span>
          ))}
          {!expanded && item.tags.length > 3 && (
            <span className="px-1.5 py-0.5 text-xs text-poe-text-dim">
              +{item.tags.length - 3}
            </span>
          )}
        </div>
      )}

      {/* Expand indicator */}
      {lines.length > 4 && (
        <div className="mt-2 text-xs text-poe-gold">
          {expanded ? t('hideDetails') : t('showDetails')} ({lines.length} строк)
        </div>
      )}
    </div>
  );
}
