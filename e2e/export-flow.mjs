// M5 akış testi: dışa aktarma, proje kaydı, otomatik kayıt ve proje açma — yalnız arayüz üzerinden.
// Çalıştır: node e2e/export-flow.mjs   (makinede kurulu `playwright` gerekir)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { canvasTools, ok, openPage, out, run, uploadChart } from './harness.mjs';

await run(async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const { page, errors } = await openPage(context);
  await uploadChart(page);
  const { click, tool, shot, calibrate } = await canvasTools(page);
  await calibrate();

  // ── Doğru (N=5) ve eğri (N=20) ──
  const setN = async n => {
    const box = page.getByLabel('Nokta sayısı (N)');
    await box.fill(String(n));
    await box.press('Enter');
  };
  await tool('Doğru (L)');
  await click(200, 600); await click(450, 600);
  await setN(5);
  await tool('Eğri (S)');
  for (const [x, y] of [[500, 500], [600, 300], [700, 400], [800, 250]]) await click(x, y);
  await page.keyboard.press('Enter');
  await setN(20);

  // ── Dışa aktarma penceresi ──
  await page.getByRole('button', { name: 'Dışa aktar' }).click();
  const dialog = page.getByRole('dialog', { name: 'Dışa aktar' });
  ok('pencere açıldı, önizleme 26 satır (başlık + 5 + 20)', (await dialog.textContent()).includes('26 satır'));
  await shot('6-disa-aktar');

  await dialog.getByRole('button', { name: 'Panoya kopyala' }).click();
  await page.getByRole('button', { name: 'Kopyalandı ✓' }).waitFor();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  const clipLines = clip.split('\r\n');
  ok('pano: 26 satır, sekmeli', clipLines.length === 26 && clipLines[0].split('\t').length === 2, clipLines.length);
  ok('pano: veri satırında iki sayı', clipLines[1].split('\t').every(c => /^-?\d+\.\d{6}$/.test(c)), clipLines[1]);

  const csv = async () => {
    const [dl] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: 'CSV indir' }).click()]);
    const path = join(out, 'export.csv');
    await dl.saveAs(path);
    return { name: dl.suggestedFilename(), text: readFileSync(path, 'utf8') };
  };
  const dot = await csv();
  ok('CSV adı ve BOM', dot.name === 'grafik.csv' && dot.text.startsWith('﻿'), dot.name);
  ok('CSV (nokta): virgül ayırıcı, 2 sütun', dot.text.split('\r\n')[1].split(',').length === 2, dot.text.split('\r\n')[1]);

  await dialog.getByLabel('Ondalık ayırıcı').selectOption(',');
  const comma = await csv();
  const row = comma.text.split('\r\n')[1];
  ok('CSV (virgül): ayırıcı ; ve ondalık ,', row.split(';').length === 2 && row.split(';').every(c => /^-?\d+,\d{6}$/.test(c)), row);
  await dialog.getByLabel('Basamak').fill('99999');
  await dialog.getByLabel('Basamak').press('Enter');
  ok('basamak 15\'e çekildi', (await dialog.getByLabel('Basamak').inputValue()) === '15');
  await dialog.getByLabel('Basamak').fill('3');
  await dialog.getByLabel('Basamak').press('Enter');
  await dialog.getByRole('button', { name: 'Kapat' }).click();
  ok('pencere kapandı', (await page.getByRole('dialog').count()) === 0);

  // ── Proje kaydı ──
  const [saved] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Kaydet' }).click()]);
  const projectPath = join(out, 'project.ouzoplot.json');
  await saved.saveAs(projectPath);
  const project = JSON.parse(readFileSync(projectPath, 'utf8'));
  ok('proje dosyası: ad ve biçim', saved.suggestedFilename() === 'grafik.ouzoplot.json' && project.format === 'ouzoplot');
  ok('proje dosyası: 1 seri 2 parça, kalibre, ayarlar', project.series.length === 1 && project.series[0].parts.length === 2
    && project.calibration !== null && project.export.decimal === ',' && project.export.digits === 3 && project.image?.dataUrl.startsWith('data:image/png'));

  // ── Otomatik kayıt: yenile → çalışma geri gelir ──
  await page.waitForTimeout(1500);
  await page.reload();
  await page.getByText('Doğru · N=5').waitFor({ timeout: 10000 });
  ok('yenileme sonrası seriler geri geldi', (await page.getByText('Eğri · N=20').count()) === 1);
  ok('yenileme sonrası kalibre', (await page.getByText('Kalibre ✓').count()) === 1);
  ok('yenileme sonrası ayarlar', await page.getByRole('button', { name: 'Dışa aktar' }).isEnabled());
  await page.getByRole('button', { name: 'Dışa aktar' }).click();
  ok('ayarlar saklandı (virgül, 3 basamak)', (await page.getByLabel('Ondalık ayırıcı').inputValue()) === ',' && (await page.getByLabel('Basamak').inputValue()) === '3');
  await page.getByRole('button', { name: 'Kapat', exact: true }).click();

  // ── Proje aç: temiz bağlamda (kayıt yok) dosyadan ──
  const fresh = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const second = await openPage(fresh);
  ok('temiz bağlam boş açılır', (await second.page.getByText('Henüz seri yok').count()) === 1);
  await second.page.getByTestId('project-input').setInputFiles(projectPath);
  await second.page.getByText('Doğru · N=5').waitFor({ timeout: 10000 });
  ok('dosyadan açılan proje: seriler', (await second.page.getByText('Eğri · N=20').count()) === 1);

  // ── Bozuk dosya: uyarı, çalışma bozulmaz ──
  await second.page.getByTestId('project-input').setInputFiles({ name: 'bozuk.json', mimeType: 'application/json', buffer: Buffer.from('bozuk{') });
  ok('bozuk dosya uyarı verir', await second.page.getByRole('alert').getByText('Proje dosyası geçersiz.').isVisible());
  ok('bozuk dosya çalışmayı bozmadı', (await second.page.getByText('Eğri · N=20').count()) === 1);

  // ── İngilizce ──
  await second.page.getByRole('button', { name: 'English' }).click();
  await second.page.getByRole('button', { name: 'Export' }).click();
  ok('EN: pencere metinleri', await second.page.getByRole('button', { name: 'Copy to clipboard' }).isVisible()
    && await second.page.getByRole('button', { name: 'Download CSV' }).isVisible());
  await second.page.screenshot({ path: join(out, '7-export-en.png') });

  ok('konsolda hata yok', errors.length === 0 && second.errors.length === 0, [...errors, ...second.errors].join('\n'));
});
