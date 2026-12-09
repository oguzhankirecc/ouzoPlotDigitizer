# ouzoPlotDigitizer

Grafik görselinden veri çıkarma — tarayıcıda, kurulumsuz, çevrim dışı da çalışır.
Extract data from chart images — in the browser, nothing to install, works offline.

![Uygulama simgesi](public/icons/icon-192.png)

## Türkçe

Bir grafiğin görselini aç, eksenleri kalibre et, çizgileri elle çiz veya rengine tıklayıp
otomatik çıkar; veriyi panoya kopyala ya da CSV olarak indir.

- Kalibrasyon (doğrusal ve logaritmik eksenler), nokta / doğru / eğri / serbest çizim araçları
- Eklemler, bağımsız noktalar, N ile eşit yay uzunluğunda örnekleme
- Damlalık, snap (çizgi merkezine oturtma), otomatik çıkarma (eğri, ham nokta, işaretçi)
- Proje kaydı (`.ouzoplot.json`), tarayıcıda otomatik kayıt, Türkçe / İngilizce arayüz

Kılavuz: [docs/kullanim-kilavuzu.md](docs/kullanim-kilavuzu.md)

## English

Open a chart image, calibrate the axes, trace the lines by hand or click their colour to extract
them automatically; copy the data to the clipboard or download it as CSV.

User guide: [docs/user-guide.md](docs/user-guide.md)

## Geliştirme / Development

```bash
npm ci
npm run dev        # geliştirme sunucusu / dev server
npm test           # birim testleri / unit tests (Vitest)
npm run lint       # oxlint
npm run build      # tsc + vite build → dist/
node e2e/main-flow.mjs   # uçtan uca betikler (makinede kurulu playwright gerekir) / e2e scripts
```

Belgeler (tasarım, mimari, yol haritası, aşama planları): [docs/](docs/).
Örnek proje ve simgeler betiklerle üretilir: `node scripts/make-example.mjs`, `node scripts/make-icons.mjs`.

## Yayın / Deployment

`.github/workflows/ci.yml` her push ve PR'da lint, tür denetimi, test ve derleme yapar.
`.github/workflows/pages.yml` `main` dalına her push'ta uygulamayı GitHub Pages'e yayınlar
(`BASE=/<depo-adı>/` ile derler). İlk yayından önce bir kez: **Settings → Pages → Source:
GitHub Actions**. GitHub Pages ücretsiz planda yalnız herkese açık depolarda çalışır.

`.github/workflows/ci.yml` lints, type-checks, tests and builds on every push and PR;
`.github/workflows/pages.yml` publishes `main` to GitHub Pages. Once, before the first deploy:
**Settings → Pages → Source: GitHub Actions**.

## Lisans / License

Copyright (C) 2026 oguzhankirecc

Bu program özgür yazılımdır: [GNU Affero Genel Kamu Lisansı](LICENSE) sürüm 3 veya (tercihinize göre)
daha sonraki bir sürümü altında dağıtabilir ve/veya değiştirebilirsiniz. Değiştirilmiş bir sürümü
web üzerinden sunarsanız, kullanıcılarına kaynak kodunu da sunmanız gerekir. Program hiçbir
garanti olmaksızın dağıtılmaktadır.

This program is free software: you can redistribute it and/or modify it under the terms of the
[GNU Affero General Public License](LICENSE) version 3 or (at your option) any later version. If you
offer a modified version over a network, you must also offer its source to its users. It comes
with no warranty.
