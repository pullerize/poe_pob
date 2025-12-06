import fsExtra from 'fs-extra';
import * as path from 'path';

const DATA_DIR = path.join(import.meta.dirname, '..', 'data');

export async function saveJson(filename: string, data: unknown): Promise<void> {
  await fsExtra.ensureDir(DATA_DIR);
  const filepath = path.join(DATA_DIR, filename);
  await fsExtra.writeJson(filepath, data, { spaces: 2 });
  console.log(`Saved: ${filepath}`);
}

export async function loadJson<T>(filename: string): Promise<T | null> {
  const filepath = path.join(DATA_DIR, filename);
  if (await fsExtra.pathExists(filepath)) {
    return fsExtra.readJson(filepath);
  }
  return null;
}

export function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function extractIdFromUrl(url: string): string {
  const match = url.match(/\/ru\/([^\/\?#]+)/);
  return match ? match[1] : url;
}

export function cleanText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export function parseNumberRange(text: string): { min: number; max: number } | number {
  const rangeMatch = text.match(/(\d+(?:\.\d+)?)\s*[-–—to]\s*(\d+(?:\.\d+)?)/);
  if (rangeMatch) {
    return {
      min: parseFloat(rangeMatch[1]),
      max: parseFloat(rangeMatch[2]),
    };
  }
  const singleMatch = text.match(/(\d+(?:\.\d+)?)/);
  return singleMatch ? parseFloat(singleMatch[1]) : 0;
}

export function parsePercentage(text: string): number {
  const match = text.match(/(\d+(?:\.\d+)?)\s*%/);
  return match ? parseFloat(match[1]) : 0;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '_')
    .replace(/-+/g, '_');
}

export class ProgressLogger {
  private total: number;
  private current: number = 0;
  private startTime: number;
  private name: string;

  constructor(name: string, total: number) {
    this.name = name;
    this.total = total;
    this.startTime = Date.now();
  }

  increment(message?: string): void {
    this.current++;
    const percent = Math.round((this.current / this.total) * 100);
    const elapsed = ((Date.now() - this.startTime) / 1000).toFixed(1);
    const eta = this.current > 0
      ? (((Date.now() - this.startTime) / this.current) * (this.total - this.current) / 1000).toFixed(0)
      : '?';

    process.stdout.write(
      `\r[${this.name}] ${this.current}/${this.total} (${percent}%) | Elapsed: ${elapsed}s | ETA: ${eta}s${message ? ` | ${message}` : ''}`
    );

    if (this.current === this.total) {
      console.log('\n');
    }
  }

  done(): void {
    const elapsed = ((Date.now() - this.startTime) / 1000).toFixed(1);
    console.log(`\n[${this.name}] Done! Total time: ${elapsed}s`);
  }
}
