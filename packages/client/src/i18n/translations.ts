export type Language = 'ru' | 'en';

export const translations = {
  en: {
    // Header
    siteName: 'PoB2 Web',
    newBuild: 'New Build',
    import: 'Import',
    signIn: 'Sign In',

    // Home page
    heroTitle: 'Path of Building 2 Web',
    heroDescription: 'Plan your Path of Exile 2 builds online. Full calculation support, passive tree planner, items, skills, and more.',
    createNewBuild: 'Create New Build',
    importBuild: 'Import Build',

    // Features
    passiveTree: 'Passive Tree',
    passiveTreeDesc: 'Interactive passive skill tree with full node allocation, path finding, and jewel socket support.',
    fullCalculations: 'Full Calculations',
    fullCalculationsDesc: 'Accurate DPS calculations, defence stats, and detailed breakdowns for all your skills.',
    shareBuilds: 'Share Builds',
    shareBuildsDesc: 'Compatible with Path of Building share codes. Import and export builds seamlessly.',

    // Build page
    buildName: 'Build Name',
    level: 'Level',
    save: 'Save',
    share: 'Share',

    // Tabs
    tree: 'Tree',
    skills: 'Skills',
    items: 'Items',
    calcs: 'Calcs',
    config: 'Config',
    notes: 'Notes',

    // Stats
    attributes: 'Attributes',
    strength: 'Strength',
    dexterity: 'Dexterity',
    intelligence: 'Intelligence',
    defence: 'Defence',
    life: 'Life',
    mana: 'Mana',
    energyShield: 'Energy Shield',
    armour: 'Armour',
    evasion: 'Evasion',
    resistances: 'Resistances',
    fire: 'Fire',
    cold: 'Cold',
    lightning: 'Lightning',
    chaos: 'Chaos',
    offence: 'Offence',
    totalDps: 'Total DPS',

    // Passive tree overlay
    allocated: 'Allocated',
    points: 'points',
    zoom: 'Zoom',
    scrollZoom: 'Scroll: zoom',
    dragPan: 'Drag: pan',

    // Node types
    keystone: 'Keystone',
    notable: 'Notable',
    jewelSocket: 'Jewel Socket',

    // Import modal
    importBuildTitle: 'Import Build',
    pobShareCode: 'Path of Building Share Code',
    pastePobCode: 'Paste your PoB share code here...',
    pleaseEnterCode: 'Please enter a share code',
    decoding: 'Decoding...',
    decode: 'Decode',
    cancel: 'Cancel',
    buildInfo: 'Build Info',
    class: 'Class',
    ascendancy: 'Ascendancy',
    passivePoints: 'Passive Points',
    treeVersion: 'Tree Version',

    // Skills tab
    skillGroups: 'Skill Groups',
    noSkillsLoaded: 'No skills loaded. Import a build to see skills.',

    // Items tab
    equipment: 'Equipment',
    noItemsLoaded: 'No items loaded. Import a build to see equipment.',
    equipped: 'Equipped',
    otherItems: 'Other Items',
    andMoreItems: 'and {count} more items',

    // Notes tab
    importedBuildXml: 'Imported Build XML',
    noBuildData: 'No build data loaded',

    // Placeholders
    comingSoon: 'Coming soon...',
    calculations: 'Calculations',
    configuration: 'Configuration',

    // Recent builds
    yourRecentBuilds: 'Your Recent Builds',
    signInToSeeSaved: 'Sign in to see your saved builds',

    // Game Info tab
    gameInfo: 'Game Info',
    skillGems: 'Skill Gems',
    supportGems: 'Support Gems',
    baseItems: 'Base Items',
    uniqueItems: 'Unique Items',
    modifiers: 'Modifiers',
    passiveNodes: 'Passive Nodes',
    classes: 'Classes',
    ascendancies: 'Ascendancies',
    classesAscendancies: 'Classes & Ascendancies',
    loading: 'Loading...',
    searchGems: 'Search gems...',
    allGems: 'All Gems',
    skillGem: 'Skill',
    supportGem: 'Support',
    noResults: 'No results found',
    searchItems: 'Search items...',
    allTypes: 'All Types',
    weapons: 'Weapons',
    accessories: 'Accessories',
    flasks: 'Flasks',
    jewels: 'Jewels',
    charms: 'Charms',
    searchUniques: 'Search uniques...',
    searchModifiers: 'Search modifiers...',
    prefix: 'Prefix',
    suffix: 'Suffix',
    implicit: 'Implicit',
    corrupted: 'Corrupted',
    enchant: 'Enchant',
    tier: 'Tier',
    baseAttributes: 'Base Attributes',
    ascendancyClasses: 'Ascendancy Classes',
    startingNode: 'Starting Node',

    // POE2DB Data section
    poe2dbData: 'POE2DB Data',
    poe2dbGems: 'Gems',
    poe2dbUniques: 'Uniques',
    poe2dbPassives: 'Passives',
    poe2dbBaseItems: 'Base Items',
    poe2dbKeywords: 'Keywords',
    poe2dbAscendancy: 'Ascendancy',
    poe2dbMods: 'Modifiers',
    searchPoe2db: 'Search POE2DB data...',
    totalItems: 'Total Items',
    dataSource: 'Data Source',
    category: 'Category',
    showDetails: 'Show Details',
    hideDetails: 'Hide Details',
    tags: 'Tags',
    requirements: 'Requirements',
    stats: 'Stats',
  },

  ru: {
    // Header
    siteName: 'PoB2 Web',
    newBuild: 'Новый билд',
    import: 'Импорт',
    signIn: 'Войти',

    // Home page
    heroTitle: 'Path of Building 2 Web',
    heroDescription: 'Планируйте билды для Path of Exile 2 онлайн. Полная поддержка расчётов, планировщик древа навыков, предметы, умения и многое другое.',
    createNewBuild: 'Создать билд',
    importBuild: 'Импортировать билд',

    // Features
    passiveTree: 'Древо навыков',
    passiveTreeDesc: 'Интерактивное древо пассивных навыков с полным выделением нодов, поиском пути и поддержкой гнёзд самоцветов.',
    fullCalculations: 'Полные расчёты',
    fullCalculationsDesc: 'Точные расчёты DPS, характеристики защиты и подробная разбивка для всех ваших умений.',
    shareBuilds: 'Делитесь билдами',
    shareBuildsDesc: 'Совместимость с кодами Path of Building. Легко импортируйте и экспортируйте билды.',

    // Build page
    buildName: 'Название билда',
    level: 'Уровень',
    save: 'Сохранить',
    share: 'Поделиться',

    // Tabs
    tree: 'Древо',
    skills: 'Умения',
    items: 'Предметы',
    calcs: 'Расчёты',
    config: 'Настройки',
    notes: 'Заметки',

    // Stats
    attributes: 'Атрибуты',
    strength: 'Сила',
    dexterity: 'Ловкость',
    intelligence: 'Интеллект',
    defence: 'Защита',
    life: 'Здоровье',
    mana: 'Мана',
    energyShield: 'Энергетический щит',
    armour: 'Броня',
    evasion: 'Уклонение',
    resistances: 'Сопротивления',
    fire: 'Огонь',
    cold: 'Холод',
    lightning: 'Молния',
    chaos: 'Хаос',
    offence: 'Атака',
    totalDps: 'Общий DPS',

    // Passive tree overlay
    allocated: 'Выделено',
    points: 'очков',
    zoom: 'Масштаб',
    scrollZoom: 'Колёсико: масштаб',
    dragPan: 'Перетаскивание: панорама',

    // Node types
    keystone: 'Ключевой камень',
    notable: 'Важный навык',
    jewelSocket: 'Гнездо самоцвета',

    // Import modal
    importBuildTitle: 'Импорт билда',
    pobShareCode: 'Код Path of Building',
    pastePobCode: 'Вставьте код PoB сюда...',
    pleaseEnterCode: 'Пожалуйста, введите код',
    decoding: 'Декодирование...',
    decode: 'Декодировать',
    cancel: 'Отмена',
    buildInfo: 'Информация о билде',
    class: 'Класс',
    ascendancy: 'Специализация',
    passivePoints: 'Очков навыков',
    treeVersion: 'Версия древа',

    // Skills tab
    skillGroups: 'Группы умений',
    noSkillsLoaded: 'Умения не загружены. Импортируйте билд, чтобы увидеть умения.',

    // Items tab
    equipment: 'Снаряжение',
    noItemsLoaded: 'Предметы не загружены. Импортируйте билд, чтобы увидеть снаряжение.',
    equipped: 'Надето',
    otherItems: 'Другие предметы',
    andMoreItems: 'и ещё {count} предметов',

    // Notes tab
    importedBuildXml: 'Импортированный XML билда',
    noBuildData: 'Данные билда не загружены',

    // Placeholders
    comingSoon: 'Скоро...',
    calculations: 'Расчёты',
    configuration: 'Настройки',

    // Recent builds
    yourRecentBuilds: 'Ваши недавние билды',
    signInToSeeSaved: 'Войдите, чтобы увидеть сохранённые билды',

    // Game Info tab
    gameInfo: 'Игровые данные',
    skillGems: 'Камни умений',
    supportGems: 'Камни поддержки',
    baseItems: 'Базовые предметы',
    uniqueItems: 'Уникальные предметы',
    modifiers: 'Модификаторы',
    passiveNodes: 'Пассивные ноды',
    classes: 'Классы',
    ascendancies: 'Специализации',
    classesAscendancies: 'Классы и специализации',
    loading: 'Загрузка...',
    searchGems: 'Поиск камней...',
    allGems: 'Все камни',
    skillGem: 'Умение',
    supportGem: 'Поддержка',
    noResults: 'Ничего не найдено',
    searchItems: 'Поиск предметов...',
    allTypes: 'Все типы',
    weapons: 'Оружие',
    accessories: 'Аксессуары',
    flasks: 'Фласки',
    jewels: 'Самоцветы',
    charms: 'Чары',
    searchUniques: 'Поиск уников...',
    searchModifiers: 'Поиск модов...',
    prefix: 'Префикс',
    suffix: 'Суффикс',
    implicit: 'Имплицит',
    corrupted: 'Осквернённый',
    enchant: 'Зачарование',
    tier: 'Тир',
    baseAttributes: 'Базовые атрибуты',
    ascendancyClasses: 'Специализации',
    startingNode: 'Начальная нода',

    // POE2DB Data section
    poe2dbData: 'Данные POE2DB',
    poe2dbGems: 'Камни',
    poe2dbUniques: 'Уникальные',
    poe2dbPassives: 'Пассивки',
    poe2dbBaseItems: 'Базы',
    poe2dbKeywords: 'Ключевые слова',
    poe2dbAscendancy: 'Специализации',
    poe2dbMods: 'Модификаторы',
    searchPoe2db: 'Поиск в POE2DB...',
    totalItems: 'Всего объектов',
    dataSource: 'Источник данных',
    category: 'Категория',
    showDetails: 'Показать детали',
    hideDetails: 'Скрыть детали',
    tags: 'Теги',
    requirements: 'Требования',
    stats: 'Статистика',
  },
} as const;

export type TranslationKey = keyof typeof translations.en;
