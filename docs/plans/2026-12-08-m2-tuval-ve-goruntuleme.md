# M2 — Tuval ve Görüntüleme Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Görseli (dosya, sürükle-bırak, Ctrl+V) yükleyip tuval odaklı düzende akıcı biçimde yakınlaştırmak, kaydırmak, imlecin görsel pikselini görmek ve büyüteçle incelemek.

**Architecture:** Görüntüleme matematiği (`src/canvas/viewport.ts`, `loupe.ts`) saf TypeScript'tir ve birim testlidir. Uygulama durumu tek bir Zustand mağazasında (`src/state/store.ts`) tutulur: kalıcı proje M1'in `History`'si üzerinden, görünüm (viewport, imleç, çözülmüş görsel) geçmişe girmez. Çizim `drawScene` saf fonksiyonudur; React bileşeni yalnız olayları mağazaya iletir ve `requestAnimationFrame` ile yeniden çizer. Görsel çözme (`decodeImage`) enjekte edilir; böylece jsdom testlerinde sahte sürüm kullanılır.

**Tech Stack:** M0–M1 yığını + `zustand`. Playwright M4'te eklenir (yol haritası); M2'nin akıcılık ölçütü tarayıcı panelinde elle doğrulanır.

**Spec:** `docs/04-arayuz.md` (düzen B, büyüteç, durum çubuğu), `docs/02-ozellikler.md` §1, `docs/03-teknik-mimari.md`, yol haritası `docs/05-yol-haritasi.md` M2.

## Global Constraints

- Hiçbir kod ağa veri göndermez; görsel yalnız tarayıcı belleğinde ve proje dosyasında durur.
- Ekran ↔ görsel dönüşümü: `ekran = görsel · scale + offset` (CSS pikseli). Görsel koordinatları piksel merkezine değil piksel köşesine göre: (0,0) sol üst pikselin sol üst köşesi.
- `MIN_SCALE = 0.02`, `MAX_SCALE = 64`.
- Tuvalin iç çözünürlüğü `CSS boyutu × devicePixelRatio`; tüm etkileşim CSS pikseliyle hesaplanır.
- Arayüz metinleri yalnız `src/i18n/tr.json` / `en.json` içinde (TR + EN birlikte eklenir).
- `src/core/**` React/DOM'a bağımlı olmaz (M1 kuralı sürer).
- Ctrl+V, odak bir metin alanındayken (`input`, `textarea`, `contenteditable`) görsel yüklemez.

## Bu planda verilen kararlar [C]

- **Yeni görsel = yeni proje.** Mevcut projede kalibrasyon veya seri varsa önce onay sorulur ("Mevcut çalışma silinecek"). Görsel değiştirip çalışmayı koruma, kalibrasyon yeniden yapılacağı için anlamsız.
- **Görsel yüklenince "sığdır"** (kenarlarda 24 px boşluk).
- **Büyüteç:** imleç görselin üzerindeyken sol altta, imlecin çevresini büyütülmüş ve artı işaretli gösterir. Büyütme `max(8, scale × 2)`. (04 belgesinde "sürüklerken/kaydırırken açılır" yazıyordu; araçlar M4'te gelince o tetikleyici eklenir, M2'de hover yeterli ve kalibrasyon tıklamalarında da işe yarar.)
- **Piksel ızgarası:** `scale ≥ 16` iken görsel piksel sınırları ince çizgilerle gösterilir (piksel altı hassas yerleştirme için).
- **Yumuşatma:** `scale ≥ 4` iken `imageSmoothingEnabled = false` (pikseller keskin görünür).
- **Tekerlek yakınlaştırma:** `factor = exp(−deltaY · 0.0015)`, imlecin altındaki nokta sabit kalır.
- **Kaydırma:** Space basılıyken sürükleme veya orta fare tuşuyla sürükleme.
- **Araç çubuğu (M2):** Görsel aç · Sığdır · %100 · Yakınlaştır · Uzaklaştır. Diğer araçlar M3/M4'te eklenir.

## Review Focus

