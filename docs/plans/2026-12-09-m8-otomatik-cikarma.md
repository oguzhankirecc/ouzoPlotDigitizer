# M8 — Otomatik Çıkarma Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kullanıcı Otomatik (A) aracında görselde bir çizginin rengine tıklar, gerekirse sürükleyerek bir **arama alanı** dikdörtgeni çizer, modu seçer ve "Çıkar" der. Algılanan çizgiler **eğri modunda** düzenlenebilir spline parçalarına, **ham nokta modunda** çizginin üstünde N noktaya, **işaretçi modunda** her işaretçinin merkezine birer noktaya dönüşür. Renk, tolerans, alan, mod ve N projede saklanır; yeniden çalıştırmak önceki sonucun yerine geçer.

**Architecture:** Algılama çekirdekte saf fonksiyonlardır (`src/core/extract.ts`): alanla kısıtlı eşleşme maskesi → **sütun taraması** (her sütunda eşleşen dikey koşular, koşu merkezleri) → koşuları komşu sütunlarda **doğrusal öngörüyle** zincirlere bağlama (kesik çizgi boşlukları köprülenir, kesişmelerde zincir düz devam eder) → zincirler. Eğri modu zinciri en az kontrol noktalı spline'a oturtur (sapma ≤ 1 px), ham mod zincir boyunca eşit yay uzunluğunda N nokta alır, işaretçi modu 8-bağlantılı bileşenlerin ağırlık merkezlerini alır. Hesap M7 Worker'ında çalışır (yeni `extract` mesajı); sonuç mağazada tek geri alma adımıyla etkin seriye eklenir.

**Tech Stack:** M7 yığını; yeni bağımlılık yok.

**Spec:** `docs/02-ozellikler.md` §9 (iki mod + ham nokta modu, arama alanı, kopuk parçalar, kesişmeler, saklama); `docs/04-arayuz.md` (araç çubuğu "Otomatik çıkarma", kısayol A); yol haritası `docs/05-yol-haritasi.md` M8.

## Global Constraints

- **Kabul:** üretilmiş test grafiklerinde (düz çizgi, kesik çizgi, sinüs eğrisi, scatter) çıkarılan sonucun gerçek veriye **ortalama uzaklığı ≤ 0,5 px**; scatter'da işaretçi sayısı tam, her merkez ≤ 0,5 px.
- Ağır iş Worker'da; eski yanıt yenisinin üstüne yazılmaz. Pikseller yoksa araç çalışmaz, `error.noPixels`.
- Proje dosyası geriye uyumlu: yeni `detect` alanları isteğe bağlı; `FILE_VERSION` değişmez.
- Arayüz metinleri yalnız `tr.json` / `en.json`. `src/core/**` React/DOM'a bağımlı olmaz.

## Bu planda verilen kararlar [C]

