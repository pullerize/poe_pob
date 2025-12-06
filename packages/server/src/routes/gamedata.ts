import { Router } from 'express';
import fsExtra from 'fs-extra';
import path from 'path';

const router = Router();

// Path to parser data directory - go up from server package to parser package
const DATA_DIR = path.join(process.cwd(), '../parser/data');
console.log('Game data directory:', DATA_DIR);

// Helper to load JSON file
async function loadJson<T>(filename: string): Promise<T | null> {
  const filepath = path.join(DATA_DIR, filename);
  if (await fsExtra.pathExists(filepath)) {
    return fsExtra.readJson(filepath);
  }
  return null;
}

// GET /api/gamedata/stats - Get database statistics
router.get('/stats', async (_req, res) => {
  try {
    const [skillGems, supportGems, baseItems, uniqueItems, modifiers, passiveTree, classes, ascendancies] = await Promise.all([
      loadJson<any[]>('skill_gems.json'),
      loadJson<any[]>('support_gems.json'),
      loadJson<any[]>('base_items.json'),
      loadJson<any[]>('unique_items.json'),
      loadJson<any[]>('modifiers.json'),
      loadJson<any>('passive_tree.json'),
      loadJson<any[]>('classes.json'),
      loadJson<any[]>('ascendancies.json'),
    ]);

    res.json({
      skillGems: skillGems?.length || 0,
      supportGems: supportGems?.length || 0,
      baseItems: baseItems?.length || 0,
      uniqueItems: uniqueItems?.length || 0,
      modifiers: modifiers?.length || 0,
      passiveNodes: passiveTree?.nodes?.length || 0,
      classes: classes?.length || 0,
      ascendancies: ascendancies?.length || 0,
    });
  } catch (error) {
    console.error('Error loading game data stats:', error);
    res.status(500).json({ error: 'Failed to load game data statistics' });
  }
});

// GET /api/gamedata/gems - Get all skill gems
router.get('/gems', async (req, res) => {
  try {
    const type = req.query.type as string | undefined;
    const search = req.query.search as string | undefined;
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    let gems: any[] = [];

    if (type === 'support') {
      gems = await loadJson<any[]>('support_gems.json') || [];
    } else if (type === 'skill') {
      gems = await loadJson<any[]>('skill_gems.json') || [];
    } else {
      const [skill, support] = await Promise.all([
        loadJson<any[]>('skill_gems.json'),
        loadJson<any[]>('support_gems.json'),
      ]);
      gems = [...(skill || []), ...(support || [])];
    }

    // Filter by search
    if (search) {
      const searchLower = search.toLowerCase();
      gems = gems.filter(gem =>
        gem.name?.toLowerCase().includes(searchLower) ||
        gem.nameRu?.toLowerCase().includes(searchLower)
      );
    }

    const total = gems.length;
    gems = gems.slice(offset, offset + limit);

    res.json({ items: gems, total, limit, offset });
  } catch (error) {
    console.error('Error loading gems:', error);
    res.status(500).json({ error: 'Failed to load gems' });
  }
});

// GET /api/gamedata/items - Get base items
router.get('/items', async (req, res) => {
  try {
    const type = req.query.type as string | undefined;
    const subType = req.query.subType as string | undefined;
    const search = req.query.search as string | undefined;
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    let items = await loadJson<any[]>('base_items.json') || [];

    // Filter by type
    if (type) {
      items = items.filter(item => item.type === type);
    }

    // Filter by subType
    if (subType) {
      items = items.filter(item => item.subType === subType);
    }

    // Filter by search
    if (search) {
      const searchLower = search.toLowerCase();
      items = items.filter(item =>
        item.name?.toLowerCase().includes(searchLower) ||
        item.nameRu?.toLowerCase().includes(searchLower)
      );
    }

    const total = items.length;
    items = items.slice(offset, offset + limit);

    res.json({ items, total, limit, offset });
  } catch (error) {
    console.error('Error loading items:', error);
    res.status(500).json({ error: 'Failed to load items' });
  }
});

// GET /api/gamedata/uniques - Get unique items
router.get('/uniques', async (req, res) => {
  try {
    const type = req.query.type as string | undefined;
    const search = req.query.search as string | undefined;
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    let items = await loadJson<any[]>('unique_items.json') || [];

    // Filter by type
    if (type) {
      items = items.filter(item => item.type === type);
    }

    // Filter by search
    if (search) {
      const searchLower = search.toLowerCase();
      items = items.filter(item =>
        item.name?.toLowerCase().includes(searchLower) ||
        item.nameRu?.toLowerCase().includes(searchLower)
      );
    }

    const total = items.length;
    items = items.slice(offset, offset + limit);

    res.json({ items, total, limit, offset });
  } catch (error) {
    console.error('Error loading unique items:', error);
    res.status(500).json({ error: 'Failed to load unique items' });
  }
});