1. Odak bir metin kutusundayken Ctrl+V → metin yapıştırılır, görsel yüklenmez; panoda görsel yoksa hiçbir şey olmaz ve hata çıkmaz.
2. Art arda çok tekerlek hareketi → scale `MIN_SCALE`–`MAX_SCALE` dışına çıkmaz, `NaN`/`Infinity` olmaz.
3. Tuval alanı çok küçük veya 0 boyutlu (gizli panel, küçük pencere) → "sığdır" `NaN` veya negatif scale üretmez.
4. Görsel olmayan dosya bırakma/seçme → anlaşılır hata mesajı, mevcut proje bozulmaz.
5. Yüksek DPI ekran (devicePixelRatio = 2) → tuval iç boyutu iki katı, imleç koordinatı yine doğru görsel pikseli.

Her biri aşağıda ilgili görevin testlerinde yer alır.

## Dosya yapısı

```
src/
  canvas/
    viewport.ts        Viewport tipi + dönüşüm/zoom/sığdır matematiği
    loupe.ts           büyüteç kaynak dikdörtgeni
    renderer.ts        drawScene(ctx, …)
    imageInput.ts      dosya okuma, panodan/sürüklemeden görsel bulma, decodeImage
    CanvasView.tsx     tuval bileşeni (boyut, tekerlek, kaydırma, imleç)
    Loupe.tsx          büyüteç bileşeni
  state/
    store.ts           createAppStore, StoreProvider, useApp
  ui/
    AppShell.tsx       üst çubuk, sol panel, araç çubuğu, tuval, durum çubuğu, boş durum
    Toolbar.tsx  StatusBar.tsx  LeftPanel.tsx
  core/
    project.ts         hasWork(p)  (yeni)
  test/
    setup.ts           (+ ResizeObserver ve getContext sahteleri)
    fakeCanvas.ts      çağrıları kaydeden sahte 2D bağlam
```

---

### Task 1: Viewport matematiği

**Files:** Create `src/canvas/viewport.ts` · Test `src/canvas/viewport.test.ts`

**Interfaces:**
- Produces:

```ts
export interface Viewport { scale: number; offsetX: number; offsetY: number }
export const MIN_SCALE = 0.02, MAX_SCALE = 64, FIT_PADDING = 24;
export function imageToScreen(v: Viewport, p: Vec2): Vec2
export function screenToImage(v: Viewport, s: Vec2): Vec2
export function zoomAt(v: Viewport, screen: Vec2, factor: number): Viewport   // imleç altındaki nokta sabit, scale sınırlı
export function zoomTo(v: Viewport, screen: Vec2, scale: number): Viewport
export function panBy(v: Viewport, dx: number, dy: number): Viewport
export function fitToView(imgW: number, imgH: number, viewW: number, viewH: number): Viewport
export function wheelFactor(deltaY: number): number                            // exp(−deltaY·0.0015)
```

- [ ] **Step 1: Failing testler**

```ts
const v = { scale: 2, offsetX: 10, offsetY: 20 };
test('gidiş-dönüş', () => {
  expect(imageToScreen(v, { x: 5, y: 7 })).toEqual({ x: 20, y: 34 });
  expect(screenToImage(v, { x: 20, y: 34 })).toEqual({ x: 5, y: 7 });
});
test('zoomAt imleç altındaki görsel noktasını sabit tutar', () => {
  const z = zoomAt(v, { x: 100, y: 80 }, 3);
  expect(z.scale).toBe(6);
  const before = screenToImage(v, { x: 100, y: 80 }), after = screenToImage(z, { x: 100, y: 80 });
  expect(after.x).toBeCloseTo(before.x, 9); expect(after.y).toBeCloseTo(before.y, 9);
});
test('scale sınırları, NaN yok', () => {
  let z = v;
  for (let i = 0; i < 500; i++) z = zoomAt(z, { x: 0, y: 0 }, wheelFactor(-1000));
  expect(z.scale).toBe(MAX_SCALE);
  for (let i = 0; i < 500; i++) z = zoomAt(z, { x: 0, y: 0 }, wheelFactor(1000));
  expect(z.scale).toBe(MIN_SCALE);
  expect(Number.isFinite(z.offsetX) && Number.isFinite(z.offsetY)).toBe(true);
});
test('fitToView ortalar ve 24 px boşluk bırakır', () => {
  expect(fitToView(4000, 3000, 848, 648)).toEqual({ scale: 0.2, offsetX: 24, offsetY: 24 });
  const tall = fitToView(1000, 2000, 1048, 448);       // scale 0.2, genişlik 200 → yatay ortala
  expect(tall).toEqual({ scale: 0.2, offsetX: 424, offsetY: 24 });
});
test('çok küçük veya 0 alan → sınırlı, sonlu scale', () => {
  const f = fitToView(4000, 3000, 0, 0);
  expect(f.scale).toBe(MIN_SCALE);
  expect(Number.isFinite(f.offsetX) && Number.isFinite(f.offsetY)).toBe(true);
});
test('zoomTo ve panBy', () => {
  expect(zoomTo(v, { x: 10, y: 20 }, 1)).toEqual({ scale: 1, offsetX: 10, offsetY: 20 });
  expect(panBy(v, 5, -5)).toEqual({ scale: 2, offsetX: 15, offsetY: 15 });
});
```