- **Model:** `SeriesDetect` genişler: `area?: Rect | null` (görsel px, `{ x, y, width, height }`, görsele kırpılmış, `null`/yok = tüm görsel), `mode?: 'curve' | 'raw' | 'markers'` (yok = `curve`), `n?: number` (ham mod N, `N_MIN…N_MAX` tamsayı, yok = 20), `parts?: string[]` (son çıkarmanın ürettiği parça kimlikleri). `setSeriesDetect` artık bir **yamadır**: verilen alanları mevcut `detect`'e birleştirir, hepsini doğrular; değer aynıysa aynı referans.
- **Araç:** `auto`, kısayol **A**, "Otomatik (A)". Görselde **tık** (≤ 3 px hareket) → damlalık gibi renk seçer (`pickColor`); **sürükle** → arama alanı (`setArea`, sürükleme sırasında kesikli dikdörtgen önizlemesi). Alan dikdörtgeni araç Otomatik iken tuvalde kesikli çizgiyle görünür. Eşleşme vurgusu (M7) Damlalık **ve** Otomatik araçlarında görünür.
- **Kartlar:** Otomatik araçta M7 renk kartı (renk, tolerans, eşleşen piksel) ve altında **Otomatik çıkarma kartı**: mod seçimi (Eğri / Ham noktalar / İşaretçiler), ham modda "Nokta sayısı (N)", alan satırı ("Tüm görsel" veya `G×Y px` + "Alanı temizle"), "Çıkar" düğmesi (renk yokken pasif), sonuç satırı ("{{count}} parça eklendi" / "Bu renkte çizgi bulunamadı"), ipucu "Tıkla: renk seç · Sürükle: arama alanı".
- **Çıkarma sonucu:** tek geri alma adımı. Etkin serinin `detect.parts` içindeki, hâlâ var olan parçalar silinir (eklemleri de), yeni parçalar eklenir, `detect.parts` yeni kimliklere ayarlanır; yeni parçalar seçilir. Hiç parça çıkmazsa model değişmez, "bulunamadı" mesajı. Kilitli/gizli seri ve renk yokluğu M4a/M7 uyarıları.
- **Sütun taraması:** alan içindeki her sütunda eşleşen piksellerin dikey koşuları; aralarında ≤ 1 px boşluk olan koşular birleşir. Koşu merkezi `(başlangıç + bitiş + 1) / 2` (piksel kenarı koordinatı), nokta `(i + 0,5, merkez)`.
- **Zincirleme:** her açık zincirin öngörüsü son iki noktasından doğrusal (`y + eğim`), eğim son 5 noktanın uçlarından. Aday koşu: `|merkez − öngörü| ≤ uzunluk/2 + 3`. Eşleşmeler uzaklık sırasına göre açgözlü dağıtılır, her koşuyu tek zincir alır. **Kesişme:** koşu uzunluğu zincirin son 5 koşu ortalamasının 2 katından ve +2 px'ten uzunsa zincir koşuyu sahiplenmez, öngörüyle **düz devam eder** (öngörü koşunun içindeyse). Eşleşmeyen zincir 12 sütuna kadar bekler (kesik çizgi boşluğu), sonra kapanır. Sahiplenilmeyen koşu yeni zincir başlatır. 10 sütundan kısa zincirler atılır.
- **Eğri modu:** `fitSpline(points)`: `fitControls` (M6, RDP sırası) ile kontrol sayısı 2'den başlayıp, spline'ın zincir noktalarına en büyük uzaklığı ≤ **1 px** olana kadar artar (en çok 40). Her zincir N = 20'li ayrı spline parçası.
- **Ham nokta modu:** her zincir için yay uzunluğunca eşit aralıklı N nokta (uçlar dahil), zincir çoklu çizgisinin üstünde (yumuşatma yok); her zincir ayrı nokta parçası.
- **İşaretçi modu:** maskenin 8-bağlantılı bileşenleri; piksel sayısı ≥ 3 ve sınır kutusunun uzun kenarı ≤ 40 px olanların ağırlık merkezi (piksel merkezleri ortalaması); hepsi tek nokta parçası, x'e göre sıralı. Çizgiler (uzun bileşenler) ve tek piksel gürültüsü atılır.
- **Worker protokolü:** `{ type: 'extract', id, color, tolerance, area, mode, n }` → `{ type: 'extract', id, result: { kind: 'splines' | 'points'; parts: Vec2[][] } | null }`. Motor `extract(opts)` maske kuyruğundan bağımsız kendi "tek uçuşta + en yeni bekler" kuyruğunu kullanır.

## Review Focus

1. Kesişen iki aynı renkli doğru → iki zincir, her biri kendi doğrusunda düz devam eder; kesişmede başka zincire "atlamaz".
2. Kesik çizgi (8 px çizgi, 6 px boşluk) tek parça olarak gelir; alan dışındaki eksen/lejant pikselleri sonuca girmez.
3. Yeniden çıkarma önceki sonucun yerine geçer; kullanıcının elle eklediği parçalar korunur; tek Ctrl+Z hepsini geri alır.
4. Geçersiz `detect` alanları (negatif alan, bilinmeyen mod, N aralık dışı, `parts` dizi değil) proje açılırken reddedilir; eski dosyalar açılır.
5. Boş maske, 1 px'lik görsel, alan görsel dışında → hata fırlamaz, "bulunamadı".

## Dosya yapısı

```
src/
  core/
    extract.ts          maskInArea, columnRuns, traceChains, fitSpline, resampleArc, findMarkers, extract (yeni)
    types.ts            + Rect, ExtractMode, SeriesDetect alanları
    commands.ts         setSeriesDetect yama; + replaceExtracted
    projectFile.ts      + yeni detect alanlarının doğrulaması
  test/raster.ts        kenarı yumuşatılmış çizgi/daire çizen test görsel üreticisi (yeni)
  worker/               colorProtocol.ts + extract; colorEngine.ts + extract()
  state/store.ts        + 'auto' aracı, setArea, setExtractMode, setExtractN, extract, extractResult
  canvas/               CanvasView (otomatik tık/sürükle), seriesView/renderer (alan dikdörtgeni)
  ui/                   AutoCard (yeni), ColorCard, Toolbar, useShortcuts, AppShell
  i18n/tr.json en.json
e2e/auto-flow.mjs       (yeni)
```

