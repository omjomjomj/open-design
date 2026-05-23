import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { writeConfig } from '../src/media-config.js';

let projectRoot: string;

beforeEach(async () => {
  projectRoot = await mkdtemp(path.join(tmpdir(), 'od-media-config-'));
});

afterEach(async () => {
  await rm(projectRoot, { recursive: true, force: true });
});

async function readStoredRaw() {
  const raw = await readFile(path.join(projectRoot, '.od', 'media-config.json'), 'utf8');
  return JSON.parse(raw);
}

describe('writeConfig baseUrl validation', () => {
  it('accepts http and https base URLs, including localhost', async () => {
    await writeConfig(projectRoot, {
      providers: {
        openai: { apiKey: 'sk-test', baseUrl: 'https://api.openai.com/v1' },
        grok: { apiKey: 'xai-test', baseUrl: 'http://localhost:8080/v1' },
      },
    });
    const stored = await readStoredRaw();
    expect(stored.providers.openai.baseUrl).toBe('https://api.openai.com/v1');
    expect(stored.providers.grok.baseUrl).toBe('http://localhost:8080/v1');
  });

  it('rejects non-http(s) schemes', async () => {
    await expect(
      writeConfig(projectRoot, {
        providers: { openai: { apiKey: 'sk-test', baseUrl: 'file:///etc/passwd' } },
      }),
    ).rejects.toThrow(/only http\(s\) is allowed/);
  });

  it('rejects malformed URLs', async () => {
    await expect(
      writeConfig(projectRoot, {
        providers: { openai: { apiKey: 'sk-test', baseUrl: 'not a url' } },
      }),
    ).rejects.toThrow(/not a valid URL/);
  });

  it('surfaces a 400 status on the thrown error', async () => {
    let status: number | undefined;
    try {
      await writeConfig(projectRoot, {
        providers: { openai: { apiKey: 'sk-test', baseUrl: 'javascript:alert(1)' } },
      });
    } catch (err) {
      status = (err as { status?: number }).status;
    }
    expect(status).toBe(400);
  });
});