- [ ] **Step 2: `npx vitest run src/canvas/viewport.test.ts` → FAIL (modül yok)**
- [ ] **Step 3: Uygula.** `fitToView`: `scale = clamp(min((viewW−48)/imgW, (viewH−48)/imgH))`, negatif/0 değerde `MIN_SCALE`; offset, görseli alanın ortasına koyar.
- [ ] **Step 4: PASS**
- [ ] **Step 5: Commit** — `feat(canvas): viewport dönüşümleri, zoom ve sığdır`

---

### Task 2: Görsel girişi + uygulama mağazası

**Files:**
- Create: `src/canvas/imageInput.ts`, `src/state/store.ts`, `src/core/project.ts`
- Test: `src/canvas/imageInput.test.ts`, `src/state/store.test.ts`, `src/core/project.test.ts`
- Modify: `package.json` (`npm i zustand`)

**Interfaces:**
- Consumes: M1 `createProject`, `createHistory`, `History`, `ProjectImage`; Task 1.
- Produces (`imageInput.ts`):
  - `class ImageInputError extends Error`
  - `firstImageFile(dt: DataTransfer | null): File | null` — `items`/`files` içinde `type` `image/` ile başlayan ilk dosya.
  - `readImageFile(file: File): Promise<ProjectImage>` — görsel değilse `ImageInputError`; `FileReader.readAsDataURL`.
  - `interface DecodedImage { width: number; height: number; source: CanvasImageSource }`
  - `decodeImage(dataUrl: string): Promise<DecodedImage>` — `new Image()`, `decode()`; çözülemezse `ImageInputError`.
- Produces (`core/project.ts`): `hasWork(p: Project): boolean` — kalibrasyon veya en az bir seri varsa `true`.
- Produces (`store.ts`):

```ts
export interface AppState {
  history: History;
  decoded: DecodedImage | null;
  viewport: Viewport;
  viewSize: { width: number; height: number };
  cursor: Vec2 | null;            // görsel pikseli; görsel dışında da değer taşır
  error: string | null;           // i18n anahtarı
  loadImage(image: ProjectImage): Promise<void>;   // çöz → yeni proje → sığdır; hata → error
  setViewSize(width: number, height: number): void;
  zoomAt(screen: Vec2, factor: number): void;
  zoomTo100(): void;               // tuval merkezine göre scale = 1
  zoomStep(dir: 1 | -1): void;     // merkez etrafında ×1.25 / ÷1.25
  panBy(dx: number, dy: number): void;
  fit(): void;
  setCursor(p: Vec2 | null): void;
  clearError(): void;
}
export function createAppStore(deps: { decode: (dataUrl: string) => Promise<DecodedImage> }): StoreApi<AppState>
export function StoreProvider(props: { store: StoreApi<AppState>; children: ReactNode }): JSX.Element
export function useApp<T>(selector: (s: AppState) => T): T
```

Hata anahtarları: `error.notImage`, `error.decodeFailed`.

- [ ] **Step 1: Failing testler**