// GET /api/gamedata/classes - Get character classes and ascendancies
router.get('/classes', async (_req, res) => {
  try {
    const [classes, ascendancies] = await Promise.all([
      loadJson<any[]>('classes.json'),
      loadJson<any[]>('ascendancies.json'),
    ]);

    res.json({ classes: classes || [], ascendancies: ascendancies || [] });
  } catch (error) {
    console.error('Error loading classes:', error);
    res.status(500).json({ error: 'Failed to load classes' });
  }
});

// GET /api/gamedata/modifiers - Get item modifiers
router.get('/modifiers', async (req, res) => {
  try {
    const type = req.query.type as string | undefined;
    const search = req.query.search as string | undefined;
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    let modifiers = await loadJson<any[]>('modifiers.json') || [];

    // Filter by type
    if (type) {
      modifiers = modifiers.filter(mod => mod.type === type);
    }

    // Filter by search
    if (search) {
      const searchLower = search.toLowerCase();
      modifiers = modifiers.filter(mod =>
        mod.name?.toLowerCase().includes(searchLower)
      );
    }

    const total = modifiers.length;
    modifiers = modifiers.slice(offset, offset + limit);

    res.json({ items: modifiers, total, limit, offset });
  } catch (error) {
    console.error('Error loading modifiers:', error);
    res.status(500).json({ error: 'Failed to load modifiers' });
  }
});

// ============================================================================
// POE2DB Data Endpoints
// ============================================================================

const POE2DB_DIR = path.join(DATA_DIR, 'poe2db_complete');
console.log('POE2DB data directory:', POE2DB_DIR);

// GET /api/gamedata/poe2db/stats - Get POE2DB database statistics
router.get('/poe2db/stats', async (_req, res) => {
  try {
    const indexPath = path.join(POE2DB_DIR, '_index.json');
    if (await fsExtra.pathExists(indexPath)) {
      const index = await fsExtra.readJson(indexPath);
      res.json(index);
    } else {
      res.json({ error: 'POE2DB data not found', counts: {}, totalItems: 0 });
    }
  } catch (error) {
    console.error('Error loading POE2DB stats:', error);
    res.status(500).json({ error: 'Failed to load POE2DB statistics' });
  }
});

// Helper to parse POE2DB item name from rawText
function extractName(rawText: string): string {
  if (!rawText) return '';
  // Name is usually the first line
  const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
  return lines[0] || '';
}

// Helper to parse POE2DB item type from rawText
function extractType(rawText: string): string {
  if (!rawText) return '';
  const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
  // Type is usually in the second block (after name)
  if (lines.length > 1) {
    return lines[1] || '';
  }
  return '';
}

// GET /api/gamedata/poe2db/gems - Get POE2DB gems data
router.get('/poe2db/gems', async (req, res): Promise<void> => {
  try {
    const search = (req.query.search as string || '').toLowerCase();
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    const filepath = path.join(POE2DB_DIR, 'cache_gem.json');
    if (!(await fsExtra.pathExists(filepath))) {
      res.json({ items: [], total: 0, limit, offset });
      return;
    }

    let items = await fsExtra.readJson(filepath);

    // Add parsed name field
    items = items.map((item: any) => ({
      ...item,
      parsedName: extractName(item.rawText),
      parsedType: extractType(item.rawText),
    }));

    // Filter by search
    if (search) {
      items = items.filter((item: any) =>
        item.rawText?.toLowerCase().includes(search) ||
        item.parsedName?.toLowerCase().includes(search)
      );
    }

    const total = items.length;
    items = items.slice(offset, offset + limit);

    res.json({ items, total, limit, offset });
  } catch (error) {
    console.error('Error loading POE2DB gems:', error);
    res.status(500).json({ error: 'Failed to load POE2DB gems' });
  }
});

// GET /api/gamedata/poe2db/uniques - Get POE2DB unique items
router.get('/poe2db/uniques', async (req, res): Promise<void> => {
  try {
    const search = (req.query.search as string || '').toLowerCase();
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    const filepath = path.join(POE2DB_DIR, 'cache_unique.json');
    if (!(await fsExtra.pathExists(filepath))) {
      res.json({ items: [], total: 0, limit, offset });
      return;
    }

    let items = await fsExtra.readJson(filepath);

    items = items.map((item: any) => ({
      ...item,
      parsedName: extractName(item.rawText),
      parsedType: extractType(item.rawText),
    }));

    if (search) {
      items = items.filter((item: any) =>
        item.rawText?.toLowerCase().includes(search) ||
        item.parsedName?.toLowerCase().includes(search)
      );
    }

    const total = items.length;
    items = items.slice(offset, offset + limit);

    res.json({ items, total, limit, offset });
  } catch (error) {
    console.error('Error loading POE2DB uniques:', error);
    res.status(500).json({ error: 'Failed to load POE2DB uniques' });
  }
});

