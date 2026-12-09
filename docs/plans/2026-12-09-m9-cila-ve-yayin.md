# M9 — Cila ve Yayın (v1.0) Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Uygulama v1.0 olur: çevrim dışı çalışan bir PWA; çok seri ve çok noktayla akıcı; klavye ve ekran okuyucuyla kullanılabilir; beklenmedik hatalarda iş kaybetmez; içinde kısa bir yardım, örnek proje ve kullanım kılavuzu (TR + EN) vardır; GitHub Actions her push'ta test eder ve ana dala gelen her sürümü GitHub Pages'e yayınlar.

**Architecture:** PWA `vite-plugin-pwa` (Workbox `generateSW`) ile: tüm derleme çıktısı (JS, CSS, Worker, simgeler, örnek proje) önbelleğe alınır; yeni sürüm hazır olunca "Yeni sürüm hazır · Yenile" bandı çıkar (otomatik kayıt sayesinde yenilemek iş kaybettirmez). Performans için parçaların spline çoklu çizgisi ve örnekleri **değişmez nesne kimliğiyle** (`WeakMap<Series, WeakMap<Part, …>>`) önbelleğe alınır; noktalar parça başına tek yolda çizilir ve ekran dışındakiler atlanır. Yayın tabanı (`base`) ortam değişkeninden gelir (`BASE=/ouzoPlotDigitizer/`).

**Tech Stack:** M8 yığını + `vite-plugin-pwa` (dev), `axe-core` (dev, yalnız e2e).

**Spec:** `docs/05-yol-haritasi.md` M9; `docs/03-teknik-mimari.md` (çevrim dışı, barındırma, test stratejisi).

## Global Constraints

- **Kabul (yol haritası):** v1.0 — çevrim dışı açılış e2e ile doğrulanır; 20 seri × (5 eğri N=200 + 500 nokta) projede bir kare ≤ 16 ms (birim ölçüm, ön bellekli kare); axe-core taramasında `serious`/`critical` ihlal yok; kılavuz iki dilde; Actions iş akışı `lint + tsc + test + build` yapar.
- **Depo görünürlüğü ve lisans kararı kullanıcınındır.** Bu plan LICENSE dosyası eklemez, depo ayarlarını değiştirmez; Pages yayını için gereken tek elle adım (Settings → Pages → Source: GitHub Actions) README'de yazılıdır.
- Arayüz metinleri yalnız `tr.json` / `en.json`. Proje dosya biçimi değişmez.

## Bu planda verilen kararlar [C]