```ts
// imageInput.test.ts
test('firstImageFile görseli seçer, metni atlar', () => {
  const dt = new DataTransfer();
  dt.items.add(new File(['x'], 'a.txt', { type: 'text/plain' }));
  dt.items.add(new File(['x'], 'b.png', { type: 'image/png' }));
  expect(firstImageFile(dt)?.name).toBe('b.png');
  expect(firstImageFile(null)).toBeNull();
});
test('readImageFile data URL döner', async () => {
  const img = await readImageFile(new File([new Uint8Array([137, 80])], 'fig.png', { type: 'image/png' }));
  expect(img.name).toBe('fig.png'); expect(img.dataUrl.startsWith('data:image/png;base64,')).toBe(true);
});
test('görsel olmayan dosya → ImageInputError', async () => {
  await expect(readImageFile(new File(['x'], 'a.pdf', { type: 'application/pdf' }))).rejects.toThrow(ImageInputError);
});

// project.test.ts
test('hasWork', () => {
  expect(hasWork(createProject())).toBe(false);
  expect(hasWork({ ...createProject(), series: [createSeries('A', '#000')] })).toBe(true);
});

// store.test.ts
const fakeDecode = async () => ({ width: 4000, height: 3000, source: {} as CanvasImageSource });
const img = { name: 'fig.png', dataUrl: 'data:image/png;base64,AA' };
test('loadImage yeni proje kurar ve sığdırır', async () => {
  const s = createAppStore({ decode: fakeDecode });
  s.getState().setViewSize(848, 648);
  await s.getState().loadImage(img);
  expect(s.getState().history.present.image).toEqual(img);
  expect(s.getState().history.past).toHaveLength(0);
  expect(s.getState().viewport).toEqual({ scale: 0.2, offsetX: 24, offsetY: 24 });
});
test('çözme hatası → error, proje değişmez', async () => {
  const s = createAppStore({ decode: async () => { throw new ImageInputError('bad'); } });
  const before = s.getState().history;
  await s.getState().loadImage(img);
  expect(s.getState().error).toBe('error.decodeFailed');
  expect(s.getState().history).toBe(before);
});
test('zoomStep ve zoomTo100 tuval merkezini sabit tutar', async () => {
  const s = createAppStore({ decode: fakeDecode });
  s.getState().setViewSize(848, 648); await s.getState().loadImage(img);
  s.getState().zoomTo100();
  expect(s.getState().viewport.scale).toBe(1);
  const c = screenToImage(s.getState().viewport, { x: 424, y: 324 });
  s.getState().zoomStep(1);
  const c2 = screenToImage(s.getState().viewport, { x: 424, y: 324 });
  expect(c2.x).toBeCloseTo(c.x, 9); expect(s.getState().viewport.scale).toBeCloseTo(1.25, 9);
});
```

- [ ] **Step 2: FAIL** → **Step 3: Uygula** (`createStore` from `zustand/vanilla`, `useStore` ile `useApp`; `decodeImage`'ın jsdom'da çalışması beklenmez, testlerde enjekte edilir) → **Step 4: PASS**
- [ ] **Step 5: Commit** — `feat(state): görsel girişi ve uygulama mağazası`

---

### Task 3: Çizici (drawScene)

**Files:**
- Create: `src/canvas/renderer.ts`, `src/test/fakeCanvas.ts`
- Test: `src/canvas/renderer.test.ts`

**Interfaces:**
- Produces: `drawScene(ctx: CanvasRenderingContext2D, scene: { width: number; height: number; dpr: number; viewport: Viewport; image: DecodedImage | null }): void`; `BACKGROUND = '#e9ebef'`.
- Produces (`fakeCanvas.ts`): `createFakeContext(): CanvasRenderingContext2D & { calls: Array<[string, ...unknown[]]>; props: Record<string, unknown> }` — her metot çağrısını `calls`'a, `imageSmoothingEnabled`/`fillStyle`/`strokeStyle`/`lineWidth` atamalarını `props`'a yazar.

- [ ] **Step 1: Failing testler**

