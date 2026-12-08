# M3 — Kalibrasyon Arayüzü Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kullanıcı X1, X2, Y1, Y2 noktalarını görsele tıklayarak yerleştirir, değerlerini kartta yazar, her eksen için lineer/log seçer; noktaları sürükleyip ok tuşuyla kaydırır; durum çubuğu imlecin veri koordinatını gösterir.

**Architecture:** Kalibrasyonun yarım hâli (eksik nokta, yazılmakta olan değer) projeye girmez: saf bir **taslak** (`src/core/calibrationDraft.ts`) mağazada tutulur ve taslak geçerli hâle geldiği her an `setCalibration` komutuyla geçmişe işlenir. Geçerli kalibrasyon yine M1'in `createTransform`'u ile hesaplanır. İsabet testi ve işaretçi çizimi saf fonksiyonlardır; React bileşenleri yalnız olayları mağazaya iletir.

**Tech Stack:** M2 yığını; yeni bağımlılık yok.

**Spec:** `docs/02-ozellikler.md` §2, `docs/04-arayuz.md` (araç çubuğu, durum çubuğu, kısayollar, "kalibrasyonsuz çalışma" kararı), `docs/03-teknik-mimari.md` (piksel uzayında saklama), yol haritası `docs/05-yol-haritasi.md` M3.

## Global Constraints

- Geometri görsel piksel uzayında saklanır; veri değerleri her an `createTransform(calibration)` ile türetilir.
- Projeye yalnız **geçerli** kalibrasyon girer (`createTransform` hata atmıyorsa). Geçersiz taslak projeyi değiştirmez.
- Ok tuşu adımı **ekran pikseli**: 1 px, Shift ile 10 px → görselde `adım / scale` piksel.
- Arayüz metinleri yalnız `src/i18n/tr.json` / `en.json` içinde (TR + EN birlikte eklenir).
- Sayı gösterimi arayüz dilinden bağımsızdır (ondalık ayırıcı `.`); giriş `.` ve `,` kabul eder.
- `src/core/**` React/DOM'a bağımlı olmaz.
- Klavye kısayolları odak metin alanındayken (`isTextField`) çalışmaz.

## Bu planda verilen kararlar [C]

