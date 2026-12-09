# M5 — Dışa Aktarma, Proje Kaydı ve Otomatik Kayıt Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Kullanıcı sayısallaştırdığı seriyi panoya kopyalar veya CSV indirir; projeyi `.json` olarak kaydedip açar; sekmeyi kapatıp açınca son çalışması geri gelir. Bununla v0.1 yerel olarak kullanılabilir.

**Architecture:** Dışa aktarma ve dosya biçimi çekirdeği M1'den hazır (`formatTable`, `serializeProject`, `parseProject`); M5 onları bağlar. Dışa aktarma ayarları geri alma geçmişinin **dışında**, mağazada ayrı durumdur (Ctrl+Z ayarı geri sarmasın); kaydederken projeye yazılır. Otomatik kayıt, bir `ProjectStorage` arayüzünün arkasındadır (IndexedDB gerçeklemesi + testler için bellek gerçeklemesi); mağazayı dinleyip gecikmeli yazar. Arayüz: üst çubukta Kaydet / Proje aç / Dışa aktar, dışa aktarma penceresi.

**Tech Stack:** M4 yığını; yeni bağımlılık yok (IndexedDB doğrudan, tarayıcı API'si).

**Spec:** `docs/02-ozellikler.md` §10, §11; `docs/04-arayuz.md` (üst çubuk, dil kuralları); `docs/03-teknik-mimari.md` (proje dosyası, test stratejisi); yol haritası `docs/05-yol-haritasi.md` M5.

## Global Constraints

- Dışa aktarma **kalibrasyon olmadan yapılmaz**; pencere uyarı verir, düğmeler pasif.
- Panoya kopyalama sekmeyle ayrılmış (TSV), satır sonu `\r\n`; CSV'de ayırıcı ondalık ayırıcıdan farklıdır (ondalık `,` ise `;`, değilse `,`). CSV indirmesi Excel için UTF-8 BOM (`﻿`) ile başlar; panoya kopyada BOM yok.
- Basamak tamsayı `0–15` (`MAX_DIGITS`); ondalık ayırıcı `.` veya `,`; düzen `wide` veya `long`.
- Proje dosyası görseli içinde taşır (`image.dataUrl`); `FILE_VERSION` sürümü korunur, şema değişmez.
- Geçersiz/yeni sürümlü/görselsiz proje dosyası **mevcut çalışmayı bozmaz**; yalnız hata gösterilir.
- Otomatik kayıt yalnız görsel yüklüyken yazar; geri yükleme tamamlanmadan veya boş durumda mevcut kaydı **ezmez**.
- Arayüz metinleri yalnız `tr.json` / `en.json` içinde; iki dosyanın anahtar kümesi aynı olmalı (testle sabitlenir).
- `src/core/**` React/DOM'a bağımlı olmaz; tarayıcı API'leri (Blob, IndexedDB, panoya) `src/ui` ve `src/storage` içinde kalır.

## Bu planda verilen kararlar [C]

- **Dışa aktarma ayarları** (`decimal`, `digits`, `layout`) mağazada `exportSettings` olarak tutulur, geçmişe girmez; varsayılan `{ decimal: '.', digits: 6, layout: 'wide' }`. Kaydedilen dosyaya `export` alanı olarak yazılır, açılan dosyadan okunur ve otomatik kayda dahildir.
- **Dosya adları:** görsel adının uzantısız hâli + `.csv` / `.ouzoplot.json`; ad boşsa `ouzoplot`.
- **Pencere:** `role="dialog"`, `aria-modal`, `document.body`'ye portal ile çizilir (üst çubuğun renk ve düğme stillerini miras almasın); Esc ve "Kapat" kapatır. İçerik: düzen seçici, ondalık seçici, basamak kutusu, önizleme (`<pre>`, ilk 8 satır + "{{count}} satır"), düğmeler "Panoya kopyala", "CSV indir". Kopyalama başarılıysa düğme metni kısa süre "Kopyalandı ✓" olur.
- **Basamak kutusu** M4a'daki N kutusu kalıbıyla: yalnız tam sayı kabul; geçersiz (`""`, `"abc"`, `"2.5"`, `"-1"`) eskiye döner; `> 15` 15'e çekilir.
- **Ondalık ayırıcı** değişince CSV/TSV yeniden üretilir; arayüz dili ondalık ayırıcıyı etkilemez.
- **Proje aç:** dosya seçici (`accept=".json,application/json"`). Çalışma varsa `confirm.replaceWork`. Okuma/ayrıştırma hatası → `error.badProject`; dosya sürümü yeniyse `error.newerProject`; `image === null` → `error.noProjectImage`; görsel çözülemezse `error.decodeFailed`. Açılan proje geçmişi sıfırlar, ilk seri etkin olur, araç Seç.
- **Otomatik kayıt:** `ProjectStorage { load(): Promise<string | null>; save(text: string): Promise<void>; clear(): Promise<void> }`. IndexedDB'de veritabanı `ouzoplot`, depo `kv`, anahtar `last`. IndexedDB yoksa veya hata verirse tüm işlemler sessizce no-op. Yazma 600 ms gecikmeli (sürükleme sırasında her kare yazılmaz). Açılışta `decoded` yoksa son kayıt yüklenir; bozuksa yok sayılır ve temizlenir.

## Review Focus

1. Dışa aktarılan seri adında ayırıcı, tırnak veya satır sonu (`A;"B"\nC`) → CSV'de tırnaklanır, tablo kaymaz.
2. Ondalık `,` ile CSV → ayırıcı `;`; ondalık `,` ile TSV → sekme; hiçbir yolda ayırıcı = ondalık olmaz, hata fırlamaz.
3. Basamak kutusuna `"abc"`, `""`, `"-1"`, `"2.5"`, `"16"`, `"99999"` → eski değer veya 15; hata yok.
4. Bozuk JSON, başka format, daha yeni sürüm ve görselsiz proje dosyası açılır → hata iletisi, mevcut çalışma ve geçmiş aynen kalır.
5. Otomatik kayıt: açılışta boş durum mevcut kaydı silmez; bozuk kayıt uygulamayı çökertmez; pano reddederse (`writeText` reject) hata iletisi çıkar, uygulama çalışmaya devam eder.

Her biri aşağıda ilgili görevin testlerinde yer alır.

## Dosya yapısı

```
src/
  core/
    export.ts            + exportText, exportFileName
  state/
    store.ts             + exportSettings, setExportSettings, loadProject, currentProject
    autosave.ts          restoreAutosave, startAutosave (yeni)
  storage/
    projectStorage.ts    ProjectStorage, createMemoryStorage, createIdbStorage (yeni)
  ui/
    download.ts          downloadText (yeni)
    ExportDialog.tsx     (yeni)
    FileMenu.tsx         Kaydet / Proje aç / Dışa aktar düğmeleri (yeni)
    AppShell.tsx  AppShell.css
  i18n/tr.json en.json
  main.tsx               otomatik kayıt kablolaması
e2e/
  harness.mjs            ortak sunucu/tarayıcı/yardımcılar (main-flow'dan çıkarılır)
  main-flow.mjs          harness'ı kullanır
  export-flow.mjs        M5 akışı (yeni)
```

---

### Task 1: Çekirdek — hedefe göre metin ve dosya adı

**Files:** Modify `src/core/export.ts`; Test `src/core/export.test.ts`

**Interfaces:**
- Produces: `exportText(p: Project, s: ExportSettings, target: 'clipboard' | 'csv'): string` — `target==='clipboard'` → ayırıcı `'\t'`; `'csv'` → `s.decimal === ',' ? ';' : ','`; `formatTable`'ı `{ layout, decimal, digits, delimiter }` ile çağırır. Kalibrasyon yoksa `ExportError`.
- Produces: `exportFileName(imageName: string | null, ext: 'csv' | 'ouzoplot.json'): string` — görsel adının son uzantısı atılır (`"fig.1.png"` → `"fig.1"`), yol ayırıcıları temizlenir; boş/null → `"ouzoplot"`; sonuç `"<ad>.<ext>"`.

- [x] **Step 1: Failing testler**
  - Kalibreli, tek seri `y = 2x + 1` iki noktalı proje; `exportText(…, {decimal:'.',digits:2,layout:'long'}, 'clipboard')` ilk satır `"series\tx\ty"`; `'csv'` + ondalık `','` → ayırıcı `;` ve sayılar `0,00` biçiminde; `'csv'` + `'.'` → `,` (**Focus 2**).
  - Seri adı `A;"B"\nC` ile `'csv'` + `decimal ','` → ad hücresi `"A;""B""\nC"` (**Focus 1**).
  - Kalibrasyonsuz proje → `ExportError`.
  - `exportFileName('fig.1.png','csv') === 'fig.1.csv'`; `('dir/a.png','ouzoplot.json') === 'a.ouzoplot.json'`; `(null,'csv') === 'ouzoplot.csv'`; `('.png','csv') === 'ouzoplot.csv'`.
- [x] **Step 2:** `npx vitest run src/core/export.test.ts` → FAIL.
- [x] **Step 3: Uygula** — iki fonksiyon `export.ts` içinde.
- [x] **Step 4:** testler yeşil; `npx tsc -b` temiz.
- [x] **Step 5: Commit** — `feat(core): hedefe göre dışa aktarma metni ve dosya adı`

---

### Task 2: Mağaza — dışa aktarma ayarları ve proje yükleme

**Files:** Modify `src/state/store.ts`; Test `src/state/project.test.ts` (yeni)

**Interfaces:**
- Consumes: Task 1 yok; `ExportSettings` (`src/core/types.ts`), `MAX_DIGITS`.
- Produces (AppState):
  - `exportSettings: ExportSettings` — varsayılan `{ decimal: '.', digits: 6, layout: 'wide' }`.
  - `setExportSettings(patch: Partial<ExportSettings>): void` — `digits` tamsayı değilse veya aralık dışıysa `0…15`'e çekilir (tamsayı olmayan/NaN yok sayılır); geçmişe girmez; Ctrl+Z ayarı değiştirmez.
  - `loadProject(project: Project): Promise<void>` — `project.image` yoksa `error = 'error.noProjectImage'` ve hiçbir şey değişmez; görsel `deps.decode` ile çözülemezse `'error.decodeFailed'`; başarıda geçmiş sıfırlanır (`present = project`), `exportSettings = project.export`, görünüm sığdırılır, `tool='select'`, `calDraft=null`, `activeSeriesId = project.series[0]?.id ?? null`, seçim boş, `drawing=null`, `error=null`.
- Produces: `currentProject(s: Pick<AppState,'history'|'exportSettings'>): Project` — `{ ...s.history.present, export: s.exportSettings }`.

- [x] **Step 1: Failing testler** (store + sahte decode, M4 kalıbı)
  - Varsayılan `exportSettings`; `setExportSettings({decimal:','})` yalnız onu değiştirir; `digits: 99999` → 15, `-1` → 0, `2.5` ve `NaN` → değişmez (**Focus 3**); geçmiş uzunluğu aynı ve `undo()` ayarı geri almaz.
  - `loadProject`: iki serili proje yüklenir → `history.present.series` iki, `past` boş, `activeSeriesId` ilk seri, `exportSettings` dosyadan, `tool==='select'`.
  - `loadProject({...image:null})` → `error==='error.noProjectImage'`, önceki `history` referansı aynı (**Focus 4**); decode reddedilirse `'error.decodeFailed'`, geçmiş aynı.
  - `currentProject` `export` alanı `exportSettings`'e eşit ve `serializeProject` → `parseProject` döngüsünden geçer.
- [x] **Step 2–4:** kırmızı → uygula (`loadImage` ile ortak "kur" yardımcısı çıkarılabilir) → yeşil; `tsc -b`, `oxlint` temiz.
- [x] **Step 5: Commit** — `feat(state): dışa aktarma ayarları ve proje yükleme`

---

### Task 3: Kalıcılık — depolama ve otomatik kayıt

**Files:** Create `src/storage/projectStorage.ts`, `src/state/autosave.ts`; Modify `src/main.tsx`; Test `src/state/autosave.test.ts`

**Interfaces:**
- Produces: `interface ProjectStorage { load(): Promise<string | null>; save(text: string): Promise<void>; clear(): Promise<void> }`; `createMemoryStorage(initial?: string | null): ProjectStorage & { value: string | null }`; `createIdbStorage(): ProjectStorage` (yukarıdaki karar: `ouzoplot`/`kv`/`last`; her işlem try/catch, hata → `load` `null` döner, `save`/`clear` sessiz).
- Produces: `restoreAutosave(store: StoreApi<AppState>, storage: ProjectStorage): Promise<boolean>` — `decoded` zaten varsa dokunmaz, `false`. Kayıt yoksa `false`. `parseProject` + `loadProject`; ayrıştırma hatası veya `error` set edilirse kaydı `clear()` eder, hatayı mağazadan siler (`clearError`), `false`.
- Produces: `startAutosave(store: StoreApi<AppState>, storage: ProjectStorage, delayMs = 600): () => void` — `history.present`, `exportSettings` değişince, **`decoded !== null` iken**, `delayMs` sonra `serializeProject(currentProject(state))` yazar; ardışık değişiklikler tek yazma; dönen fonksiyon aboneliği ve bekleyen zamanlayıcıyı iptal eder.

- [x] **Step 1: Failing testler** (`vi.useFakeTimers`, bellek depolama, `createAppStore` + sahte decode)
  - Görsel yokken değişiklik hiçbir şey yazmaz; boş depolamaya açılışta `value === null` kalır (**Focus 5**).
  - Görsel yüklenip seri eklenince `delayMs` dolmadan yazılmaz, dolunca `value` `parseProject`'ten geçer ve seriyi içerir; 10 hızlı değişiklik → tek `save` çağrısı (sayaçlı sarmalayıcıyla).
  - `setExportSettings` da yazdırır; dönen iptal fonksiyonu sonrası yazma olmaz.
  - `restoreAutosave`: önce bir mağazadan kaydedilen metinle yeni mağazada seri ve görsel geri gelir, `true`; `decoded` doluyken `false` ve değişmez; `value: 'bozuk{'` → `false`, `value === null` (temizlendi), `error === null`, çökme yok (**Focus 5**); `image:null` içeren geçerli dosya → `false`, temizlendi.
  - IndexedDB tanımsız ortamda (`jsdom`) `createIdbStorage().load()` → `null`, `save()` hata fırlatmaz.
- [x] **Step 2–3:** kırmızı → uygula. `main.tsx`: `restoreAutosave(...).finally(() => startAutosave(...))` (geri yükleme bitmeden yazma başlamaz).
- [x] **Step 4:** yeşil; `build` temiz.
- [x] **Step 5: Commit** — `feat(state): IndexedDB ile otomatik kayıt ve geri yükleme`

---

### Task 4: Arayüz — Kaydet, Proje aç, Dışa aktar penceresi

**Files:** Create `src/ui/download.ts`, `src/ui/ExportDialog.tsx`, `src/ui/FileMenu.tsx`; Modify `src/ui/AppShell.tsx`, `src/ui/AppShell.css`, `src/i18n/tr.json`, `src/i18n/en.json`; Test `src/ui/ExportDialog.test.tsx`, `src/ui/FileMenu.test.tsx`, `src/i18n/keys.test.ts`

**Interfaces:**
- Produces: `downloadText(filename: string, text: string, mime: string): void` — `Blob` + geçici `<a download>`; testte `URL.createObjectURL` ve `HTMLAnchorElement.prototype.click` sahtelenir.
- Produces: `<FileMenu />` — üst çubukta üç düğme ve gizli proje dosyası girişi (`data-testid="project-input"`). `<ExportDialog onClose />`.
- Consumes: Task 1 `exportText`, `exportFileName`; Task 2 `exportSettings`, `setExportSettings`, `loadProject`, `currentProject`; `parseProject`, `ProjectFileError`, `hasWork`.

i18n anahtarları (TR / EN):

| anahtar | TR | EN |
|---|---|---|
| `file.save` | Kaydet | Save |
| `file.open` | Proje aç | Open project |
| `file.export` | Dışa aktar | Export |
| `export.title` | Dışa aktar | Export |
| `export.layout` | Düzen | Layout |
| `export.layoutWide` | Yan yana sütunlar | Side-by-side columns |
| `export.layoutLong` | Uzun tablo (seri, x, y) | Long table (series, x, y) |
| `export.decimal` | Ondalık ayırıcı | Decimal separator |
| `export.decimalDot` | Nokta (.) | Dot (.) |
| `export.decimalComma` | Virgül (,) | Comma (,) |
| `export.digits` | Basamak | Digits |
| `export.preview` | Önizleme | Preview |
| `export.rows` | {{count}} satır | {{count}} rows |
| `export.copy` | Panoya kopyala | Copy to clipboard |
| `export.copied` | Kopyalandı ✓ | Copied ✓ |
| `export.csv` | CSV indir | Download CSV |
| `export.close` | Kapat | Close |
| `export.needCalibration` | Dışa aktarmak için önce eksenleri kalibre et. | Calibrate the axes before exporting. |
| `export.noData` | Dışa aktarılacak nokta yok. | There are no points to export. |
| `error.badProject` | Proje dosyası geçersiz. | The project file is invalid. |
| `error.newerProject` | Proje daha yeni bir sürümle kaydedilmiş. | The project was saved by a newer version. |
| `error.noProjectImage` | Projede görsel yok. | The project has no image. |
| `error.clipboardFailed` | Panoya kopyalanamadı. | Could not copy to the clipboard. |

- [x] **Step 1: Failing testler**
  - `keys.test.ts`: `tr.json` ve `en.json`'un düzleştirilmiş anahtar kümeleri **aynı**; hiçbir değer boş.
  - `ExportDialog`: kalibresizde `export.needCalibration` görünür, "Panoya kopyala" ve "CSV indir" `disabled`; kalibreli ama noktasız (seri yok) → `export.noData`, pasif.
  - Kalibreli iki noktalı doğru (N=2): önizleme `<pre>` başlık satırını ve iki satırı içerir; düzen `long`'a geçince ilk satır `series\tx\ty` (önizleme TSV); ondalık `,` seçilince önizlemede `,`'li sayılar; basamak `2` → `0.00` biçimi; ayarlar `store.exportSettings`'e yazılır.
  - Basamak kutusu `"abc"`, `""`, `"-1"`, `"2.5"` → kutu eski değere döner; `"99999"` → `15` (**Focus 3**).
  - Kopyala: `navigator.clipboard.writeText` sahte → çağrıldı, argüman `\t` ayraçlı ve BOM'suz; düğme "Kopyalandı ✓" olur. `writeText` reddederse `error === 'error.clipboardFailed'` ve diyalog açık kalır, çökme yok (**Focus 5**).
  - CSV indir: `downloadText` çağrısı — dosya adı `<görsel>.csv`, içerik `﻿` ile başlar; ondalık `,` iken ayırıcı `;` (**Focus 2**).
  - Esc ve "Kapat" diyaloğu kapatır; Esc'in `useShortcuts` ile çakışmaması için diyalog açıkken kısayollar çalışmaz (diyaloğa `data-modal` konur, `useShortcuts` `[role=dialog]` içinde odak varken tuşları yok sayar).
  - `FileMenu`: görsel yokken Kaydet/Dışa aktar pasif, Proje aç aktif. Kaydet → `downloadText` `…ouzoplot.json`, içerik `parseProject`'ten geçer ve `export` alanı güncel ayarlar. Proje aç: geçerli dosya (önceki testte kaydedilen) → seriler yüklenir; çalışma varken `window.confirm` reddedilirse hiçbir şey olmaz; `"bozuk{"`, `{"format":"x"}`, `version: 99` ve `image:null` dosyaları → sırasıyla `error.badProject`, `error.badProject`, `error.newerProject`, `error.noProjectImage`; **her birinde `history` referansı değişmez** (**Focus 4**).
  - EN metinleri.
- [x] **Step 2–4:** kırmızı → uygula → yeşil; `tsc -b`, `oxlint`, `build` temiz. Hata eşlemesi: `ProjectFileError` iletisi `newer version` içeriyorsa `error.newerProject`, değilse `error.badProject`.
- [x] **Step 5: Commit** — `feat(ui): proje kaydet/aç ve dışa aktarma penceresi`

---

### Task 5: Uçtan uca doğrulama ve v0.1 kabulü

**Files:** Create `e2e/harness.mjs`, `e2e/export-flow.mjs`; Modify `e2e/main-flow.mjs`, `docs/05-yol-haritasi.md`, `.gitignore`

- [x] **Step 1:** `main-flow.mjs`'teki sunucu başlatma, tarayıcı açma, sentetik grafik yükleme, `P/click/drag/readout` ve `ok` yardımcılarını `harness.mjs`'e taşı; `main-flow.mjs` onu kullanır ve **hâlâ OK** verir.
- [x] **Step 2:** `export-flow.mjs` (yalnız arayüz üzerinden): kalibre et (M4 ile aynı) → Doğru (N=5, iki uç eksen üstünde) + Eğri (N=20) çiz → "Dışa aktar" → önizleme satır sayısı beklenenle (`1 + 5 + 20`, eklem yok) eşleşir → "Panoya kopyala" (`context.grantPermissions(['clipboard-read','clipboard-write'])`; `navigator.clipboard.readText()` ile doğrula: satır sayısı ve ilk veri satırında iki sayı) → "CSV indir" (`page.waitForEvent('download')`, dosya adı `grafik.csv`, içerik `﻿` ile başlar, iki sütun (tek seri)) → ondalık `,` yap, CSV ayırıcısı `;` → Kapat → "Kaydet" (indirilen `.ouzoplot.json` `parseProject`'e uygun: sayfada değil, betikte `JSON.parse` + `format==='ouzoplot'`) → **sayfayı yenile** → otomatik kayıtla görsel, seri ve kalibrasyon geri gelir (sol panelde "Doğru · N=5", "Eğri · N=20"; durum çubuğunda "Kalibre ✓") → yeni sayfada kaydedilen dosyayı "Proje aç" girişiyle yükle (çalışma varsa `page.on('dialog')` ile kabul) → aynı seriler.
- [x] **Step 3:** `node e2e/main-flow.mjs` ve `node e2e/export-flow.mjs` ikisi de `OK`; ekran görüntüleri `e2e/out/` altında (dışa aktarma penceresi dahil) gözle doğrulanır; dil EN'e alınınca pencere metinleri İngilizce.
- [x] **Step 4:** `npm test`, `npx tsc -b`, `npm run lint`, `npm run build` temiz.
- [x] **Step 5:** Yol haritasında M5 "tamam", durum satırına "v0.1 hazır". **Commit** — `test(e2e): M5 dışa aktarma ve kayıt akışı; v0.1`

## Bu planın kapsamı dışında

Serbest çizim (M6), snap ve renk algılama (M7), otomatik çıkarma (M8), cila ve yayın (M9: GitHub Pages, koyu tema, erişilebilirlik taraması). Birden çok proje saklama ve bulut eşitleme hiçbir aşamada yok.