```ts
const image = { width: 400, height: 300, source: {} as CanvasImageSource };
test('arka plan + dönüşümlü görsel', () => {
  const ctx = createFakeContext();
  drawScene(ctx, { width: 800, height: 600, dpr: 2, viewport: { scale: 0.5, offsetX: 10, offsetY: 20 }, image });
  expect(ctx.calls).toContainEqual(['fillRect', 0, 0, 800, 600]);
  expect(ctx.calls).toContainEqual(['setTransform', 1, 0, 0, 1, 20, 40]);   // dpr·scale, dpr·offset
  expect(ctx.calls).toContainEqual(['drawImage', image.source, 0, 0]);
  expect(ctx.props.imageSmoothingEnabled).toBe(true);
});
test('scale ≥ 4 → yumuşatma kapalı', () => {
  const ctx = createFakeContext();
  drawScene(ctx, { width: 100, height: 100, dpr: 1, viewport: { scale: 4, offsetX: 0, offsetY: 0 }, image });
  expect(ctx.props.imageSmoothingEnabled).toBe(false);
});
test('scale ≥ 16 → piksel ızgarası, altında yok', () => {
  const at = (scale: number) => { const c = createFakeContext(); drawScene(c, { width: 100, height: 100, dpr: 1, viewport: { scale, offsetX: 0, offsetY: 0 }, image }); return c.calls.filter(k => k[0] === 'stroke').length; };
  expect(at(16)).toBeGreaterThan(0); expect(at(8)).toBe(0);
});
test('görsel yoksa yalnız arka plan', () => {
  const ctx = createFakeContext();
  drawScene(ctx, { width: 10, height: 10, dpr: 1, viewport: { scale: 1, offsetX: 0, offsetY: 0 }, image: null });
  expect(ctx.calls.some(c => c[0] === 'drawImage')).toBe(false);
});
```

- [ ] **Step 2: FAIL** → **Step 3: Uygula** — ızgara yalnız görünür görsel pikselleri için çizilir (ekran dışı satır/sütun atlanır), çizgi 1 aygıt pikseli, `rgba(0,0,0,0.15)`. → **Step 4: PASS**
- [ ] **Step 5: Commit** — `feat(canvas): sahne çizici, keskin piksel ve ızgara`

---

### Task 4: Tuval bileşeni

**Files:**
- Create: `src/canvas/CanvasView.tsx` · Modify: `src/test/setup.ts` · Test: `src/canvas/CanvasView.test.tsx`

**Interfaces:**
- Consumes: Task 1–3, `useApp`.
- Produces: `CanvasView()` — kapsayıcısını dolduran `<canvas data-testid="main-canvas" tabIndex={0}>`; `ResizeObserver` ile `setViewSize`; iç boyut `round(css × devicePixelRatio)`; durum değişince `requestAnimationFrame` ile `drawScene`; tekerlek → `zoomAt(local, wheelFactor(deltaY))` (`preventDefault`); `pointermove` → `setCursor(screenToImage(local))`; `pointerleave` → `setCursor(null)`; Space basılıyken veya orta tuşla sürükleme → `panBy`; `getContext` `null` dönerse çizim atlanır.
- `setup.ts`: `ResizeObserver` sahtesi (gözlenen öğeye `observe` anında `{ contentRect: { width: 800, height: 600 } }` bildirir) ve `HTMLCanvasElement.prototype.getContext` → `createFakeContext()`.

- [ ] **Step 1: Failing testler** (yardımcı: `renderWithStore()` — sahte `decode` ile mağaza kurar, 4000×3000 görsel yükler, `StoreProvider` içinde `CanvasView` render eder)

