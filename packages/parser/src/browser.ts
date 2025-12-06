import * as cheerio from 'cheerio';

// Простой HTTP клиент без браузера
async function fetchWithRetry(url: string, retries = 3): Promise<string> {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return await response.text();
    } catch (error) {
      console.error(`Attempt ${i + 1} failed for ${url}:`, error);
      if (i === retries - 1) throw error;
      await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
    }
  }

  throw new Error(`Failed to fetch ${url} after ${retries} retries`);
}

export async function fetchPage(url: string, _waitSelector?: string): Promise<string> {
  return fetchWithRetry(url);
}

export async function closeBrowser(): Promise<void> {
  // Ничего не делаем - браузера нет
}

export async function fetchPageWithPagination(
  url: string,
  _nextButtonSelector: string,
  _itemSelector: string,
  _maxPages: number = 100
): Promise<string[]> {
  // Простая версия - просто возвращаем одну страницу
  const content = await fetchPage(url);
  return [content];
}

// Утилита для парсинга страницы с данными
export async function fetchAndParse(url: string): Promise<cheerio.CheerioAPI> {
  const html = await fetchPage(url);
  return cheerio.load(html);
}
