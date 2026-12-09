# M7 — Renk Algılama Altyapısı ve Snap Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kullanıcı damlalıkla (I) görselden bir çizginin rengini seçer, toleransı kaydırıcıyla ayarlar ve eşleşen pikselleri tuvalde vurgulanmış görür; Snap (G) açıkken bıraktığı noktalar (nokta, doğru ucu, eğri kontrolü, sürüklenen tepe noktası, kalibrasyon noktası) en yakın eşleşen çizginin **ortasına** çekilir.

**Architecture:** Görsel yüklenince pikseller bir kez okunur (`RgbaImage`). Renk mantığının tamamı çekirdekte saf fonksiyonlardır (`src/core/color.ts`): renk uzaklığı, eşleşme maskesi, arka plan rengi, snap. **Tam görsel maskesi** (vurgu, M8'de otomatik çıkarma) Web Worker'da hesaplanır; Worker'a piksellerin bir kopyası aktarılır. **Snap** yalnız tıklanan noktanın çevresindeki küçük bir pencereye baktığından ana iş parçacığında, **senkron** çalışır; böylece tıklama/sürükleme akışları asenkron olmaz. Seçilen renk ve tolerans serinin isteğe bağlı `detect` alanında, projede saklanır.

**Tech Stack:** M6 yığını; yeni bağımlılık yok (Vite'ın yerleşik `new Worker(new URL(...), { type: 'module' })` desteği).

**Spec:** `docs/02-ozellikler.md` §1 (kalibrasyon snap), §8 (Snap), §9 (damlalık, tolerans, önizleme vurgusu, snap rengi, saklama); `docs/03-teknik-mimari.md` (Worker katmanı); `docs/04-arayuz.md` (araç çubuğu, kısayol G); yol haritası `docs/05-yol-haritasi.md` M7.

## Global Constraints

- **Kabul:** Snap açıkken bilinen çizgide noktalar çizgi merkezine **≤ 0,5 px**.
- Snap **opsiyonel, varsayılan kapalı**; açık/kapalı durumu arayüz durumudur (projeye yazılmaz).
- **Snap rengi:** noktanın serisinin damlalık rengi (`series.detect`); yoksa, ve kalibrasyon noktalarında her zaman, aramadaki **arka plandan en farklı** piksel rengi ("noktanın altındaki renk" kuralının sağlam hâli: tık çizginin yanına, beyaza düşse de çizgiyi bulur).
- Pikseller okunamazsa (ör. jsdom, tarayıcı engeli) uygulama çalışmaya devam eder: snap no-op, damlalık `error.noPixels` uyarısı.
- Ağır iş (tam maske) Worker'da; arayüz donmaz. Eski Worker yanıtı yenisinin üstüne yazılmaz.
- Proje dosyası geriye uyumlu: `detect` alanı olmayan eski dosyalar açılır; `FILE_VERSION` değişmez.
- Arayüz metinleri yalnız `tr.json` / `en.json` (anahtar kümeleri aynı). `src/core/**` React/DOM'a bağımlı olmaz.

## Bu planda verilen kararlar [C]

- **Piksel düzeni:** `RgbaImage { width; height; data: Uint8ClampedArray }` (satır satır RGBA). Saydam pikseller beyaz üstüne birleştirilmiş okunur. Piksel `(i, j)` görselde `[i, i+1) × [j, j+1)` karesidir, merkezi `(i+0,5, j+0,5)`.
- **Renk uzaklığı:** `colorDistance(a, b) = |a − b|₂ / (255·√3) · 100` (RGB, 0–100). Eşleşme: `colorDistance ≤ tolerance`. Tolerans tamsayı **0–100**, varsayılan **25**.
- **Damlalık aracı:** `eyedropper`, kısayol **I**, "Damlalık (I)". Görsele tık → tıklanan pikselin rengi etkin serinin `detect.color`'ı olur (tolerans korunur, yoksa 25); seri yoksa "Seri 1" aynı adımda oluşur; kilitli/gizli seride M4a uyarıları. Görsel dışına tık yok sayılır. Tek geçmiş girdisi.
- **Tolerans kaydırıcısı:** art arda değişiklikler tek geri alma adımında birleşir (M4a renk sürükleme kalıbı).
- **Vurgu:** araç Damlalık iken ve etkin serinin `detect`'i varken eşleşen pikseller tuvalde yarı saydam **camgöbeği** (`rgba(0, 190, 255, 0.6)`) katmanla, görselin üstünde, şekillerin altında gösterilir. Kart "{{count}} piksel eşleşiyor" yazar.
- **Renk kartı:** araç Damlalık iken sağ üst sütunda: başlık, renk kutusu + `#rrggbb`, "Tolerans" kaydırıcısı (0–100), eşleşen piksel sayısı, ipucu. Renk yoksa "Görselde çizginin rengine tıkla".
- **Snap düğmesi:** araç çubuğunda "Snap (G)" (`aria-pressed`), kısayol **G**; araç değil, açılıp kapanan bir anahtar.
- **Snap'in uygulandığı yerler** (açıkken): Nokta aracı tıkı; Doğru'nun iki ucu (tık ve bas-sürükle-bırak); Eğri kontrol tıkları; Seç aracında sürüklenip **bırakılan tutulan tepe noktası** (tutulan nokta çizgiye oturur, birlikte taşınanlar aynı farkla kayar); kalibrasyon noktası yerleştirme ve sürükleyip bırakma. Uygulanmadığı yerler: ok tuşu (elle hassas ayar), gövde sürükleme, kutu seçimi, serbest çizim, çift tıkla kontrol ekleme.
- **Snap arama yarıçapı:** 10 ekran px (`/ scale`). Yarıçap içinde eşleşen piksel yoksa nokta **olduğu yerde kalır**.
- **Snap algoritması** (`snapToLine`): (1) yarıçap içindeki en yakın eşleşen piksel `q`; (2) `c = q` ile başlayıp 6 tur: `c` merkezli `r = 6` px dairedeki eşleşen piksel merkezlerinin ortalaması `M` ve kovaryansının ana ekseni `d`; `c ← M + ((p − M)·d) d` (noktanın çizginin merkez hattı üzerine izdüşümü); `c` 0,01 px'ten az değişirse dur. Dairedeki eşleşen piksel 1 ise `c = M`. Sonuç sonlu değilse `null`.
- **Arka plan rengi:** görselin her 4. satır/sütun örneklemesinde, 32 düzeyde nicelenmiş en sık renk; yükleme sırasında bir kez hesaplanır.
- **Worker protokolü:** `{ type: 'image', image }` (veri `transfer`), `{ type: 'mask', id, color, tolerance }` → `{ type: 'mask', id, mask: Uint8Array, count }`. İstemci aynı anda tek maske ister; beklerken gelen isteklerin yalnız **sonuncusu** saklanır, aradakiler `null` ile çözülür.
- **Saklama:** `Series.detect?: { color: '#rrggbb'; tolerance: number }`. `parseProject` alan varsa doğrular (renk 6 haneli hex, tolerans 0–100 tamsayı), yoksa kabul eder.

## Review Focus

1. Snap açıkken yarıçap içinde eşleşen piksel yoksa (boş alan) nokta hiç kaymaz; uzak bir çizgiye zıplamaz.
2. Kalın (5 px), çapraz (30°, 45°), kenarı yumuşatılmış ve çizgi ucuna yakın tıklar → merkez ≤ 0,5 px, NaN yok; iki çizginin kesiştiği yerde sonuç iki çizgiden birinin üstünde ve sonlu.
3. Damlalık görsel dışında, görselin kenar pikselinde ve kilitli/gizli seride → hata fırlamaz; uygun uyarı veya yok sayma.
4. Tolerans kaydırıcısı sürüklenince tek geri alma adımı; Worker'dan gecikmeli gelen eski maske yeni toleransın vurgusunun üstüne yazılmaz.
5. Pikseller yokken (okuma başarısız) snap no-op, damlalık uyarı; `detect` alanı olmayan eski proje dosyası açılır, geçersiz `detect` reddedilir.

Her biri aşağıda ilgili görevin testlerinde yer alır.

## Dosya yapısı

```
src/
  core/
    color.ts             RgbaImage, Rgb, hex, colorDistance, pixelAt, matchMask, backgroundColor, snapToLine (yeni)
    types.ts             + Series.detect
    commands.ts          + setSeriesDetect
    projectFile.ts       + detect doğrulaması
  worker/
    colorProtocol.ts     mesaj tipleri + handleColorMessage (saf) (yeni)
    color.worker.ts      Worker girişi (yeni)
    colorEngine.ts       ColorEngine, createLocalColorEngine, createWorkerColorEngine (yeni)
  state/store.ts         + pixels, background, snapEnabled, eyedropper, pickColor, setTolerance, snapAt, requestMask
  canvas/
    imageInput.ts        + readPixels
    highlight.ts         maskToRgba, maskToCanvas (yeni)
    renderer.ts          + overlay katmanı
    CanvasView.tsx       snap uygulamaları, damlalık tıkı, vurgu
  ui/
    ColorCard.tsx        (yeni)
    Toolbar.tsx  useShortcuts.ts  AppShell.tsx  AppShell.css
  i18n/tr.json en.json
  main.tsx               Worker motoru + readPixels kablolaması
e2e/color-flow.mjs       (yeni)
```

---

### Task 1: Çekirdek — renk ve snap

**Files:** Create `src/core/color.ts`; Test `src/core/color.test.ts`

**Interfaces:**
- Produces: `interface RgbaImage { width: number; height: number; data: Uint8ClampedArray }`; `type Rgb = [number, number, number]`.
- Produces: `parseHex(hex: string): Rgb | null` (`#rgb` değil, yalnız `#rrggbb`, büyük/küçük harf), `toHex(c: Rgb): string` (küçük harf).
- Produces: `colorDistance(a: Rgb, b: Rgb): number` (0–100), `pixelAt(img, x: number, y: number): Rgb | null` (görsel piksel koordinatında `floor`; dışarıda `null`).
- Produces: `matchMask(img, target: Rgb, tolerance: number): { mask: Uint8Array; count: number }` (1 = eşleşir).
- Produces: `backgroundColor(img): Rgb` (yukarıdaki örnekleme/niceleme kuralı; dönen renk, en sık kovadaki piksellerin ortalaması).
- Produces: `snapToLine(img, p: Vec2, opts: { target: Rgb | null; tolerance: number; radius: number; background: Rgb }): Vec2 | null` — `target === null` ise yarıçap içindeki pikseller arasında `background`'a en uzak olan hedef olur (o da `tolerance` içinde arka plana yakınsa `null`).
- Test yardımcısı (test dosyasında): yumuşatılmış çizgi üreten `renderLine(w, h, a, b, thickness, color)` — her piksel için merkezinden doğru parçasına uzaklık `d`, kaplama `clamp(thickness/2 + 0.5 − d, 0, 1)`, renk beyazla bu oranda karışık.

- [x] **Step 1: Failing testler**
  - `parseHex('#E8590C')` → `[232,89,12]`; `'#abc'`, `'red'`, `'#12345g'` → `null`; `toHex([232,89,12]) === '#e8590c'`.
  - `colorDistance([0,0,0],[255,255,255]) === 100`, aynı renk 0.
  - `pixelAt`: içeride doğru renk, `(-0.1, 0)` ve `(w, 0)` → `null`.
  - `matchMask`: 3 kırmızı pikselli 10×10 beyaz görsel, kırmızı hedef, tolerans 10 → `count 3` ve doğru indeksler; tolerans 0'da yalnız tam eşleşme.
  - `backgroundColor`: %90'ı beyaz görsel → beyaza yakın (her kanal ≥ 250).
  - **Kabul (≤ 0,5 px):** 200×200 görselde kalınlık `{1, 2, 3, 5}` × açı `{0°, 30°, 45°, 90°}` doğrular; merkez hattın iki yanından 1–6 px uzakta 10'ar tık; `snapToLine` sonucu merkez hattına dik uzaklık **≤ 0,5**; hem `target` verilerek hem `null` (arka plan kuralı) (**Focus 2**).
  - Yarıçap içinde eşleşme yok → `null` (**Focus 1**); çizgi ucuna 2 px yakın tık → sonuç sonlu ve çizgiye ≤ 0,5 px; iki farklı çizginin kesişimi → sonuç sonlu ve çizgilerden birine ≤ 1 px; tek pikselli eşleşme → o pikselin merkezi.
  - 4000×3000 görselde `matchMask` < 1500 ms (Worker'da çalışacak; burada yalnız sınır testi).
- [x] **Step 2:** `npx vitest run src/core/color.test.ts` → FAIL.
- [x] **Step 3: Uygula** — yukarıdaki kararlar; snap penceresi `ceil(radius + r + 1)` piksellik kare ile sınırlıdır (tüm görseli taramaz).
- [x] **Step 4:** yeşil; `npx tsc -b` temiz.
- [x] **Step 5: Commit** — `feat(core): renk uzaklığı, eşleşme maskesi ve çizgi merkezine snap`

---

### Task 2: Model — seride damlalık rengi

**Files:** Modify `src/core/types.ts`, `src/core/commands.ts`, `src/core/projectFile.ts`; Test `src/core/commands.test.ts`, `src/core/projectFile.test.ts`

**Interfaces:**
- Produces: `Series.detect?: { color: string; tolerance: number }`; `DEFAULT_TOLERANCE = 25` (`src/core/color.ts`).
- Produces: `setSeriesDetect(p: Project, seriesId: string, detect: { color: string; tolerance: number }): Project` — renk `parseHex` geçmeli ve tolerans 0–100 tamsayı olmalı, yoksa `RangeError`; aynıysa aynı referans; kilitli seride aynı referans.

- [x] **Step 1: Failing testler**
  - `setSeriesDetect` yazar; aynı değer → aynı referans; `'#xyz'`, tolerans `101`, `2.5` → `RangeError`; kilitli → aynı referans.
  - `parseProject`: `detect`'siz eski dosya geçer; `detect` ile kaydedilen proje döngüden aynen geçer; `detect: { color: 'red', tolerance: 20 }` ve `{ color: '#000000', tolerance: 200 }` → `ProjectFileError` (**Focus 5**).
- [x] **Step 2–4:** kırmızı → uygula → yeşil.
- [x] **Step 5: Commit** — `feat(core): seri damlalık rengi ve toleransı`

---

### Task 3: Worker ve renk motoru

**Files:** Create `src/worker/colorProtocol.ts`, `src/worker/color.worker.ts`, `src/worker/colorEngine.ts`; Test `src/worker/colorProtocol.test.ts`, `src/worker/colorEngine.test.ts`

**Interfaces:**
- Produces (`colorProtocol.ts`): `type ColorRequest = { type: 'image'; image: RgbaImage } | { type: 'mask'; id: number; color: Rgb; tolerance: number }`; `type ColorResponse = { type: 'mask'; id: number; mask: Uint8Array | null; count: number }`; `createColorHandler(): (req: ColorRequest) => ColorResponse | null` (görsel yokken maske isteği → `mask: null, count: 0`).
- Produces (`colorEngine.ts`): `interface ColorEngine { setImage(img: RgbaImage): void; mask(color: Rgb, tolerance: number): Promise<{ mask: Uint8Array; count: number } | null>; dispose(): void }`; `createLocalColorEngine(): ColorEngine` (aynı handler'ı aynı iş parçacığında çağırır); `createWorkerColorEngine(make?: () => WorkerLike): ColorEngine` — `WorkerLike = { postMessage(m: unknown, transfer?: Transferable[]): void; onmessage: ((e: { data: ColorResponse }) => void) | null; terminate(): void }`; varsayılan `make` `new Worker(new URL('./color.worker.ts', import.meta.url), { type: 'module' })`. `setImage` verinin **kopyasını** aktarır (çağıranın dizisi bozulmaz).
- `color.worker.ts`: `self.onmessage` → `createColorHandler()` → yanıtı maskenin tamponunu aktararak gönderir.

- [x] **Step 1: Failing testler**
  - Handler: görsel yokken maske → `{ mask: null, count: 0 }`; `image` sonrası maske doğru sayıyı verir; `image` isteğine yanıt `null`.
  - Yerel motor: `setImage` + `mask` doğru `count`.
  - Worker motoru, sahte `WorkerLike` ile (mesajları kuyruğa alır, testte elle yanıtlanır): ilk istek gönderilir; ilk yanıt gelmeden 3 istek daha → yalnız **sonuncusu** sonra gönderilir, aradaki 2'si `null` ile çözülür (**Focus 4**); `setImage` sonrası çağıranın `data` dizisi değişmemiş (kopya); `dispose` `terminate` çağırır ve bekleyen sözler `null` ile çözülür.
- [x] **Step 2–4:** kırmızı → uygula → yeşil; `tsc -b`, `build` (Worker paketlenir) temiz.
- [x] **Step 5: Commit** — `feat(worker): renk maskesi Worker'ı ve motor istemcisi`

---

### Task 4: Mağaza — pikseller, damlalık, tolerans, snap

**Files:** Modify `src/state/store.ts`; Test `src/state/color.test.ts` (yeni)

**Interfaces:**
- Consumes: Tasks 1–3.
- `StoreDeps` + `readPixels?: (d: DecodedImage) => RgbaImage | null`, `colorEngine?: ColorEngine` (varsayılan `createLocalColorEngine()`).
- `Tool` + `'eyedropper'`.
- Produces (AppState):
  - `pixels: RgbaImage | null`, `background: Rgb | null` — `loadImage`/`loadProject`'te `readPixels` ile (hata → `null`); varsa motora `setImage`.
  - `snapEnabled: boolean` (varsayılan `false`), `toggleSnap(): void`.
  - `snapAt(p: Vec2, radius: number, seriesId: string | null): Vec2` — snap kapalıysa, piksel yoksa veya `snapToLine` `null` dönerse `p`'nin kendisi; seri ve `detect` varsa onun rengi/toleransı, yoksa arka plan kuralı ve `DEFAULT_TOLERANCE`.
  - `pickColor(p: Vec2): void` — piksel yok → `error = 'error.noPixels'`; görsel dışı → yok say; aksi halde hedef seri (M4a `drawTarget` kuralları) `setSeriesDetect({ color: toHex(pixel), tolerance: eski ?? 25 })`.
  - `setTolerance(t: number): void` — etkin seride `detect` varsa; tamsayıya yuvarla, 0–100'e sınırla; art arda çağrılar tek geçmiş girdisi (renk sürükleme kalıbı).
  - `requestMask(): Promise<{ mask: Uint8Array; count: number; width: number; height: number } | null>` — etkin serinin `detect`'i ve piksel yoksa `null`; aksi halde motordan.

- [x] **Step 1: Failing testler** (sahte `readPixels`: 200×200 beyaz görsel, y=100 merkezli 3 px kalın kırmızı yatay çizgi)
  - Yüklemede `pixels` ve `background` (beyaz) kurulur; `readPixels` atarsa `pixels === null`, uygulama hata vermez.
  - `snapAt`: kapalıyken aynen; açıkken `(50, 96)` → `y` 100,5 ± 0,5 (piksel merkezleri 99,5…101,5 → hat 100,5), `x` 50; uzak nokta `(50, 30)` → aynen (**Focus 1**); `pixels === null` → aynen (**Focus 5**).
  - `pickColor((50,100))` → seri oluşur, `detect = { color: '#ff0000', tolerance: 25 }`, tek geçmiş girdisi; görsel dışı `(-5, 10)` ve `(200, 10)` → değişiklik yok; kilitli seri → `error.seriesLocked`; piksel yok → `error.noPixels` (**Focus 3**).
  - `setTolerance` 30, 40, 50 art arda → `detect.tolerance === 50`, geçmiş bir arttı, tek `undo` 25'e döner (**Focus 4**); `detect` yoksa etkisiz.
  - `requestMask` kırmızı hedef → `count` = çizgi piksel sayısı (`3 × 200`).
  - `snapAt` seri rengini kullanır: mavi `detect`'li seride kırmızı çizgiye snap yok; `seriesId=null` → arka plan kuralıyla kırmızıya snap.
- [x] **Step 2–4:** kırmızı → uygula → yeşil; `tsc -b`, `oxlint` temiz.
- [x] **Step 5: Commit** — `feat(state): piksel okuma, damlalık, tolerans ve snap`

---

### Task 5: Tuval — snap uygulamaları, damlalık tıkı, vurgu

**Files:** Modify `src/canvas/imageInput.ts`, `src/canvas/renderer.ts`, `src/canvas/CanvasView.tsx`, `src/main.tsx`; Create `src/canvas/highlight.ts`; Test `src/canvas/highlight.test.ts`, `src/canvas/CanvasSnap.test.tsx` (yeni), `src/canvas/renderer.test.ts`

**Interfaces:**
- Produces: `readPixels(d: DecodedImage): RgbaImage | null` (geçici canvas, beyaz zemin + `drawImage` + `getImageData`; her hata → `null`).
- Produces: `maskToRgba(mask: Uint8Array, rgba: [number, number, number, number]): Uint8ClampedArray`; `maskToCanvas(mask, width, height): HTMLCanvasElement | null` (bağlam/`createImageData` yoksa `null`).
- Produces: `Scene.overlay?: CanvasImageSource | null` — görselle aynı dönüşümle, görselden hemen sonra çizilir.
- Consumes: Task 4 `snapAt`, `pickColor`, `requestMask`, `snapEnabled`.

- [x] **Step 1: Failing testler**
  - `maskToRgba([0,1], [0,190,255,153])` → `[0,0,0,0, 0,190,255,153]`.
  - `renderer`: `overlay` verilince görselden sonra ikinci `drawImage` çağrısı.
  - `CanvasSnap` (sahte `readPixels`'li mağaza, Task 4'teki kırmızı çizgi; `CanvasTools` kalıbı): snap açık, Nokta aracı, `(60, 95)`'e tık → nokta `y ≈ 100,5` (±0,5); snap kapalı → `y = 95`; Doğru aracı iki tık çizgi yakınında → iki uç çizgide; Eğri aracı kontrolleri snap'lenir; Seç aracında bir tepe noktasını çizginin yanına sürükleyip bırak → çizgide, tek geçmiş girdisi; kalibrasyon aracında yerleştirme ve sürükleyip bırakma snap'lenir; ok tuşu snap'lenmez.
  - Damlalık aracında tık → `detect.color === '#ff0000'`; Damlalık iken `requestMask` çağrılır ve vurgu katmanı çizime girer (sahte bağlamda `putImageData` çağrısı veya `overlay` sahnesi); araç değişince vurgu kalkar; yavaş gelen eski maske yeni sonucu ezmez (istek sayacı) (**Focus 4**).
- [x] **Step 2–3:** kırmızı → uygula. `CanvasView`: `snapR = SNAP_RADIUS / scale`; nokta/doğru/eğri tıkları `s.snapAt(img, snapR, s.activeSeriesId)`; tepe noktası bırakılırken tutulan nokta snap'lenip fark `previewMove` ile uygulanır, sonra `endMove`; kalibrasyon `placeCalPoint`/`moveCalPoint`(bırakışta) `snapAt(…, null)`. Vurgu: `tool === 'eyedropper'`, etkin seri `detect`'i veya `pixels` değişince `requestMask`; sayaçla eski yanıt atılır. `main.tsx`: `createAppStore({ decode, readPixels, colorEngine: createWorkerColorEngine(), … })`.
- [x] **Step 4:** yeşil; `tsc -b`, `oxlint`, `build` temiz.
- [x] **Step 5: Commit** — `feat(canvas): snap, damlalık tıkı ve eşleşme vurgusu`

---

### Task 6: Arayüz — damlalık/snap düğmeleri, kısayollar, renk kartı

**Files:** Create `src/ui/ColorCard.tsx`; Modify `src/ui/Toolbar.tsx`, `src/ui/useShortcuts.ts`, `src/ui/AppShell.tsx`, `src/ui/AppShell.css`, `src/i18n/tr.json`, `src/i18n/en.json`; Test `src/ui/ColorCard.test.tsx`, `src/ui/useShortcuts.test.tsx`, `src/ui/AppShell.test.tsx`

i18n anahtarları (TR / EN):

| anahtar | TR | EN |
|---|---|---|
| `toolbar.eyedropper` | Damlalık (I) | Eyedropper (I) |
| `toolbar.snap` | Snap (G) | Snap (G) |
| `color.title` | Çizgi rengi | Line colour |
| `color.pick` | Görselde çizginin rengine tıkla | Click the line's colour in the image |
| `color.tolerance` | Tolerans | Tolerance |
| `color.matches` | {{count}} piksel eşleşiyor | {{count}} matching pixels |
| `color.swatch` | Seçilen renk | Picked colour |
| `error.noPixels` | Görselin pikselleri okunamadı; renk araçları kullanılamaz. | The image pixels could not be read; colour tools are unavailable. |

- [x] **Step 1: Failing testler**
  - Araç çubuğunda "Damlalık (I)" (`aria-pressed` araçla) ve "Snap (G)" (`aria-pressed` = `snapEnabled`, tık değiştirir; görsel yokken pasif).
  - `I` → `eyedropper`; `G` → snap aç/kapa; metin alanında ve modal açıkken etkisiz.
  - `ColorCard`: yalnız Damlalık'ta; renk yokken `color.pick`; renk varken renk kutusu (`aria-label="Seçilen renk"`) ve `#ff0000` metni; "Tolerans" kaydırıcısı 0–100, değer `detect.tolerance`; değiştirmek `setTolerance`; vurgu sayısı geldiğinde "600 piksel eşleşiyor".
  - EN metinleri; `keys.test.ts` hâlâ yeşil.
- [x] **Step 2–4:** kırmızı → uygula → yeşil; `tsc -b`, `oxlint`, `build` temiz.
- [x] **Step 5: Commit** — `feat(ui): damlalık ve snap düğmeleri, renk kartı`

---

### Task 7: Uçtan uca doğrulama ve kabul

**Files:** Create `e2e/color-flow.mjs`; Modify `e2e/harness.mjs` (renkli çizgili grafik seçeneği), `docs/05-yol-haritasi.md`

- [x] **Step 1:** `harness.uploadChart(page, { line })`: eksenlere ek olarak `#d6336c` renkte, 3 px kalın, bilinen merkez hatlı bir doğru (`(200,600)–(800,250)`) ve bir sinüs eğrisi çizer (kenar yumuşatma tarayıcının kendi çizimi).
- [x] **Step 2:** `color-flow.mjs`: kalibre et → Damlalık (I) ile doğrunun üstüne tıkla → kartta renk ve "N piksel eşleşiyor" (N > 0) ve tuvalde camgöbeği vurgu pikselleri (`getImageData`) → toleransı 0'a çek (sayı azalır) ve 30'a geri al → Snap (G) aç → Nokta aracıyla doğrunun 3–6 px yanına 8 tık → otomatik kayıttan (IndexedDB) noktaları oku, her birinin doğrunun merkez hattına dik uzaklığı **≤ 0,5 px** (**kabul**) → snap kapalıyken bir tık → nokta tıklandığı yerde → boş alana snap açıkken tık → kaymaz → kalibrasyon aracında X1'i eksen çizgisinin 4 px üstüne sürükleyip bırak → eksen çizgisine oturur (kayıtta `calibration.x.p1.y` eksen merkezine ≤ 0,5 px) → EN'e geç, kart metinleri İngilizce.
- [x] **Step 3:** `node e2e/color-flow.mjs` OK; diğer üç betik hâlâ OK; ekran görüntüleri gözle doğrulanır (vurgu, snap'lenmiş noktalar).
- [x] **Step 4:** `npm test`, `npx tsc -b`, `npm run lint`, `npm run build` temiz (`dist` içinde Worker parçası var).
- [x] **Step 5:** Yol haritasında M7 "tamam". **Commit** — `test(e2e): renk ve snap akışı; M7 tamam`

## Bu planın kapsamı dışında

Arama alanı dikdörtgeni ve otomatik çıkarma (M8 — aynı Worker ve maske altyapısını kullanır); serbest çizimin snap'lenmesi; snap'in sürükleme sırasında canlı önizlemesi; renk uzayı olarak Lab/ΔE (RGB uzaklığı yeterli değilse M8'de yeniden değerlendirilir); birden çok hedef renk.