```ts
test('tuval boyutu mağazaya ve DPR ile iç çözünürlüğe yansır', async () => {
  window.devicePixelRatio = 2;
  const { store, canvas } = await renderWithStore();
  expect(store.getState().viewSize).toEqual({ width: 800, height: 600 });
  expect([canvas.width, canvas.height]).toEqual([1600, 1200]);
  window.devicePixelRatio = 1;
});
test('imleç görsel pikseline çevrilir, ayrılınca null', async () => {
  const { store, canvas } = await renderWithStore();
  const v = store.getState().viewport;
  fireEvent.pointerMove(canvas, { clientX: v.offsetX + 10 * v.scale, clientY: v.offsetY + 20 * v.scale });
  expect(store.getState().cursor!.x).toBeCloseTo(10, 6); expect(store.getState().cursor!.y).toBeCloseTo(20, 6);
  fireEvent.pointerLeave(canvas);
  expect(store.getState().cursor).toBeNull();
});
test('tekerlek imleç etrafında yakınlaştırır', async () => {
  const { store, canvas } = await renderWithStore();
  const s0 = store.getState().viewport.scale;
  fireEvent.wheel(canvas, { deltaY: -100, clientX: 300, clientY: 200 });
  expect(store.getState().viewport.scale).toBeCloseTo(s0 * Math.exp(0.15), 9);
});
test('Space + sürükleme kaydırır; Space yokken sol tuş kaydırmaz', async () => {
  const { store, canvas } = await renderWithStore();
  const o = store.getState().viewport;
  fireEvent.pointerDown(canvas, { button: 0, clientX: 100, clientY: 100 });
  fireEvent.pointerMove(canvas, { buttons: 1, clientX: 130, clientY: 90 });
  fireEvent.pointerUp(canvas, { button: 0 });
  expect(store.getState().viewport.offsetX).toBe(o.offsetX);
  fireEvent.keyDown(window, { code: 'Space' });
  fireEvent.pointerDown(canvas, { button: 0, clientX: 100, clientY: 100 });
  fireEvent.pointerMove(canvas, { buttons: 1, clientX: 130, clientY: 90 });
  fireEvent.pointerUp(canvas, { button: 0 });
  fireEvent.keyUp(window, { code: 'Space' });
  expect(store.getState().viewport.offsetX).toBe(o.offsetX + 30);
  expect(store.getState().viewport.offsetY).toBe(o.offsetY - 10);
});
test('orta tuşla sürükleme kaydırır', async () => {
  const { store, canvas } = await renderWithStore();
  const o = store.getState().viewport;
  fireEvent.pointerDown(canvas, { button: 1, clientX: 0, clientY: 0 });
  fireEvent.pointerMove(canvas, { buttons: 4, clientX: 5, clientY: 5 });
  expect(store.getState().viewport.offsetX).toBe(o.offsetX + 5);
});
```

- [ ] **Step 2: FAIL** → **Step 3: Uygula** (Space metin alanında basılıyorsa yok sayılır; kaydırma sırasında imleç `grabbing`) → **Step 4: PASS**
- [ ] **Step 5: Commit** — `feat(canvas): tuval bileşeni — boyut, tekerlek zoom, kaydırma, imleç`

---

### Task 5: Büyüteç

**Files:** Create `src/canvas/loupe.ts`, `src/canvas/Loupe.tsx` · Test `src/canvas/loupe.test.ts`, `src/canvas/Loupe.test.tsx`

**Interfaces:**
- Produces: `LOUPE_SIZE = 140` (CSS px); `loupeScale(viewScale: number): number` (= `max(8, viewScale·2)`); `loupeSource(center: Vec2, scale: number, size = LOUPE_SIZE): { sx: number; sy: number; sw: number; sh: number }` (merkez `center`, kenar `size/scale` görsel pikseli); `Loupe()` bileşeni — `cursor` görselin içindeyse (0 ≤ x < width, 0 ≤ y < height) `data-testid="loupe"` olan bir tuval gösterir, değilse hiçbir şey; kaynak dikdörtgeni `drawImage(source, sx, sy, sw, sh, 0, 0, size, size)` ile çizer (yumuşatma kapalı) ve ortasına artı işareti koyar.

- [ ] **Step 1: Failing testler**

```ts
test('loupeScale', () => { expect(loupeScale(0.2)).toBe(8); expect(loupeScale(10)).toBe(20); });
test('loupeSource merkezlenir', () => {
  expect(loupeSource({ x: 100, y: 50 }, 10)).toEqual({ sx: 93, sy: 43, sw: 14, sh: 14 });
});
// Loupe.test.tsx
test('imleç görselin içindeyse görünür, dışındaysa gizli', async () => {
  const { store } = await renderLoupeWithStore();          // 4000×3000 sahte görsel
  act(() => store.getState().setCursor({ x: 10, y: 10 }));
  expect(screen.getByTestId('loupe')).toBeInTheDocument();
  act(() => store.getState().setCursor({ x: -5, y: 10 }));
  expect(screen.queryByTestId('loupe')).toBeNull();
});
```

- [ ] **Step 2: FAIL** → **Step 3: Uygula** → **Step 4: PASS**
- [ ] **Step 5: Commit** — `feat(canvas): büyüteç`

---

### Task 6: Uygulama kabuğu (düzen B) + görsel yükleme akışları

