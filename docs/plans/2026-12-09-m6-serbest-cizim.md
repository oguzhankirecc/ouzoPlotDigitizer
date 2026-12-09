# M6 — Serbest Çizim ve Yumuşatma Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Kullanıcı Serbest aracıyla (F) fareyi basılı tutup bir eğriyi elle çizer; çizim, "yumuşatma" kaydırıcısının belirlediği sayıda kontrol noktasıyla normal bir eğri (spline) parçasına dönüşür ve eğri aracının her imkânıyla düzenlenir.

**Architecture:** Ham fare izi arayüz durumudur (geçmişe girmez). Bırakınca iz, çekirdekteki saf `fitControls` ile istenen sayıda kontrol noktasına indirgenir (Ramer–Douglas–Peucker sıralaması: her adımda izden en sapan nokta eklenir) ve `splineOf` ile tek geçmiş girdisi olarak seriye eklenir. Kaydırıcı hem sonraki çizimlerin hem de **henüz dokunulmamış son çizimin** kontrol sayısını belirler; son çizim yeniden uydurulurken geçmişe yeni girdi eklenmez.

**Tech Stack:** M5 yığını; yeni bağımlılık yok.

**Spec:** `docs/02-ozellikler.md` §3 ("serbest çizim + yumuşatma", "yumuşatma kaydırıcısı kontrol noktası sayısını belirler"); `docs/04-arayuz.md` (araç çubuğu, kısayol F); yol haritası `docs/05-yol-haritasi.md` M6.

## Global Constraints

- Sonuç **normal bir spline parçasıdır** (`splineOf`, N=20); eklem, N, bağımsız yapma, sıralama, kontrol ekleme/silme aynen çalışır.
- Etkin seri kilitli veya gizliyse çizim yapılmaz (`error.seriesLocked` / `error.seriesHidden`); seri yoksa "Seri 1" çizimle **aynı geri alma adımında** oluşur (M4a kuralı).
- Geometri görsel piksel uzayında; eşikler ekran (CSS) pikseli ve `/ scale` ile çevrilir.
- Arayüz metinleri yalnız `tr.json` / `en.json` içinde (TR + EN birlikte, anahtar kümeleri aynı).
- `src/core/**` React/DOM'a bağımlı olmaz.
- Kısayollar odak metin alanındayken ve modal açıkken çalışmaz.

## Bu planda verilen kararlar [C]