---

### Task 1: Çekirdek — maske, sütun taraması, zincirler

**Files:** Create `src/core/extract.ts`, `src/test/raster.ts`; Test `src/core/extract.test.ts`

- [x] **Step 1: Failing testler** — `raster.ts`: `blank(w, h)`, `drawPolyline(img, pts, width, rgb)` (piksel merkezinin çizgiye uzaklığından kenar yumuşatması), `drawDisc(img, c, r, rgb)`. Testler: `maskInArea` alan dışını sıfırlar; `columnRuns` 1 px boşluğu birleştirir; düz çizgi → tek zincir, noktalar merkez hattında; kesik çizgi → tek zincir; iki ayrı çizgi → iki zincir; X kesişmesi → iki zincir, her biri kendi doğrusuna ortalama ≤ 1 px; 10 sütundan kısa leke → zincir yok; boş maske → `[]`.
- [x] **Step 2–4:** kırmızı → uygula → yeşil.
- [x] **Step 5: Commit** — `feat(core): sütun taraması ve çizgi zincirleri`

### Task 2: Çekirdek — eğri oturtma, ham noktalar, işaretçiler, kabul

**Files:** Modify `src/core/extract.ts`; Test `src/core/extract.test.ts`

- [x] **Step 1: Failing testler** — `fitSpline`: düz zincir → 2 kontrol; sinüs → spline'ın zincire en büyük uzaklığı ≤ 1 px, ≤ 40 kontrol. `resampleArc(pts, n)`: n nokta, uçlar aynı, ardışık aralıklar eşit (±%1). `findMarkers`: 12 daire (r = 4) + bir uzun çizgi + tek piksel → 12 merkez, her biri ≤ 0,5 px. `extract(img, opts)`: **kabul** testleri — düz, kesik ve sinüs çizgilerinde eğri modu ve ham modda gerçek eğriye ortalama uzaklık ≤ 0,5 px; işaretçi modunda sayı tam, merkezler ≤ 0,5 px; alan, eksen çizgisini dışarıda bırakır.
- [x] **Step 2–4:** kırmızı → uygula → yeşil.
- [x] **Step 5: Commit** — `feat(core): eğri, ham nokta ve işaretçi çıkarma`

### Task 3: Model — detect alanları ve çıkarma sonucu

**Files:** Modify `src/core/types.ts`, `src/core/commands.ts`, `src/core/projectFile.ts`; Test `commands.test.ts`, `projectFile.test.ts`

- [x] **Step 1: Failing testler** — `setSeriesDetect` yama: renk değişince alan/mod korunur; geçersiz alan (`width ≤ 0`, sonlu değil), mod, N → `RangeError`; aynı değer → aynı referans. `replaceExtracted(p, seriesId, parts)`: `detect.parts`'taki parçaları (ve eklemlerini) siler, yenileri ekler, `detect.parts`'ı günceller; elle eklenmiş parçalar kalır. `parseProject`: yeni alanlar doğrulanır, eski dosya açılır.
- [x] **Step 2–4, Step 5: Commit** — `feat(model): çıkarma ayarları ve sonucu`

### Task 4: Worker — extract mesajı

**Files:** Modify `src/worker/colorProtocol.ts`, `src/worker/colorEngine.ts`, `src/worker/color.worker.ts`; Test `colorEngine.test.ts`

- [x] **Step 1: Failing testler** — yerel motor `extract` sonucu döndürür; Worker motoru: tek uçuş, bekleyen en yeni, aradakiler `null`; maske ve çıkarma kuyrukları birbirini iptal etmez; görsel yoksa `null`.
- [x] **Step 5: Commit** — `feat(worker): otomatik çıkarma isteği`

### Task 5: Mağaza

**Files:** Modify `src/state/store.ts`; Test `src/state/extract.test.ts`

- [x] **Step 1: Failing testler** — `setTool('auto')`; `setArea(a, b)` iki köşeden kırpılmış dikdörtgen, tek geçmiş girdisi, 3 px'ten küçük alan yok sayılır; `clearArea`; `setExtractMode`, `setExtractN` (kırpar); `extract()` eğri modunda kırmızı çizgiden 1 spline parçası ekler ve seçer, tek geçmiş girdisi, `extractResult = { count: 1 }`; ikinci `extract()` önceki parçanın yerine geçer; boş sonuç → `extractResult = { count: 0 }` ve model aynı; renk yok/kilitli/piksel yok → uyarılar.
- [x] **Step 5: Commit** — `feat(state): otomatik çıkarma eylemleri`