- **Araç durumu:** `tool: 'select' | 'calibrate'`. M3'te "Seç" yalnız varsayılan/boş araçtır (M4'te dolar). Kısayollar: `C` kalibrasyon, `V` seç, `Esc` önce noktanın seçimini kaldırır, sonra araçtan çıkar.
- **Görsel yüklenince**, projede kalibrasyon yoksa araç kendiliğinden `calibrate` olur — ilk adım her zaman kalibrasyondur, kart ne yapılacağını söyler.
- **Yerleştirme sırası:** boş yere tıklama sıradaki eksik noktayı koyar: X1 → X2 → Y1 → Y2. Dört nokta da varsa boş yere tıklama yalnız seçimi kaldırır; nokta taşımak sürükleyerek veya ok tuşuyla olur.
- **İşaretçiler yalnız kalibrasyon aracı açıkken çizilir** (diğer araçlarda görseli kirletmesin). X noktaları turuncu `#d9480f`, Y noktaları mavi `#1971c2`; artı (kol 7 px) + çember (yarıçap 6 px), ekran pikselinde sabit boyut; etiket (`X1`…) noktanın sağ üstünde; aynı eksenin iki noktası kesikli çizgiyle bağlanır; seçili nokta kalın çizgi + yarı saydam dolgu. İsabet yarıçapı 8 CSS px.
- **İşleme anı:** yerleştirme, ok tuşu, eksen tipi ve sıfırlama hemen işlenir; sürükleme bırakınca; değer kutusu odaktan çıkınca veya Enter'da. Böylece her geri alma adımı anlamlı bir değişikliktir.
- **Geri al/ileri al** M3'te eklenir (Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z) — kalibrasyon ilk düzenlenebilir veridir. Kalibrasyon aracı açıkken geri alma, taslağı projedeki kalibrasyondan yeniden kurar.
- **Kart** (`CalibrationCard`) tuval alanının sağ üstünde yüzer; yalnız kalibrasyon aracında görünür. İçerik: ipucu satırı, X ekseni (X1, X2 değer kutuları + "yerleşti ●/○", tip seçimi), Y ekseni (aynı), **yalnız ilk sorun** (gürültü olmasın) veya "Kalibrasyon uygulandı ✓", "Sıfırla" ve "Bitti" düğmeleri.
- **Durum çubuğu:** kalibrasyon geçerliyse `x 12.3457 · y 0.5` (6 anlamlı basamak), değilse piksel koordinatı + uyarı renginde "Kalibre değil". Görsel yoksa imleç gösterilmez. Biçim i18n anahtarına taşınır (M2'nin ertelenen iki küçük bulgusu burada kapanır).
- Görselin dışına yerleştirme/sürükleme serbesttir (eksen işaretleri kenarda olabilir).

## Review Focus

1. Değer kutusundayken ok tuşları, Ctrl+Z, `C`/`V`, Esc → kutuya gider; kısayol çalışmaz, kalibrasyon noktası kaymaz.
2. Değer metni `"1,5"`, `" 2 "`, `"1e3"`, `"-0.5"`, `"abc"`, `""`, `"1,2,3"` → sayıya çevrilir ya da kartta "geçerli sayı değil" denir; projeye asla `NaN` girmez.
3. Kalibrasyon aracı açıkken geri al/ileri al → kart değerleri ve işaretçiler projedeki kalibrasyonu izler; eski taslak kalmaz.
4. Log eksende 0/negatif değer veya mevcut 0 değerle lineer→log geçişi → açık mesaj, proje değişmez (önceki geçerli kalibrasyon kalır).
5. Yüksek ve düşük zoom'da ok tuşu → her basış tam 1 (Shift: 10) ekran pikseli; `scale = 0.1`'de görselde 10 px, `scale = 32`'de 1/32 px.

Her biri aşağıda ilgili görevin testlerinde yer alır.

## Dosya yapısı

```
src/
  core/
    calibration.ts        CalibrationError'a `code` (değişir)
    commands.ts           + setCalibration
    calibrationDraft.ts   CalDraft, parseNumber, draftFromCalibration, nextSlot, draftToCalibration (yeni)
  canvas/
    calibrationView.ts    hitCalPoint, drawCalibration (yeni)
    renderer.ts           Scene'e calibration katmanı (değişir)
    CanvasView.tsx        kalibrasyon tıklama/sürükleme (değişir)
  state/store.ts          tool, calDraft, selectedCal, eylemler, undo/redo (değişir)
  ui/
    useShortcuts.ts       C, V, Esc, oklar, Ctrl+Z/Y (yeni)
    CalibrationCard.tsx   (yeni)
    format.ts             formatValue (yeni)
    Toolbar.tsx StatusBar.tsx AppShell.tsx AppShell.css (değişir)
  i18n/tr.json en.json
```

---

### Task 1: Çekirdek — hata kodları, setCalibration, taslak

**Files:**
- Modify: `src/core/calibration.ts`, `src/core/commands.ts`
- Create: `src/core/calibrationDraft.ts`
- Test: `src/core/calibration.test.ts`, `src/core/commands.test.ts`, `src/core/calibrationDraft.test.ts`

**Interfaces:**
- Produces:
  - `type CalibrationErrorCode = 'notFinite' | 'logNonPositive' | 'sameValue' | 'degenerate'`; `CalibrationError` yapıcısı `(code, message)`, `readonly code` ve hangi eksen olduğu için `readonly axis: 'x' | 'y' | null` (degenerate'te `null`).
  - `setCalibration(p: Project, cal: Calibration | null): Project` — `cal` null değilse `createTransform(cal)` ile doğrular (hata atar); aynı kalibrasyonsa (`sameCalibration`) aynı projeyi döndürür.
  - `sameCalibration(a: Calibration | null, b: Calibration | null): boolean` (commands.ts, dışa açık).
  - `calibrationDraft.ts`:
    ```ts
    export type CalSlot = 'x1' | 'x2' | 'y1' | 'y2';
    export const CAL_SLOTS: readonly CalSlot[];          // ['x1','x2','y1','y2']
    export interface CalDraft {
      points: Record<CalSlot, Vec2 | null>;
      values: Record<CalSlot, string>;
      scale: { x: AxisScale; y: AxisScale };
    }
    export type CalIssue =
      | { code: 'missingPoint' | 'missingValue' | 'badNumber'; slot: CalSlot }
      | { code: 'logNonPositive' | 'sameValue'; axis: 'x' | 'y' }
      | { code: 'degenerate' };
    export function emptyDraft(): CalDraft;
    export function draftFromCalibration(cal: Calibration | null): CalDraft; // values: String(v)
    export function nextSlot(d: CalDraft): CalSlot | null;                  // ilk null nokta
    export function parseNumber(text: string): number | null;
    export function draftToCalibration(d: CalDraft): { ok: true; cal: Calibration } | { ok: false; issues: CalIssue[] };
    ```
  - `draftToCalibration` sırası: önce slot sırasıyla `missingPoint`, sonra `missingValue` (boş metin), sonra `badNumber`; bunlar yoksa `createTransform` denenir ve `CalibrationError.code` sorun koduna çevrilir. Sorun listesi bu sırada döner (kart ilkini gösterir).
  - `parseNumber`: baş/son boşluk atılır; boşsa `null`; içinde `.` yoksa tek `,` → `.`; `Number()` sonucu sonlu değilse `null`; `-0` → `0`.

- [ ] **Step 1: Failing testleri yaz**
  - `calibration.test.ts`: mevcut hata testlerine kod: log + 0 → `code 'logNonPositive', axis 'x'`; aynı değerler → `'sameValue'`; paralel eksenler → `'degenerate', axis null`; `NaN` değer → `'notFinite'`.
  - `commands.test.ts`: `setCalibration` geçerli kalibrasyonu yazar; `null` siler; geçersizde `CalibrationError` atar ve projeyi değiştirmez; aynı kalibrasyonla çağrı aynı nesneyi (`toBe`) döndürür.
  - `calibrationDraft.test.ts`:
    - `parseNumber`: `'1,5'→1.5`, `' 2 '→2`, `'1e3'→1000`, `'-0.5'→-0.5`, `'-0'→0`, `'abc'→null`, `''→null`, `'1,2,3'→null`, `'1.000,5'→null`, `'Infinity'→null`.
    - `nextSlot`: boş taslakta `'x1'`; x1,x2 doluyken `'y1'`; hepsi doluyken `null`; x2 silinmişse `'x2'`.
    - `draftToCalibration`: tam ve geçerli taslak → `ok` ve beklenen `Calibration`; eksik Y2 → ilk sorun `{missingPoint, slot 'y2'}`; `'abc'` değer → `badNumber`; log eksende `'0'` → `{logNonPositive, axis}`; X1 = X2 değer → `sameValue`; dört nokta aynı doğruda → `degenerate`.
    - `draftFromCalibration(cal)` → `draftToCalibration` geri aynı kalibrasyonu verir (gidiş-dönüş); `draftFromCalibration(null)` = `emptyDraft()`.

- [ ] **Step 2: Çalıştır, kırmızıyı gör**

Run: `npx vitest run src/core`
Expected: FAIL (`code` tanımsız, `setCalibration`/`calibrationDraft` yok).

- [ ] **Step 3: Uygula** — mevcut üç `throw` yerinde koda geçiş; `makeAxis`'teki sonluluk kontrolü `notFinite`.

- [ ] **Step 4: Çalıştır, yeşili gör**

Run: `npx vitest run src/core`
Expected: PASS; `npm test` tamamı yeşil (projectFile testleri hata *mesajına* bakıyorsa değişmemeli).

- [ ] **Step 5: Commit** — `feat(core): kalibrasyon taslağı ve setCalibration`

---

### Task 2: Mağaza — araç, taslak, geri al/ileri al

**Files:**
- Modify: `src/state/store.ts`
- Test: `src/state/store.test.ts`

**Interfaces:**
- Consumes: Task 1'in tümü; M1 `apply/undo/redo/canUndo/canRedo`.
- Produces — `AppState`'e eklenenler:
  ```ts
  tool: 'select' | 'calibrate';
  calDraft: CalDraft | null;        // tool === 'calibrate' iken dolu, aksi hâlde null
  selectedCal: CalSlot | null;
  setTool(tool: 'select' | 'calibrate'): void;
  placeCalPoint(p: Vec2): void;     // nextSlot'a koyar, onu seçer, işler; nextSlot yoksa selectedCal = null
  moveCalPoint(slot: CalSlot, p: Vec2): void;  // yalnız taslak (sürükleme sırasında)
  nudgeCal(dx: number, dy: number): void;      // seçili noktayı görsel pikselinde kaydırır, işler
  selectCal(slot: CalSlot | null): void;
  setCalValue(slot: CalSlot, text: string): void;  // yalnız taslak
  setCalScale(axis: 'x' | 'y', scale: AxisScale): void; // işler
  resetCal(): void;                 // taslak boşalır, setCalibration(null) işlenir
  commitCal(): void;                // taslak geçerli ve projedekinden farklıysa geçmişe işler
  undo(): void; redo(): void;
  ```
  - `setTool('calibrate')`: `calDraft = draftFromCalibration(present.calibration)`, `selectedCal = null`. Başka araca geçiş: ikisi de `null`.
  - `undo/redo`: geçmiş değişir; `calDraft` doluysa yeni `present.calibration`'dan yeniden kurulur, `selectedCal = null`.
  - `loadImage`: yeni projede kalibrasyon yok → `setTool('calibrate')` eşdeğeri (`calDraft = emptyDraft()`).
  - `setCursor` görsel yokken `cursor`'ı `null` bırakır.

- [ ] **Step 1: Failing testleri yaz**
  - `görsel yüklenince kalibrasyon aracı açılır ve taslak boştur`
  - `dört yerleştirme X1→X2→Y1→Y2 sırasıyla; değerler girilip commitCal ile proje kalibre olur` (değerler `0,10,0,60`, sonra `history.present.calibration` beklenen nesne)
  - `geçersiz taslak projeyi değiştirmez` (log + `'0'` → `commitCal` sonrası `history.present` aynı nesne)
  - `nudgeCal seçili noktayı görsel pikselinde kaydırır ve bir kez işler` — `nudgeCal(10, 0)` → X1.x + 10, `past.length` +1; seçim yokken hiçbir şey olmaz. (Ekran adımı → görsel pikseli çevirisi Task 4'te.)
  - `geri al taslağı projeden yeniden kurar` — Review Focus 3: kalibre et, değeri değiştirip işle, `undo` → `calDraft.values.x2` eski değer.
  - `resetCal kalibrasyonu siler ve geri alınabilir`
  - `araç değişince taslak bırakılır; tekrar açınca projeden kurulur`
  - `görsel yokken setCursor imleci boş bırakır`

- [ ] **Step 2: Çalıştır, kırmızıyı gör** — Run: `npx vitest run src/state` — Expected: FAIL.
- [ ] **Step 3: Uygula.**
- [ ] **Step 4: Çalıştır, yeşili gör** — Run: `npx vitest run src/state` — Expected: PASS; `npm test` yeşil.
- [ ] **Step 5: Commit** — `feat(state): kalibrasyon aracı ve geri al/ileri al`

---

### Task 3: Tuval — işaretçi çizimi, isabet, tıklama/sürükleme

**Files:**
- Create: `src/canvas/calibrationView.ts`; Test: `src/canvas/calibrationView.test.ts`
- Modify: `src/canvas/renderer.ts`, `src/canvas/CanvasView.tsx`; Test: `renderer.test.ts`, `CanvasView.test.tsx`

**Interfaces:**
- Consumes: Task 2 eylemleri; `imageToScreen`, `screenToImage`.
- Produces:
  - `CAL_HIT_RADIUS = 8`, `CAL_COLORS = { x: '#d9480f', y: '#1971c2' }`.
  - `hitCalPoint(draft: CalDraft, v: Viewport, screen: Vec2): CalSlot | null` — yarıçap içindeki en yakın; eşitlikte slot sırası.
  - `drawCalibration(ctx, draft: CalDraft, selected: CalSlot | null, v: Viewport, dpr: number): void` — ekran uzayında (`setTransform(dpr,0,0,dpr,0,0)`).
  - `Scene`'e `calibration: { draft: CalDraft; selected: CalSlot | null } | null`; `drawScene` görselden (ve ızgaradan) sonra çizer.

- [ ] **Step 1: Failing testleri yaz**
  - `calibrationView.test.ts`: 8 px içi isabet / 8.5 px ıska; iki nokta yarıçap içindeyse yakın olan; yerleşmemiş (null) nokta asla isabet etmez; `scale = 4`'te isabet ekran pikseliyle ölçülür.
  - `renderer.test.ts` (sahte bağlam): taslakta yalnız X1 varken `fillText('X1', …)` bir kez çağrılır ve `'X2'` çağrılmaz; X1+X2 varken `setLineDash` boş olmayan dizi ile çağrılır; `calibration: null` iken hiç `fillText` yok.
  - `CanvasView.test.tsx`:
    - `kalibrasyon aracında boş yere tıklama sıradaki noktayı koyar` — `pointerDown`+`pointerUp`; `calDraft.points.x1` = `screenToImage(viewport, tık)`.
    - `noktaya basıp sürükleyince nokta kayar, bırakınca bir kez işlenir` — dört nokta ve değerler hazır, X2'yi 30 px sürükle; sürükleme boyunca geçmiş değişmez, `pointerUp` sonrası `past.length` +1.
    - `Space basılıyken sol tuş nokta koymaz, kaydırır` (mevcut kaydırma önceliği).
    - `seç aracında tıklama nokta koymaz`.

- [ ] **Step 2: Kırmızı** — Run: `npx vitest run src/canvas` — Expected: FAIL.
- [ ] **Step 3: Uygula** — sürüklemede tutma kayması korunur: `nokta = imleçGörsel + (noktaBaşlangıç − tutmaGörsel)` (zıplama yok); işaretçi üstünde imleç `move`, sürüklerken `grabbing`.
- [ ] **Step 4: Yeşil** — Run: `npx vitest run src/canvas` — Expected: PASS; `npm test` yeşil.
- [ ] **Step 5: Commit** — `feat(canvas): kalibrasyon noktalarını çiz, yerleştir, sürükle`

---

### Task 4: Kısayollar

**Files:**
- Create: `src/ui/useShortcuts.ts`; Test: `src/ui/useShortcuts.test.tsx`
- Modify: `src/ui/AppShell.tsx` (hook'u çağırır)

**Interfaces:**
- Consumes: Task 2 eylemleri; `isTextField`, `isControl`.
- Produces: `useShortcuts(): void` — tek `window` `keydown` dinleyicisi:
  - Odak `isTextField` ise hiçbir şey (Review Focus 1). Odak `select` ise oklar da bırakılır.
  - `c`/`C` (Ctrl/Alt/Meta yok) → `setTool('calibrate')`; `v` → `setTool('select')`; görsel yoksa yok sayılır.
  - `Escape` → `selectedCal` varsa `selectCal(null)`, yoksa araç `calibrate` ise `setTool('select')`.
  - Oklar, `calDraft` ve `selectedCal` varken → `nudgeCal(dx / scale, dy / scale)`, adım 1 / Shift 10; `preventDefault`.
  - `Ctrl+Z` → `undo`; `Ctrl+Y` veya `Ctrl+Shift+Z` → `redo`; `preventDefault`.

- [ ] **Step 1: Failing testleri yaz** (`renderApp(<AppShell/>)` ile)
  - `C kalibrasyon, V seç aracını açar`
  - `ok tuşu seçili noktayı ekran pikseli kadar kaydırır` — Review Focus 5: `viewport.scale` 0.1 ve 32 için `ArrowRight` → x farkı `10` ve `1/32`; `Shift+ArrowDown` 32'de → y farkı `10/32`.
  - `değer kutusundayken oklar, C ve Ctrl+Z kısayol olarak çalışmaz` — Review Focus 1: kutuya odaklan, tuşlara bas; `tool`, nokta konumu ve `history` değişmez.
  - `Esc önce seçimi kaldırır, sonra araçtan çıkar`
  - `Ctrl+Z ve Ctrl+Y kalibrasyonu geri alır/yineler`

- [ ] **Step 2: Kırmızı** — Run: `npx vitest run src/ui/useShortcuts.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Uygula.**
- [ ] **Step 4: Yeşil** — aynı komut PASS; `npm test` yeşil.
- [ ] **Step 5: Commit** — `feat(ui): kalibrasyon ve geri alma kısayolları`

---

### Task 5: Kart, araç çubuğu, durum çubuğu + kabul testi

**Files:**
- Create: `src/ui/CalibrationCard.tsx`, `src/ui/format.ts`; Test: `src/ui/CalibrationCard.test.tsx`, `src/ui/format.test.ts`
- Modify: `src/ui/Toolbar.tsx`, `src/ui/StatusBar.tsx`, `src/ui/AppShell.tsx`, `src/ui/AppShell.css`, `src/i18n/tr.json`, `src/i18n/en.json`; Test: `src/ui/AppShell.test.tsx`

**Interfaces:**
- Consumes: Task 1 (`nextSlot`, `draftToCalibration`, `CalIssue`), Task 2 eylemleri.
- Produces: `formatValue(v: number): string` — `String(Number(v.toPrecision(6)))`, `-0` → `'0'`. `CalibrationCard` (`data-testid="cal-card"`), değer kutuları `aria-label` = `t('cal.valueLabel', {slot})`, `inputMode="decimal"`.

i18n anahtarları (TR / EN):

| anahtar | TR | EN |
|---|---|---|
| `toolbar.select` | Seç (V) | Select (V) |
| `toolbar.calibrate` | Kalibrasyon (C) | Calibrate (C) |
| `cal.title` | Kalibrasyon | Calibration |
| `cal.place` | Görselde {{slot}} noktasına tıkla | Click the {{slot}} point on the image |
| `cal.adjust` | Noktaları sürükle veya seçip ok tuşlarıyla kaydır | Drag points, or select and nudge with arrow keys |
| `cal.xAxis` / `cal.yAxis` | X ekseni / Y ekseni | X axis / Y axis |
| `cal.valueLabel` | {{slot}} değeri | {{slot}} value |
| `cal.placed` / `cal.notPlaced` | yerleşti / yerleşmedi | placed / not placed |
| `cal.linear` / `cal.log` | Lineer / Logaritmik | Linear / Logarithmic |
| `cal.applied` | Kalibrasyon uygulandı ✓ | Calibration applied ✓ |
| `cal.reset` / `cal.done` | Sıfırla / Bitti | Reset / Done |
| `cal.issue.missingPoint` | {{slot}} noktası yerleştirilmedi | {{slot}} point not placed |
| `cal.issue.missingValue` | {{slot}} değeri girilmedi | {{slot}} value missing |
| `cal.issue.badNumber` | {{slot}}: geçerli bir sayı değil | {{slot}}: not a valid number |
| `cal.issue.logNonPositive` | {{axis}} ekseni log: değerler 0'dan büyük olmalı | {{axis}} axis is log: values must be greater than 0 |
| `cal.issue.sameValue` | {{axis}} ekseni: iki değer farklı olmalı | {{axis}} axis: the two values must differ |
| `cal.issue.degenerate` | X ve Y eksenleri paralel olamaz | X and Y axes must not be parallel |
| `status.cursorPx` | x {{x}} · y {{y}} px | x {{x}} · y {{y}} px |
| `status.cursorData` | x {{x}} · y {{y}} | x {{x}} · y {{y}} |
| `status.calibrated` | Kalibre ✓ | Calibrated ✓ |

Slot görünen adları `X1`, `X2`, `Y1`, `Y2`; eksen adları `X`, `Y` (çevrilmez).

- [ ] **Step 1: Failing testleri yaz**
  - `format.test.ts`: `formatValue(5)→'5'`, `(1/3)→'0.333333'`, `(31.62277660)→'31.6228'`, `(-0)→'0'`, `(123456789)→'123457000'`.
  - `CalibrationCard.test.tsx`: boş taslakta ipucu "Görselde X1 noktasına tıkla"; değer yazıp odaktan çıkınca işlenir (Enter da); `'abc'` yazınca "X1: geçerli bir sayı değil" (Review Focus 2) ve proje değişmez; X eksenini log yapıp `0` değerle "X ekseni log: …" (Review Focus 4) ve önceki geçerli kalibrasyon yerinde kalır; "Sıfırla" ve "Bitti" çalışır; EN'de başlık "Calibration".
  - `AppShell.test.tsx` — **kabul testi** `bilinen grafikte imleç değeri ±1 piksel doğrulukla`: sahte 1000×800 görsel; `C` gerekmez (otomatik açılır); `imageToScreen` ile hesaplanan ekran noktalarına dört tık: X1 (100,700)=0, X2 (900,700)=10, Y1 (100,700)=0, Y2 (100,100)=60; değerleri yaz, Enter; görsel (500,400)'e karşılık gelen ekran noktasına `pointerMove` → okuma `x 5 · y 30`; ayrıca görsel (500.4, 400.4) için okunan değer beklenen değerden en çok 1 piksellik veri farkı (`10/800`, `60/600`) uzakta. Log ek testi: X log 1→1000, (500,·) → `x 31.6228`.
  - `AppShell.test.tsx`: kalibrasyonsuz durumda okuma `x … px` ve "Kalibre değil"; görsel yokken okuma `—`.

- [ ] **Step 2: Kırmızı** — Run: `npx vitest run src/ui` — Expected: FAIL.
- [ ] **Step 3: Uygula** — araç çubuğunda iki araç düğmesi en solda (`aria-pressed`, görsel yokken devre dışı), ayırıcı, sonra mevcut düğmeler; `StatusBar` `createTransform`'u `useMemo` ile kalibrasyona bağlar; "Kalibre değil" `className="warn"`.
- [ ] **Step 4: Yeşil** — Run: `npm test` — Expected: PASS; `npx tsc -b`, `npx oxlint`, `npm run build` temiz.
- [ ] **Step 5: Commit** — `feat(ui): kalibrasyon kartı ve veri koordinatı`

---

### Task 6: Tarayıcıda doğrulama

- [ ] **Step 1:** `preview_start` (`dev`) ile uygulamayı aç; tuvalde eksenleri ve bilinen tik işaretleri olan bir grafik çizip panoya koyarak yapıştır (ör. X tikleri 0…10 her 80 px, Y tikleri 0…60 her 100 px).
- [ ] **Step 2:** Kalibrasyon kartı kendiliğinden açılır; dört tiki tıkla, değerleri yaz.
  Expected: kart "Kalibrasyon uygulandı ✓"; bilinen bir tikin üzerinde durum çubuğu tik değerini ±1 piksellik veri farkı içinde gösterir; işaretçiler doğru renk ve etiketle görünür (ekran görüntüsü).
- [ ] **Step 3:** Bir noktayı sürükle, ok tuşuyla kaydır, Ctrl+Z ile geri al; EN'e geç.
  Expected: işaretçi ve kart değerleri her adımda tutarlı; metinler İngilizce.
- [ ] **Step 4:** `task-done` ile görev kaydı.

## Bu planın kapsamı dışında

- Kalibrasyon noktalarına **snap** (02 §2) — snap altyapısı M7'de; o zaman kalibrasyon aracına da bağlanır.
- Tek kalibrasyon noktasını silme (Delete) — "Sıfırla" yeterli; M4'ün seçim/silme düzeniyle gelir.
- Kalibrasyondan sonra dönük görseli düzeltme görünümü — dönüşüm zaten eğik eksenleri hesaplar; görsel döndürülmez.
- Dışa aktarmada "kalibre değil" uyarısı — M5.