// GET /api/gamedata/poe2db/passives - Get POE2DB passive skills
router.get('/poe2db/passives', async (req, res): Promise<void> => {
  try {
    const search = (req.query.search as string || '').toLowerCase();
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    const filepath = path.join(POE2DB_DIR, 'cache_passive.json');
    if (!(await fsExtra.pathExists(filepath))) {
      res.json({ items: [], total: 0, limit, offset });
      return;
    }

    let items = await fsExtra.readJson(filepath);

    items = items.map((item: any) => ({
      ...item,
      parsedName: extractName(item.rawText),
    }));

    if (search) {
      items = items.filter((item: any) =>
        item.rawText?.toLowerCase().includes(search) ||
        item.parsedName?.toLowerCase().includes(search)
      );
    }

    const total = items.length;
    items = items.slice(offset, offset + limit);

    res.json({ items, total, limit, offset });
  } catch (error) {
    console.error('Error loading POE2DB passives:', error);
    res.status(500).json({ error: 'Failed to load POE2DB passives' });
  }
});

// GET /api/gamedata/poe2db/base-items - Get POE2DB base items
router.get('/poe2db/base-items', async (req, res): Promise<void> => {
  try {
    const search = (req.query.search as string || '').toLowerCase();
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    const filepath = path.join(POE2DB_DIR, 'cache_base_item.json');
    if (!(await fsExtra.pathExists(filepath))) {
      res.json({ items: [], total: 0, limit, offset });
      return;
    }

    let items = await fsExtra.readJson(filepath);

    items = items.map((item: any) => ({
      ...item,
      parsedName: extractName(item.rawText),
      parsedType: extractType(item.rawText),
    }));

    if (search) {
      items = items.filter((item: any) =>
        item.rawText?.toLowerCase().includes(search) ||
        item.parsedName?.toLowerCase().includes(search)
      );
    }

    const total = items.length;
    items = items.slice(offset, offset + limit);

    res.json({ items, total, limit, offset });
  } catch (error) {
    console.error('Error loading POE2DB base items:', error);
    res.status(500).json({ error: 'Failed to load POE2DB base items' });
  }
});

// GET /api/gamedata/poe2db/keywords - Get POE2DB keywords
router.get('/poe2db/keywords', async (req, res): Promise<void> => {
  try {
    const search = (req.query.search as string || '').toLowerCase();
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    const filepath = path.join(POE2DB_DIR, 'cache_keyword.json');
    if (!(await fsExtra.pathExists(filepath))) {
      res.json({ items: [], total: 0, limit, offset });
      return;
    }

    let items = await fsExtra.readJson(filepath);

    items = items.map((item: any) => ({
      ...item,
      parsedName: extractName(item.rawText),
    }));

    if (search) {
      items = items.filter((item: any) =>
        item.rawText?.toLowerCase().includes(search) ||
        item.parsedName?.toLowerCase().includes(search)
      );
    }

    const total = items.length;
    items = items.slice(offset, offset + limit);

    res.json({ items, total, limit, offset });
  } catch (error) {
    console.error('Error loading POE2DB keywords:', error);
    res.status(500).json({ error: 'Failed to load POE2DB keywords' });
  }
});

// GET /api/gamedata/poe2db/ascendancy - Get POE2DB ascendancy data
router.get('/poe2db/ascendancy', async (_req, res): Promise<void> => {
  try {
    const filepath = path.join(POE2DB_DIR, 'cache_ascendancy.json');
    if (!(await fsExtra.pathExists(filepath))) {
      res.json({ items: [], total: 0 });
      return;
    }

    let items = await fsExtra.readJson(filepath);

    items = items.map((item: any) => ({
      ...item,
      parsedName: extractName(item.rawText),
    }));

    res.json({ items, total: items.length });
  } catch (error) {
    console.error('Error loading POE2DB ascendancy:', error);
    res.status(500).json({ error: 'Failed to load POE2DB ascendancy' });
  }
});

// GET /api/gamedata/poe2db/mods - Get POE2DB modifiers
router.get('/poe2db/mods', async (req, res): Promise<void> => {
  try {
    const search = (req.query.search as string || '').toLowerCase();
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    const filepath = path.join(POE2DB_DIR, 'cache_mod.json');
    if (!(await fsExtra.pathExists(filepath))) {
      res.json({ items: [], total: 0, limit, offset });
      return;
    }

    let items = await fsExtra.readJson(filepath);

    items = items.map((item: any) => ({
      ...item,
      parsedName: extractName(item.rawText),
    }));

    if (search) {
      items = items.filter((item: any) =>
        item.rawText?.toLowerCase().includes(search) ||
        item.parsedName?.toLowerCase().includes(search)
      );
    }

    const total = items.length;
    items = items.slice(offset, offset + limit);

    res.json({ items, total, limit, offset });
  } catch (error) {
    console.error('Error loading POE2DB mods:', error);
    res.status(500).json({ error: 'Failed to load POE2DB mods' });
  }
});

export const gamedataRouter = router;
