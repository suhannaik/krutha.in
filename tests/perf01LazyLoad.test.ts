import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('PERF-01: Lazy Load Offline Disease Scanner Verification', async (t) => {
  await t.test('1. ChatInterface.tsx has no static import of localDiseaseScanner', () => {
    const chatInterfaceSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/ChatInterface.tsx'), 'utf-8');
    assert.strictEqual(
      /^import\s+.*from\s+['"].*localDiseaseScanner['"];?/m.test(chatInterfaceSrc),
      false,
      'ChatInterface.tsx must not contain any static top-level import of localDiseaseScanner'
    );
  });

  await t.test('2. ChatInterface.tsx uses dynamic import at offline scan execution point', () => {
    const chatInterfaceSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/ChatInterface.tsx'), 'utf-8');
    assert.strictEqual(
      chatInterfaceSrc.includes("import('../src/services/localDiseaseScanner')"),
      true,
      'ChatInterface.tsx must dynamically import localDiseaseScanner'
    );
  });

  await t.test('3. Dynamic import resolves classifyDiseaseOffline successfully', async () => {
    const mod = await import('../src/services/localDiseaseScanner');
    assert.strictEqual(typeof mod.classifyDiseaseOffline, 'function');
  });

  await t.test('4. Build assets produce separate localDiseaseScanner chunk', () => {
    const distAssets = fs.readdirSync(path.resolve(process.cwd(), 'dist/assets'));
    const tfChunk = distAssets.find(f => f.startsWith('localDiseaseScanner-') && f.endsWith('.js'));
    const mainChunk = distAssets.find(f => f.startsWith('index-') && f.endsWith('.js'));

    assert.notStrictEqual(tfChunk, undefined, 'A dedicated localDiseaseScanner chunk must exist in dist/assets');
    assert.notStrictEqual(mainChunk, undefined, 'Main index chunk must exist');

    const tfChunkStats = fs.statSync(path.resolve(process.cwd(), `dist/assets/${tfChunk}`));
    const mainChunkStats = fs.statSync(path.resolve(process.cwd(), `dist/assets/${mainChunk}`));

    assert.strictEqual(tfChunkStats.size > 1_000_000, true, 'TensorFlow chunk should contain the ~1.5MB TF runtime');
    assert.strictEqual(mainChunkStats.size < 1_500_000, true, 'Main bundle size must be reduced below 1.5MB raw');
  });

  await t.test('5. PWA precache manifest in dist/sw.js includes the split localDiseaseScanner chunk', () => {
    const swContent = fs.readFileSync(path.resolve(process.cwd(), 'dist/sw.js'), 'utf-8');
    assert.strictEqual(
      /assets\/localDiseaseScanner-[^"']+\.js/.test(swContent),
      true,
      'Service worker precache list must include the split localDiseaseScanner chunk'
    );
  });
});