- **Sürüm:** `package.json` `1.0.0`; derlemede `__APP_VERSION__` olarak gömülür, yardım penceresinde görünür.
- **PWA:** `registerType: 'prompt'`; manifest adı "ouzoPlotDigitizer", kısa ad "ouzoPlot", tema `#1f2430`, 192/512 PNG simgeler (`public/icons/`, favicon'dan üretilir, depoya girer). Güncelleme bandı `role="status"`. Geliştirme sunucusunda SW kapalı.
- **Önbellek kimliği:** `partPolyline` ve `partSamples` sonucu, seri ve parça nesnesi aynı kaldıkça yeniden hesaplanmaz (komutlar saf; değişen her şey yeni nesnedir, eklem/teğet değişikliği seriyi de yeniler).
- **Çizim:** bir parçanın örnek/nokta işaretleri tek `beginPath` + çoklu `arc` + tek `fill`; görünür dikdörtgenin 10 px dışındaki işaretler atlanır.
- **Erişilebilirlik:** `<html lang>` arayüz diliyle eşlenir; tuval `role="img"` + `aria-label` ("Grafik tuvali — …araç"); `:focus-visible` belirgin çerçeve; tüm düğme ve alanların erişilebilir adı; hata bandı `role="alert"`, sonuç/güncelleme `role="status"`.
- **Hata dayanıklılığı:** React hata sınırı — "Beklenmeyen bir hata oldu. Çalışman otomatik kaydedildi; sayfayı yenileyebilirsin." + "Yenile" düğmesi. Worker başlatılamaz/çökerse motor yerel motora düşer (iş durmaz). Otomatik kayıt başarısız olursa (ör. kota) bir kez uyarı: "Otomatik kayıt yapılamadı; projeyi Kaydet ile dosyaya al."
- **Yardım:** üst çubukta "Yardım" (`?` kısayolu, F1 değil): kısa adımlar (1 Görsel aç, 2 Kalibre et, 3 Çiz ya da Otomatik çıkar, 4 Dışa aktar), kısayol tablosu, kılavuz bağlantısı, sürüm. Modal `data-modal`, Esc kapatır.
- **Örnek proje:** boş ekranda "Örnek projeyi aç" düğmesi `public/examples/ornek.ouzoplot.json`'u yükler (kalibre edilmiş, iki seri: bir doğru, bir eğri; görsel içinde). Dosya bir betikle üretilir (`scripts/make-example.mjs`, Playwright ile tuvalde çizer).
- **Kılavuz:** `docs/kullanim-kilavuzu.md` (TR) ve `docs/user-guide.md` (EN); README iki dilli kısa tanıtım + bağlantılar.
- **CI/CD:** `.github/workflows/ci.yml` (her push/PR: `npm ci`, lint, `tsc -b`, test, build); `.github/workflows/pages.yml` (main'e push ve elle: `BASE=/ouzoPlotDigitizer/ npm run build` → `upload-pages-artifact` → `deploy-pages`). Node 22.

## Review Focus

1. Önbellek: bir kontrol taşınınca, eklem kurulunca/ayrılınca, N değişince çizim ve örnekler güncel (eski önbellek görünmez).
2. Çevrim dışı yeniden yüklemede uygulama, Worker ve örnek proje açılır; `BASE` altında varlık yolları doğru.
3. Hata sınırı ve Worker düşüşü işi kaybettirmez; kota hatası sessiz kalmaz.
4. Yardım penceresi klavyeyle açılır/kapanır, kısayollar pencere açıkken çalışmaz.

---

### Task 1: Performans — önbellek ve toplu çizim

**Files:** Modify `src/core/model.ts`, `src/canvas/hitTest.ts`, `src/canvas/seriesView.ts`; Test `src/core/model.test.ts`, `src/canvas/seriesView.test.ts`, `src/canvas/perf.test.ts` (yeni)

- [x] **Step 1: Failing testler** — aynı seri/parça için `partSamples` ve `partPolyline` aynı dizi referansını döndürür; kontrol taşınınca/eklem değişince yeni sonuç; ekran dışı noktalar için `arc` çağrılmaz; noktalar tek `fill`; **perf**: büyük projede ortalama kare ≤ 16 ms.
- [x] **Step 5: Commit** — `perf(canvas): parça örneklerini önbelleğe al, işaretleri toplu çiz`

### Task 2: Hata dayanıklılığı

**Files:** Create `src/ui/ErrorBoundary.tsx`; Modify `src/worker/colorEngine.ts`, `src/state/autosave.ts`, `src/main.tsx`, i18n; Test `ErrorBoundary.test.tsx`, `colorEngine.test.ts`, `autosave.test.ts`

- [x] **Step 1: Failing testler** — çocuk fırlatınca hata metni + "Yenile"; Worker `onerror` → bekleyen istekler yerel motorla yanıtlanır, sonrakiler de; `storage.save` reddedince bir kez `error.autosaveFailed`.
- [x] **Step 5: Commit** — `feat: hata sınırı, Worker yedeği, otomatik kayıt uyarısı`

### Task 3: Erişilebilirlik

**Files:** Modify `CanvasView.tsx`, `AppShell.tsx`, `AppShell.css`, `src/i18n/index.ts`, i18n; Test `AppShell.test.tsx`, `i18n` testleri

- [x] **Step 1: Failing testler** — dil değişince `document.documentElement.lang`; tuval `role="img"` ve araç adını içeren `aria-label`; e2e'de axe taraması (Task 6).
- [x] **Step 5: Commit** — `feat(a11y): tuval etiketi, belge dili, odak çerçevesi`

### Task 4: Yardım penceresi ve örnek proje

**Files:** Create `src/ui/HelpDialog.tsx`, `scripts/make-example.mjs`, `public/examples/ornek.ouzoplot.json`; Modify `AppShell.tsx`, `useShortcuts.ts`, `vite.config.ts` (`__APP_VERSION__`), `package.json` (1.0.0), i18n; Test `HelpDialog.test.tsx`, `AppShell.test.tsx`

- [x] **Step 1: Failing testler** — "Yardım" düğmesi ve `?` pencereyi açar; adımlar, kısayol tablosu, sürüm; Esc kapatır; pencere açıkken araç kısayolları çalışmaz; boş ekranda "Örnek projeyi aç" → `fetch` edilen proje yüklenir, kalibre ve iki seri; fetch hatası → `error.exampleFailed`.
- [x] **Step 5: Commit** — `feat(ui): yardım penceresi ve örnek proje`

### Task 5: PWA

**Files:** Modify `vite.config.ts`, `package.json`, `index.html`, `src/main.tsx`; Create `src/ui/UpdateBanner.tsx`, `public/icons/*.png`, `src/pwa.d.ts`; Test `UpdateBanner.test.tsx`

- [x] **Step 1: Failing testler** — bant `needRefresh` ile görünür, "Yenile" `update()` çağırır, "Sonra" kapatır.
- [x] **Step 2–4:** eklenti; `BASE` ortam değişkeni; build çıktısında `sw.js` ve `manifest.webmanifest`.
- [x] **Step 5: Commit** — `feat(pwa): çevrim dışı çalışma ve güncelleme bandı`

### Task 6: E2E — çevrim dışı, yardım, örnek, axe

**Files:** Create `e2e/release-flow.mjs`; Modify `e2e/harness.mjs` (önizleme sunucusu seçeneği)

- [x] **Step 1:** `BASE=/ouzoPlotDigitizer/` ile build → `vite preview` → sayfa açılır, SW etkin olunca `context.setOffline(true)` + yeniden yükle → uygulama ve örnek proje açılır, Otomatik çıkarma (Worker) çalışır; yardım `?` ile açılır/Esc kapanır; axe-core `serious`/`critical` ihlal yok (boş ekran, görsel yüklü, yardım açık).
- [x] **Step 2:** diğer beş betik OK.
- [x] **Step 3: Commit** — `test(e2e): çevrim dışı, yardım, örnek proje ve erişilebilirlik`

### Task 7: Belgeler ve CI/CD

**Files:** Create `README.md`, `docs/kullanim-kilavuzu.md`, `docs/user-guide.md`, `.github/workflows/ci.yml`, `.github/workflows/pages.yml`; Modify `docs/05-yol-haritasi.md`

- [x] **Step 1:** kılavuzlar (aynı bölümler: kurulum gerektirmez/çevrim dışı, görsel açma, kalibrasyon, araçlar, düzenleme, otomatik çıkarma, snap, dışa aktarma, proje kaydı, kısayollar, sınırlamalar).
- [x] **Step 2:** iş akışları; yerelde aynı komutlar temiz.
- [x] **Step 3:** yol haritasında M9 tamam, v1.0; plan işaretleri. **Commit** — `docs: kılavuz, README ve CI/CD; M9 tamam`

## Bu planın kapsamı dışında

Lisans seçimi ve depo görünürlüğü (kullanıcı kararı); koyu tema; özel alan adı; mağaza (app store) paketleri.