- **Araç:** `freehand`, kısayol **F**, araç çubuğunda "Serbest (F)" / "Freehand (F)" (Eğri'den sonra). Araç değişince veya Esc'te sürmekte olan çizim iptal olur.
- **İz toplama:** basılı tutup sürüklerken, önceki noktadan en az **2 ekran px** uzaktaki noktalar eklenir. Bırakınca iz toplam uzunluğu **5 ekran px'ten** kısaysa (tık, titreme) parça oluşmaz.
- **Kontrol sayısı:** `controlCountFor(smoothing) = round(40 − 37 · smoothing / 100)`, `smoothing ∈ [0, 100]` (tamsayıya yuvarlanıp sınırlanır) → 0 = 40 nokta (ham), 100 = 3 nokta. Varsayılan **75** (12 nokta). Sayı bir **üst sınırdır**: iz zaten daha az gerektiriyorsa (ör. düz çizgi → 2) daha az nokta üretilir.
- **Uydurma:** `fitControls(stroke, count)` — uçlar her zaman korunur, sıra korunur, kontrol noktaları izin gerçek noktalarıdır, ardışık yinelenen noktalar atılır. İzde 2'den az ayrık nokta varsa boş döner.
- **Son çizimi yeniden uydurma:** Kaydırıcı oynarken, **son serbest çizimden beri proje değişmediyse** (`history.present` aynı) o parçanın kontrolleri yeni sayıyla yeniden hesaplanır; geçmişe girdi eklenmez (çizimin tek girdisi kalır). Başka herhangi bir işlem (N değiştirme, taşıma, silme…) bağı koparır; sonrasında kaydırıcı yalnız sonraki çizimleri etkiler.
- **Kaydırıcı kartı:** araç Serbest iken sağ üst sütunda: başlık, `input type=range` 0–100 ("Yumuşatma"), altında "{{count}} kontrol noktası" ve kısa ipucu.
- **Önizleme:** çizim sürerken ham iz seri renginde 2 px; tutamaç yok.
- **Geri al:** çizim sürerken Ctrl+Z çizimi iptal eder (M4a davranışı, `drawing` kuralı).

## Review Focus

1. Tık veya <5 px'lik titreme → parça oluşmaz, boş seri açılmaz, geçmişe girdi eklenmez.
2. Tüm noktaları aynı olan veya tek noktalı iz → parça oluşmaz, hata fırlamaz.
3. Kilitli/gizli etkin seriye çizim → hata iletisi, parça yok; serisiz projede çizim seriyi ve parçayı tek geri alma adımında kurar.
4. Çizimden sonra N değiştirilip kaydırıcı oynatılır → düzenlenen parça bozulmaz; kaydırıcı sürüklemesi + Ctrl+Z tek adımda çizimin tamamını geri alır (ara kontrol sayılarında kalmaz).
5. 10 000 noktalı ham iz ve kapalı döngü (başı ≈ sonu) → hızlı (<200 ms) ve ≤ istenen sayıda, uçları korunmuş, NaN'siz kontrol.

Her biri aşağıda ilgili görevin testlerinde yer alır.

## Dosya yapısı

```
src/
  core/
    freehand.ts          fitControls, controlCountFor, strokeLength (yeni)
    commands.ts          + replaceControls
  state/store.ts         + 'freehand' aracı, Drawing, smoothing, beginStroke/extendStroke/endStroke, setSmoothing
  canvas/
    seriesView.ts        drawDrawing: serbest iz
    CanvasView.tsx       serbest çizim hareketi
  ui/
    FreehandCard.tsx     (yeni)
    Toolbar.tsx  useShortcuts.ts  AppShell.tsx  AppShell.css
  i18n/tr.json en.json
e2e/freehand-flow.mjs    (yeni)
```

---

### Task 1: Çekirdek — iz uydurma ve kontrol değiştirme

**Files:** Create `src/core/freehand.ts`; Modify `src/core/commands.ts`; Test `src/core/freehand.test.ts`, `src/core/commands.test.ts`

**Interfaces:**
- Produces: `FREEHAND_MIN_CONTROLS = 3`, `FREEHAND_MAX_CONTROLS = 40`; `controlCountFor(smoothing: number): number` (yukarıdaki formül; sınır dışı/NaN girdi sınırlanır, NaN → varsayılan 75'e karşılık gelen 12).
- Produces: `strokeLength(points: Vec2[]): number` — ardışık uzaklıkların toplamı.
- Produces: `fitControls(stroke: Vec2[], count: number): Vec2[]` — yukarıdaki sözleşme; `count` 2'den küçükse 2'ye, iz noktasından büyükse iz uzunluğuna sınırlanır; tam doğrusal iz `count` ne olursa olsun 2 nokta verir.
- Produces: `replaceControls(p: Project, seriesId: string, partId: string, controls: Vec2[]): Project` — spline değilse veya `controls.length < 2` veya sonlu olmayan koordinat → `RangeError`; kilitli seri → aynı referans; eklemler ve N aynen kalır.

- [x] **Step 1: Failing testler**
  - `controlCountFor(0) === 40`, `(100) === 3`, `(75) === 12`, `(-5) === 40`, `(500) === 3`, `(NaN) === 12`.
  - `fitControls`: doğrusal 50 noktalı iz, count 10 → 2 nokta (uçlar); L biçimli iz count 3 → `[baş, köşe, son]`; count üst sınırı aşılmaz; her kontrol izin bir noktasıdır ve iz sırasını korur (indeks artan); gürültülü doğru (±0.4 titreme) count 2 → tam uçlar; ardışık yinelenenler atılır; **tek nokta, hepsi aynı nokta, boş iz → `[]`** (**Focus 2**); 100 noktalı çember benzeri kapalı döngü count 8 → 8 nokta, ilk/son iz uçları, hiçbiri NaN (**Focus 5**); 10 000 noktalı sinüs izi count 40 → `performance.now()` farkı < 200 ms, ≤ 40 nokta.
  - `strokeLength([(0,0),(3,4)]) === 5`.
  - `replaceControls`: 3 kontrollü eğri 5 kontrolle değişir, `n` ve `joints` aynı; 1 kontrol, doğru parçası, `NaN` → `RangeError`; kilitli seri → aynı referans.
- [x] **Step 2:** `npx vitest run src/core/freehand.test.ts src/core/commands.test.ts` → FAIL.
- [x] **Step 3: Uygula** — `fitControls`: ardışık yinelenenleri at; segment listesi `[lo, hi]` (başta `[0, n-1]`), her segment için indeks aralığındaki en sapan nokta (nokta–doğru parçası uzaklığı, dejenere parçada uzaklık noktaya) ve sapma değeri; döngü: sapması en büyük segmenti seç, sapma 0 ise dur, noktayı seçilmişlere ekle, iki alt segmente böl; seçilmişler indekse göre sıralı döner.
- [x] **Step 4:** yeşil; `npx tsc -b` temiz.
- [x] **Step 5: Commit** — `feat(core): serbest iz uydurma ve kontrol değiştirme`

---

### Task 2: Mağaza — serbest çizim aracı

**Files:** Modify `src/state/store.ts`; Test `src/state/freehand.test.ts` (yeni)

**Interfaces:**
- Consumes: Task 1; `splineOf`, `drawTarget`/`addAndSelect` iç yardımcıları, `PartKey`.
- Produces: `Tool` birleşimine `'freehand'`; `Drawing` birleşimine `{ tool: 'freehand'; points: Vec2[] }`.
- Produces (AppState): `smoothing: number` (varsayılan 75);
  - `beginStroke(p: Vec2): void` — yalnız `tool === 'freehand'` iken; `drawing = { tool: 'freehand', points: [p] }`; `drawing` zaten bir serbest iz ise yeniden başlatmaz.
  - `extendStroke(p: Vec2, minStep: number): void` — son noktaya `minStep` (görsel px) veya daha yakınsa ekleme.
  - `endStroke(minLength: number): void` — `strokeLength < minLength` veya `fitControls` boş dönerse yalnız `drawing = null`; aksi halde etkin seri hedefine (kilit/gizli kuralları M4a `drawTarget` ile aynı) `splineOf(fitControls(points, controlCountFor(smoothing)))` ekler, parçayı seçer, `drawing = null`, ve "son çizim" bağını `{ points, key, present }` olarak kurar.
  - `setSmoothing(level: number): void` — `level` tamsayıya yuvarlanır ve 0–100'e sınırlanır (NaN yok sayılır); son çizim bağı geçerliyse (`history.present` bağdaki `present` ile **aynı referans**) parçanın kontrollerini `replaceControls` ile yeniden hesaplar, geçmişe girdi **eklemeden** (`{ ...history, present, future: [] }`) yazar ve bağı günceller.
  - Son çizim bağı, başka her `commit`/`undo`/`redo`/`loadProject`/`loadImage`'de kendiliğinden geçersizleşir (referans karşılaştırması yeter; ayrıca `setTool` ve yeni çizimde sıfırlanır).

- [x] **Step 1: Failing testler** (M4a `drawing.test.ts` kalıbı; 1000×800 sahte görsel)
  - `setTool('freehand')`; `beginStroke`, 40 `extendStroke` (düz çizgi üzerinde), `endStroke(5)` → seride 1 `spline` parçası, `controls.length === 2`, `n === 20`, seçili, `drawing === null`, `history.past` +1 (**tek** girdi).
  - Eğik "S" izi, smoothing 75 → `controls.length ≤ 12`; smoothing 0 → daha çok nokta (≥ önceki) ve ≤ 40.
  - Tık (`beginStroke` + `endStroke`) ve 3 px'lik iz `minLength=5` ile → parça yok, `history` referansı aynı, seri açılmamış (**Focus 1**); tüm noktaları aynı iz → parça yok, hata yok (**Focus 2**).
  - Kilitli etkin seri → `error === 'error.seriesLocked'`, parça yok; gizli → `'error.seriesHidden'`; serisiz proje → seri + parça, `undo()` ikisini birlikte geri alır (**Focus 3**).
  - Çizim sürerken `undo()` → `drawing === null`, geçmiş aynı; `setTool('select')` çizimi iptal eder; serbest dışı araçta `beginStroke` etkisiz.
  - `setSmoothing`: çizimden hemen sonra 100'e çekince kontrol sayısı azalır ve `past.length` değişmez; 100'den 0'a ve 50'ye art arda → tek `undo` çizimin tamamını kaldırır (**Focus 4**); çizimden sonra `setPartN` yapılıp kaydırıcı oynatılırsa parça aynen kalır; `setSmoothing(NaN)` ve `(999)` → değer 75 / 100.
  - Kaydırıcı, çizimden sonra seçim değişse bile (hâlâ proje aynı) son çizimi uydurur.
- [x] **Step 2–4:** kırmızı → uygula → yeşil; `tsc -b`, `oxlint` temiz.
- [x] **Step 5: Commit** — `feat(state): serbest çizim aracı ve yumuşatma`

---

### Task 3: Tuval ve araç çubuğu — hareket, önizleme, kısayol

**Files:** Modify `src/canvas/CanvasView.tsx`, `src/canvas/seriesView.ts`, `src/ui/Toolbar.tsx`, `src/ui/useShortcuts.ts`, `src/i18n/tr.json`, `src/i18n/en.json`; Test `src/canvas/CanvasTools.test.tsx`, `src/canvas/seriesView.test.ts`, `src/ui/useShortcuts.test.tsx`, `src/ui/AppShell.test.tsx`

i18n: `toolbar.freehand` = "Serbest (F)" / "Freehand (F)".

**Interfaces:**
- Consumes: Task 2 `beginStroke`, `extendStroke`, `endStroke`, `Drawing` serbest hâli.
- Produces: `drawDrawing` serbest izi çizer: noktalar ≥ 2 ise seri renginde, 2 px, `moveTo` + `lineTo`'larla tek polyline; tutamaç çizmez.

- [x] **Step 1: Failing testler**
  - `seriesView`: `drawDrawing(ctx, { tool: 'freehand', points: [a,b,c] }, null, '#000', v, 1)` → 2 `lineTo`, 0 `strokeRect`; tek nokta → hiç çizim yok.
  - `CanvasTools` (M4a/M4b `setup` kalıbı): `setup('freehand')`; `down` + üç `move` + `up` → seride 1 spline parçası; yalnız `down`+`up` (tık) → parça yok; `pointercancel` → parça yok, `drawing` null; çizim sürerken (`move` sonrası) `store.drawing.points.length > 1`; ikinci çizim ikinci parçayı ekler ve seçili parça ikincisidir; Space basılıyken sol tuş çizmez (kaydırır).
  - `useShortcuts`: `f` tuşu `tool === 'freehand'` yapar (görsel yüklüyse); metin alanındayken yapmaz; Esc çizimi iptal eder.
  - `AppShell`: araç çubuğunda "Serbest (F)" düğmesi `aria-pressed`; EN metni.
- [x] **Step 2–3:** kırmızı → uygula. `CanvasView.startGesture`: `tool === 'freehand'` → `s.beginStroke(img)`, `gesture = { type: 'freehand' }`, `setPointerCapture`; `moveGesture` → `extendStroke(img, 2 / scale)`; `endGesture` → son noktayı ekleyip `endStroke(5 / scale)`; iptalde `cancelDrawing()`.
- [x] **Step 4:** yeşil; `tsc -b`, `oxlint`, `build` temiz.
- [x] **Step 5: Commit** — `feat(canvas): serbest çizim hareketi, önizleme ve F kısayolu`

---

### Task 4: Arayüz — yumuşatma kartı

**Files:** Create `src/ui/FreehandCard.tsx`; Modify `src/ui/AppShell.tsx`, `src/ui/AppShell.css`, `src/i18n/tr.json`, `src/i18n/en.json`; Test `src/ui/FreehandCard.test.tsx`

i18n anahtarları (TR / EN):

| anahtar | TR | EN |
|---|---|---|
| `freehand.title` | Serbest çizim | Freehand |
| `freehand.smoothing` | Yumuşatma | Smoothing |
| `freehand.controls` | {{count}} kontrol noktası | {{count}} control points |
| `freehand.hint` | Basılı tutup çiz. Kaydırıcı son çizimi yeniden uydurur. | Draw with the button held down. The slider refits the last stroke. |

- [x] **Step 1: Failing testler**
  - Araç Serbest değilken kart yok; Serbest iken görünür; kaydırıcı `aria-label="Yumuşatma"`, `min=0 max=100`, varsayılan `75`, altında "12 kontrol noktası".
  - Kaydırıcıyı `100`'e getirmek `store.smoothing`'i 100 yapar ve metin "3 kontrol noktası" olur; `0` → "40 kontrol noktası".
  - Bir çizim yapılıp kaydırıcı oynatılınca seçili parçanın kontrol sayısı değişir ve `history.past` uzunluğu sabit kalır; tek `undo` çizimi kaldırır.
  - EN metinleri.
- [x] **Step 2–4:** kırmızı → uygula (`.side-cards` içinde `PartCard`'dan önce) → yeşil; `tsc -b`, `oxlint`, `build` temiz.
- [x] **Step 5: Commit** — `feat(ui): yumuşatma kaydırıcısı kartı`

---

### Task 5: Uçtan uca doğrulama

**Files:** Create `e2e/freehand-flow.mjs`; Modify `docs/05-yol-haritasi.md`

- [x] **Step 1:** `freehand-flow.mjs` (M5 `harness.mjs` ile, yalnız arayüz): görsel yükle, kalibre et → "Serbest (F)" → `page.mouse` ile sinüs benzeri bir izi 60 ara adımla çiz → sol panelde "Eğri · N=20" belirir; kaydırıcıyı sıfıra (çok nokta) ve yüze (az nokta) getir, her seferinde tuvaldeki **eğri renginde piksel sayısı** (`getImageData`) ve kart metnindeki kontrol sayısı değişir ama eğrinin uç noktaları aynı kalır (başlangıç/bitiş x'i durum çubuğundan değil, kart "x/y" ile: uç kontrolü seçip değerleri oku) → Ctrl+Z çizimi tamamen kaldırır (parça listesi boş) → Ctrl+Y geri getirir → çizimi Seç aracıyla düzenle (kontrol sürükle, N=30) → ikinci serbest çizim, ardından kaydırıcıyı oynat: ilk (düzenlenmiş) parça aynen kalır → F tuşuyla araç geçişi → tık (çizimsiz) parça eklemez.
- [x] **Step 2:** `node e2e/freehand-flow.mjs` `OK`; ekran görüntüsü `e2e/out/` altında gözle doğrulanır (çizilen iz ile oturan eğri örtüşür).
- [x] **Step 3:** `main-flow.mjs`, `export-flow.mjs` hâlâ `OK`; `npm test`, `npx tsc -b`, `npm run lint`, `npm run build` temiz.
- [x] **Step 4:** Yol haritasında M6 "tamam". **Commit** — `test(e2e): serbest çizim akışı; M6 tamam`

## Bu planın kapsamı dışında

Serbest çizimle bağımsız nokta üretmek, fırçayla maske boyama, çizim sırasında lup, kalem basıncı/dokunmatik özel desteği (işaretçi olayları zaten ortak çalışır), kapalı döngü için ayrı özel parça türü. Snap ve renk algılama M7'de; serbest çizimin snap ile birleşmesi M7'nin kapsamındadır.