**Files:**
- Create: `src/ui/AppShell.tsx`, `src/ui/Toolbar.tsx`, `src/ui/StatusBar.tsx`, `src/ui/LeftPanel.tsx`, `src/ui/AppShell.css`
- Modify: `src/App.tsx` (AppShell'i gösterir), `src/main.tsx` (gerçek `decodeImage` ile mağaza + `StoreProvider`), `src/i18n/tr.json`, `src/i18n/en.json`, `src/App.test.tsx` (sağlayıcıyla sarılır; mevcut dil testi korunur)
- Test: `src/ui/AppShell.test.tsx`

**Interfaces:**
- Consumes: Task 2–5.
- Düzen (04 belgesi, seçenek B): üst çubuk (ürün adı, `Görsel aç` dosya girdisi, dil düğmesi), sol panel (`Seriler` başlığı + "Henüz seri yok"), ortada tuval + üstünde yüzen araç çubuğu, sol altta büyüteç, altta durum çubuğu.
- Durum çubuğu: imleç `x 123.4 · y 56.7 px` (1 ondalık; imleç yoksa `—`), zoom `status.zoom` ile (TR `%20`, EN `20%`; tam sayı yüzde, yalnız görsel varken), kalibrasyon durumu (`Kalibre değil`).
- `renderWithStore`/`renderShell` yardımcılarında görsel, `CanvasView` render edildikten (görünüm boyutu 800×600 bilindikten) **sonra** yüklenir.
- Boş durum (görsel yok): tuval alanında "Görseli buraya sürükle, Ctrl+V ile yapıştır veya aç" ve bir "Görsel aç" düğmesi.
- Görsel alma yolları: dosya girdisi, tuval alanına bırakma (`drop`), pencerede `paste` (odak metin alanındaysa yok sayılır). Hepsi `firstImageFile` → `readImageFile` → (`hasWork` ise `window.confirm(t('confirm.replaceWork'))`) → `loadImage`. Hata `role="alert"` ile gösterilir, kapatma düğmesi `clearError`.

Yeni i18n anahtarları (TR / EN):

| Anahtar | TR | EN |
|---|---|---|
| `toolbar.open` | Görsel aç | Open image |
| `toolbar.fit` | Sığdır | Fit |
| `toolbar.actual` | %100 | 100% |
| `toolbar.zoomIn` | Yakınlaştır | Zoom in |
| `toolbar.zoomOut` | Uzaklaştır | Zoom out |
| `panel.series` | Seriler | Series |
| `panel.noSeries` | Henüz seri yok | No series yet |
| `empty.hint` | Görseli buraya sürükle, Ctrl+V ile yapıştır veya aç | Drop an image here, paste with Ctrl+V, or open one |
| `status.noCursor` | — | — |
| `status.zoom` | %{{value}} | {{value}}% |
| `status.notCalibrated` | Kalibre değil | Not calibrated |
| `confirm.replaceWork` | Yeni görsel mevcut çalışmayı silecek. Devam edilsin mi? | A new image will discard the current work. Continue? |
| `error.notImage` | Bu dosya bir görsel değil. | This file is not an image. |
| `error.decodeFailed` | Görsel açılamadı. | The image could not be opened. |
| `error.dismiss` | Kapat | Dismiss |

- [ ] **Step 1: Failing testler** (yardımcı: `renderShell(lang)` — sahte `decode` (4000×3000) ile mağaza, `initI18n(lang)`, `AppShell`)

```ts
test('boş durum ve durum çubuğu', () => {
  renderShell('tr');
  expect(screen.getByText('Görseli buraya sürükle, Ctrl+V ile yapıştır veya aç')).toBeInTheDocument();
  expect(screen.getByText('Kalibre değil')).toBeInTheDocument();
  expect(screen.getByText('Henüz seri yok')).toBeInTheDocument();
});
test('Ctrl+V ile görsel yüklenir; zoom yüzdesi görünür', async () => {
  const { store } = renderShell('tr');
  const dt = new DataTransfer(); dt.items.add(new File([new Uint8Array([1])], 'p.png', { type: 'image/png' }));
  fireEvent.paste(window, { clipboardData: dt });
  await waitFor(() => expect(store.getState().history.present.image?.name).toBe('p.png'));
  expect(screen.getByText(/^%\d+$/)).toBeInTheDocument();
});
test('metin kutusundayken yapıştırma görsel yüklemez', async () => {
  const { store } = renderShell('tr');
  const input = document.createElement('input'); document.body.appendChild(input); input.focus();
  const dt = new DataTransfer(); dt.items.add(new File([new Uint8Array([1])], 'p.png', { type: 'image/png' }));
  fireEvent.paste(input, { clipboardData: dt });
  await new Promise(r => setTimeout(r, 20));
  expect(store.getState().history.present.image).toBeNull();
  input.remove();
});
test('panoda görsel yoksa sessizce yok sayılır', async () => {
  const { store } = renderShell('tr');
  const dt = new DataTransfer(); dt.setData('text/plain', 'merhaba');
  fireEvent.paste(window, { clipboardData: dt });
  await new Promise(r => setTimeout(r, 20));
  expect(store.getState().history.present.image).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
});
test('görsel olmayan dosya bırakılınca hata gösterilir, proje bozulmaz', async () => {
  const { store } = renderShell('tr');
  const dt = new DataTransfer(); dt.items.add(new File(['x'], 'a.pdf', { type: 'application/pdf' }));
  fireEvent.drop(screen.getByTestId('canvas-area'), { dataTransfer: dt });
  expect(await screen.findByRole('alert')).toHaveTextContent('Bu dosya bir görsel değil.');
  expect(store.getState().history.present.image).toBeNull();
});
test('mevcut çalışma varken onay reddedilirse görsel değişmez', async () => {
  const { store } = renderShell('tr');
  /* mağazaya bir seri içeren proje kur (history.present = { ...createProject(), image: eski, series: [seri] }) */
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  /* p.png yapıştır */
  await new Promise(r => setTimeout(r, 20));
  expect(confirm).toHaveBeenCalledWith('Yeni görsel mevcut çalışmayı silecek. Devam edilsin mi?');
  expect(store.getState().history.present.image?.name).toBe('eski.png');
});
test('İngilizce arayüz', () => {
  renderShell('en');
  expect(screen.getByRole('button', { name: 'Fit' })).toBeInTheDocument();
  expect(screen.getByText('Not calibrated')).toBeInTheDocument();
});
```

Son iki testteki yorumlu adımları yorumdaki tarife göre yaz. Mağazaya proje kurmak için `store.setState({ history: createHistory(proje) })` kullan.

- [ ] **Step 2: FAIL** → **Step 3: Uygula** — stil: açık tema, `04-arayuz.md` taslağındaki renkler (`--acc: #e8590c`, panel beyaz, tuval arka planı `#e9ebef`); sol panel 180 px; araç çubuğu tuvalin üst ortasında yüzer. → **Step 4: PASS**
- [ ] **Step 5: Tüm paket** — `npm test` PASS, `npx tsc -b` hatasız, `npm run lint` uyarısız, `npm run build` başarılı.
- [ ] **Step 6: Commit** — `feat(ui): tuval odaklı uygulama kabuğu ve görsel yükleme`

---

### Task 7: Tarayıcıda doğrulama (akıcılık ölçütü)

**Files:** Create `.claude/launch.json` (`npm run dev`, port 5173)

- [ ] **Step 1:** Geliştirme sunucusunu tarayıcı panelinde aç.
- [ ] **Step 2:** Sayfada JavaScript ile 4000×3000 bir test görseli üret (gradyan + 50 px ızgara + birkaç eğri), `DataTransfer` ile `paste` olayı göndererek yükle.
Expected: görsel sığdırılmış görünür, durum çubuğunda zoom yüzdesi.
- [ ] **Step 3:** 40 tekerlek olayı (yakınlaştır + uzaklaştır) ve Space+sürükleme ile kaydırma gönder; her olaydan sonraki `drawScene` süresini `performance.now()` ile ölç (geçici, ölçüm sonrası silinen bir konsol betiğiyle; ürün koduna ölçüm kancası eklenmez).
Expected: kare başına çizim < 16 ms; ekran görüntüsünde `scale ≥ 16`'da piksel ızgarası, imleç görselin üzerindeyken sol altta büyüteç.
- [ ] **Step 4:** Dil düğmesiyle İngilizceye geç; metinler değişir.
- [ ] **Step 5: Commit** — `chore: önizleme yapılandırması`

---

## Bu planın kapsamı dışında

Kalibrasyon aracı (M3), çizim/seçim araçları ve bağlam kartı (M4), dışa aktarma penceresi ve proje kaydet/aç arayüzü (M5).