### Task 6: Tuval

**Files:** Modify `src/canvas/CanvasView.tsx`, `src/canvas/renderer.ts`, `src/canvas/seriesView.ts`; Test `src/canvas/CanvasAuto.test.tsx`, `renderer.test.ts`

- [x] **Step 1: Failing testler** — Otomatik araçta tık → renk seçilir; sürükle → alan ayarlanır (renk değişmez); vurgu Otomatik araçta da çizilir; `Scene.area` verilince kesikli dikdörtgen (`setLineDash`, `strokeRect`).
- [x] **Step 5: Commit** — `feat(canvas): otomatik araç tık/sürükle ve arama alanı`

### Task 7: Arayüz

**Files:** Create `src/ui/AutoCard.tsx`; Modify `ColorCard.tsx`, `Toolbar.tsx`, `useShortcuts.ts`, `AppShell.tsx`, `AppShell.css`, i18n; Test `src/ui/AutoCard.test.tsx`, `useShortcuts.test.tsx`

i18n anahtarları (TR / EN): `toolbar.auto` Otomatik (A) / Auto (A); `auto.title` Otomatik çıkarma / Auto extraction; `auto.mode` Mod / Mode; `auto.modeCurve` Eğri / Curve; `auto.modeRaw` Ham noktalar / Raw points; `auto.modeMarkers` İşaretçiler / Markers; `auto.n` Nokta sayısı (N) / Number of points (N); `auto.area` Alan / Area; `auto.areaAll` Tüm görsel / Whole image; `auto.areaSize` {{w}}×{{h}} px; `auto.clearArea` Alanı temizle / Clear area; `auto.run` Çıkar / Extract; `auto.added` {{count}} parça eklendi / {{count}} parts added; `auto.none` Bu renkte çizgi bulunamadı / No line of this colour found; `auto.hint` Tıkla: renk seç · Sürükle: arama alanı / Click: pick colour · Drag: search area.

- [x] **Step 1: Failing testler** — "Otomatik (A)" düğmesi ve A kısayolu; kart yalnız Otomatik araçta, renk kartıyla birlikte; mod seçimi kaydedilir; N alanı yalnız ham modda; "Çıkar" renk yokken pasif, tıklanınca parça eklenir ve sonuç metni; alan satırı ve "Alanı temizle"; EN metinleri.
- [x] **Step 5: Commit** — `feat(ui): otomatik çıkarma kartı ve A kısayolu`

### Task 8: Uçtan uca doğrulama ve kabul

**Files:** Create `e2e/auto-flow.mjs`; Modify `e2e/harness.mjs` (kesik çizgi + scatter seçenekleri), `docs/05-yol-haritasi.md`

- [x] **Step 1:** `uploadChart(page, { line, dashed, scatter })`: M7 çizgisine ek olarak `#1c7ed6` kesik çizgi ve `#f08c00` 10 daire (r = 5).
- [x] **Step 2:** `auto-flow.mjs`: kalibre et → A → doğruya tık → Çıkar → kayıttan spline; spline örneklerinin doğruya ortalama uzaklığı ≤ 0,5 px (**kabul**) → ham mod N=15 → 15 nokta, ortalama ≤ 0,5 px → yeni seri, kesik çizgi, eğri modu → tek parça, ortalama ≤ 0,5 px → yeni seri, işaretçi modu → 10 nokta, merkezler ≤ 0,5 px → alan sürükleyip daraltınca daha az işaretçi → Ctrl+Z → EN metinleri; konsolda hata yok.
- [x] **Step 3:** diğer dört betik OK; ekran görüntüleri gözle doğrulanır.
- [x] **Step 4:** `npm test`, `tsc -b`, lint, build temiz.
- [x] **Step 5:** Yol haritasında M8 "tamam". **Commit** — `test(e2e): otomatik çıkarma akışı; M8 tamam`

## Bu planın kapsamı dışında

Fırçayla maske boyama; birden çok hedef renk; dikey (x'in fonksiyonu olmayan) eğrilerin satır taramasıyla izlenmesi; işaretçi şekline göre ayrım; çakışan işaretçilerin ayrılması; kesişmede kol seçiminin elle yönlendirilmesi (kullanıcı alanı daraltır).
