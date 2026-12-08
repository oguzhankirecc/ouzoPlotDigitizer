# M0 + M1 — Altyapı ve Çekirdek Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Proje iskeletini kurmak ve arayüzden bağımsız, testlerle kanıtlanmış hesap çekirdeğini (kalibrasyon, spline, yay uzunluğu örnekleme, model, eklemler, komutlar, geri al, dışa aktarma, proje dosyası) yazmak.

**Architecture:** Vite + React + TypeScript uygulaması; bu planda yalnız iskelet ve i18n arayüze dokunur. Tüm iş `src/core/` altında saf TypeScript'tir: React, DOM ve Canvas'a bağımlı değildir. Model değişmez (immutable) nesnelerdir; her komut `(Project, ...) => Project` saf fonksiyonudur, geri al/yinele anlık görüntü yığınıyla çalışır. Tüm geometri **görsel piksel uzayında** saklanır; veri değerleri yalnız dışa aktarma ve gösterimde kalibrasyondan türetilir.

**Tech Stack:** Node.js LTS, Vite, React, TypeScript (strict), Vitest, @testing-library/react, jsdom, i18next, react-i18next.

**Spec:** `docs/README.md`, `docs/01-amac-ve-vizyon.md`, `docs/02-ozellikler.md`, `docs/03-teknik-mimari.md`, `docs/04-arayuz.md`, yol haritası `docs/05-yol-haritasi.md` (M0, M1).

## Global Constraints

- Sunucu yok; hiçbir kod ağa veri göndermez.
- TypeScript `strict: true`; `src/core/**` içinde `react`, `document`, `window`, `CanvasRenderingContext2D` kullanılmaz.
- Koordinatlar görsel piksel uzayında saklanır (`Vec2 = { x, y }`, y aşağı doğru artar).
- N her parçada tam sayı ve **≥ 2**; uç noktaları sayar.
- Örnekleme: eğri boyunca **eşit yay uzunluğu**, piksel uzayında ölçülür.
- Spline: **centripetal Catmull-Rom** (α = 0.5), kontrol noktalarından tam geçer.
- Eklem kuralları: doğru+eğri → doğru katı, eğri doğrunun yönüne uyar; eğri+eğri → ortalama teğet; doğru+doğru → teğet yasak; eklem yalnız doğru/spline uçlarına, her uçta en fazla bir eklem, nokta tipi ve bağımsız (detached) parçalara yeni eklem kurulmaz.
- Sıralama seri başına: `'x'` (varsayılan) veya `'path'`; eklem noktası bir kez yazılır.
- Proje dosyası: `"format": "ouzoplot"`, `"version": 1`.
- Arayüz metinleri yalnız `src/i18n/tr.json` ve `src/i18n/en.json` içinde.
- Geri al geçmişi en fazla 200 adım.
- Dışa aktarma tüm serileri içerir (görünürlük yalnız ekran içindir). Satır sonu `\r\n` (Excel uyumu).

## Review Focus

1. Log eksende 0 veya negatif kalibrasyon değeri → `NaN` değil, `CalibrationError`.
2. Ardışık iki kontrol noktası aynı yerde (çift tıklama) → spline `NaN` üretmemeli.
3. Ondalık ayırıcı ile alan ayırıcı aynı (`,` ve `,`) → bozuk CSV değil, `ExportError`.
4. Kilitli serideki noktalar taşıma komutundan etkilenmemeli.
5. Başka bir uygulamanın JSON'u veya daha yeni sürüm proje dosyası → anlaşılır `ProjectFileError`.

Her biri aşağıda ilgili görevin testlerinde yer alır.

## Dosya yapısı

```
src/
  core/
    types.ts          ortak tipler (yalnız tip)
    ids.ts            newId()
    calibration.ts    kalibrasyon dönüşümü
    sampling.ts       yay uzunluğu örnekleme
    spline.ts         centripetal Catmull-Rom
    model.ts          proje/seri oluşturma, parça örnekleri
    joints.ts         eklem kuralları ve teğetler
    commands.ts       saf düzenleme komutları
    history.ts        geri al / yinele
    export.ts         sıralama + tablo biçimlendirme
    projectFile.ts    kaydet / aç
    *.test.ts         her dosyanın yanında testi
  i18n/ index.ts tr.json en.json
  App.tsx main.tsx
```

---

### Task 1: Proje iskeleti + i18n (M0)

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig*.json`, `index.html`, `.gitignore`, `src/main.tsx`, `src/App.tsx`, `src/i18n/index.ts`, `src/i18n/tr.json`, `src/i18n/en.json`, `src/test/setup.ts`
- Test: `src/App.test.tsx`

**Interfaces:**
- Produces: `initI18n(lang?: 'tr' | 'en'): i18n` (`src/i18n/index.ts`); dil seçimi: verilmezse `localStorage['ouzo.lang']`, yoksa `navigator.language` `tr` ile başlıyorsa `tr`, değilse `en`. Dil değişince `localStorage['ouzo.lang']` yazılır.

- [ ] **Step 1: Ortam ve depo**

Run: `node --version` → `v22` veya üstü. Sonra `git init`, `npm create vite@latest . -- --template react-ts`, `npm i i18next react-i18next`, `npm i -D vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event`.
`vite.config.ts` içine `test: { environment: 'jsdom', setupFiles: './src/test/setup.ts' }`; `package.json` → `"test": "vitest run"`. `tsconfig` `strict: true`.

- [ ] **Step 2: Failing test yaz**

```tsx
// src/App.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { initI18n } from './i18n';
import App from './App';

test('Türkçe açılır ve İngilizceye geçer', async () => {
  const i18n = initI18n('tr');
  render(<I18nextProvider i18n={i18n}><App /></I18nextProvider>);
  expect(screen.getByRole('heading', { name: 'ouzoPlotDigitizer' })).toBeInTheDocument();
  expect(screen.getByText('Grafikten veriye')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'English' }));
  expect(screen.getByText('From plot to data')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Türkçe' })).toBeInTheDocument();
  expect(localStorage.getItem('ouzo.lang')).toBe('en');
});
```

- [ ] **Step 3: Çalıştır, FAIL gör** — `npm test` → `initI18n` bulunamadı.

- [ ] **Step 4: Uygula** — çeviri anahtarları: `app.tagline` (tr "Grafikten veriye", en "From plot to data"), `lang.switch` (tr "English", en "Türkçe"). `App` bir `h1` (ürün adı, çevrilmez), tagline ve dil düğmesi gösterir.

- [ ] **Step 5: `npm test` → PASS; `npm run build` hatasız.**

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: Vite + React + TS iskeleti, Vitest ve TR/EN i18n"
```

---

### Task 2: Tipler + kalibrasyon

**Files:**
- Create: `src/core/types.ts`, `src/core/ids.ts`, `src/core/calibration.ts`
- Test: `src/core/calibration.test.ts`

**Interfaces:**
- Produces (`types.ts`):

```ts
export interface Vec2 { x: number; y: number }
export type AxisScale = 'linear' | 'log';
export interface AxisCalibration { p1: Vec2; v1: number; p2: Vec2; v2: number; scale: AxisScale }
export interface Calibration { x: AxisCalibration; y: AxisCalibration }
export interface LinePart   { id: string; type: 'line';   ends: [Vec2, Vec2]; n: number; detached: Vec2[] | null }
export interface SplinePart { id: string; type: 'spline'; controls: Vec2[];   n: number; detached: Vec2[] | null }
export interface PointsPart { id: string; type: 'points'; points: Vec2[] }
export type Part = LinePart | SplinePart | PointsPart;
export type EndName = 'start' | 'end';
export type EndRef = [partId: string, end: EndName];
export type JointKind = 'corner' | 'tangent';
export interface Joint { a: EndRef; b: EndRef; kind: JointKind }
export type SortOrder = 'x' | 'path';
export interface Series { id: string; name: string; color: string; visible: boolean; locked: boolean; order: SortOrder; parts: Part[]; joints: Joint[] }
export interface ExportSettings { decimal: '.' | ','; digits: number; layout: 'wide' | 'long' }
export interface ProjectImage { name: string; dataUrl: string }
export interface Project { image: ProjectImage | null; calibration: Calibration | null; series: Series[]; export: ExportSettings }
export type PointRef =
  | { seriesId: string; partId: string; kind: 'end'; index: 0 | 1 }
  | { seriesId: string; partId: string; kind: 'control' | 'point' | 'detached'; index: number };
```

- Produces (`ids.ts`): `newId(): string` (`crypto.randomUUID()`).
- Produces (`calibration.ts`): `class CalibrationError extends Error`; `createTransform(cal: Calibration): { toData(p: Vec2): Vec2; toPixel(d: Vec2): Vec2 }`.

- [ ] **Step 1: Failing testler**

```ts
// src/core/calibration.test.ts
const lin = (p1, v1, p2, v2) => ({ p1, v1, p2, v2, scale: 'linear' as const });
const axisAligned = { x: lin({x:100,y:500},0,{x:500,y:500},10), y: lin({x:100,y:500},0,{x:100,y:100},100) };

test('eksen hizalı lineer', () => {
  const t = createTransform(axisAligned);
  const d = t.toData({ x: 300, y: 300 });
  expect(d.x).toBeCloseTo(5, 9); expect(d.y).toBeCloseTo(50, 9);
});
test('log y ekseni', () => {
  const t = createTransform({ ...axisAligned, y: { p1:{x:100,y:500}, v1:1, p2:{x:100,y:100}, v2:1000, scale:'log' } });
  expect(t.toData({ x: 300, y: 300 }).y).toBeCloseTo(31.6227766, 6);
});
test('eğik/dönük eksenler', () => {
  const t = createTransform({ x: lin({x:0,y:0},0,{x:100,y:10},10), y: lin({x:0,y:0},0,{x:-10,y:100},10) });
  const d = t.toData({ x: 47, y: 35 });
  expect(d.x).toBeCloseTo(5, 9); expect(d.y).toBeCloseTo(3, 9);
});
test('toPixel, toData tersidir (eğik + log, ortak olmayan orijin)', () => {
  const cal = { x: lin({x:20,y:400},0,{x:420,y:430},10), y: { p1:{x:30,y:410}, v1:1, p2:{x:0,y:20}, v2:1000, scale:'log' as const } };
  const t = createTransform(cal);
  for (const p of [{x:50,y:60},{x:333,y:222},{x:410,y:15}]) {
    const q = t.toPixel(t.toData(p));
    expect(q.x).toBeCloseTo(p.x, 6); expect(q.y).toBeCloseTo(p.y, 6);
  }
});
test('log eksende değer ≤ 0 → CalibrationError', () => {
  expect(() => createTransform({ ...axisAligned, y: { ...axisAligned.y, v1: 0, scale: 'log' } })).toThrow(CalibrationError);
});
test('v1 = v2 → CalibrationError', () => {
  expect(() => createTransform({ ...axisAligned, x: { ...axisAligned.x, v2: 0 } })).toThrow(CalibrationError);
});
test('paralel eksenler → CalibrationError', () => {
  expect(() => createTransform({ ...axisAligned, y: lin({x:100,y:300},0,{x:500,y:300},100) })).toThrow(CalibrationError);
});
```

- [ ] **Step 2: `npx vitest run src/core/calibration.test.ts` → FAIL**

- [ ] **Step 3: Uygula** — Algoritma (eğik eksenler için eğik izdüşüm):

```
ex = X2 − X1, ey = Y2 − Y1   (|ex × ey| ≈ 0 → paralel → hata)
toData(P):
  tx: P = X1 + tx·ex + s·ey   denkleminden (2×2 çöz)
  ty: P = Y1 + ty·ey + r·ex   denkleminden
  değer = lerp(g(v1), g(v2), t), log ise g = log10 ve sonuç 10^…
toPixel(D):
  tx, ty = D'den ters lerp
  (α, β): α·ex + β·ey = Y1 − X1   çöz
  P = X1 + tx·ex + (β + ty)·ey
```

- [ ] **Step 4: Testler PASS**
- [ ] **Step 5: Commit** — `git commit -m "feat(core): tipler ve 4 noktalı lin/log kalibrasyon"`

---

### Task 3: Yay uzunluğu örnekleme

**Files:** Create `src/core/sampling.ts` · Test `src/core/sampling.test.ts`

**Interfaces:**
- Produces: `polylineLength(poly: Vec2[]): number`; `sampleByArcLength(poly: Vec2[], n: number): Vec2[]` — tam `n` nokta, ilk ve son nokta polyline'ın uçları, aralar eşit yay uzunluğu. `n` tam sayı değil veya `< 2` → `RangeError`. Uzunluk 0 ise `n` kez ilk nokta.

- [ ] **Step 1: Failing testler**

```ts
test('düz doğru, n=3', () => {
  expect(sampleByArcLength([{x:0,y:0},{x:10,y:0}], 3)).toEqual([{x:0,y:0},{x:5,y:0},{x:10,y:0}]);
});
test('L biçimi, köşeden geçer', () => {
  const s = sampleByArcLength([{x:0,y:0},{x:10,y:0},{x:10,y:10}], 5);
  expect(s.map(p => [p.x, p.y])).toEqual([[0,0],[5,0],[10,0],[10,5],[10,10]]);
});
test('n < 2 veya kesirli → RangeError', () => {
  expect(() => sampleByArcLength([{x:0,y:0},{x:1,y:0}], 1)).toThrow(RangeError);
  expect(() => sampleByArcLength([{x:0,y:0},{x:1,y:0}], 2.5)).toThrow(RangeError);
});
test('sıfır uzunluk', () => {
  expect(sampleByArcLength([{x:3,y:4},{x:3,y:4}], 3)).toEqual([{x:3,y:4},{x:3,y:4},{x:3,y:4}]);
});
test('polylineLength', () => { expect(polylineLength([{x:0,y:0},{x:3,y:4},{x:3,y:10}])).toBe(11); });
```

- [ ] **Step 2: FAIL** → **Step 3: Uygula** → **Step 4: PASS**
- [ ] **Step 5: Commit** — `feat(core): yay uzunluğuyla örnekleme`

---

### Task 4: Centripetal Catmull-Rom spline

**Files:** Create `src/core/spline.ts` · Test `src/core/spline.test.ts`

**Interfaces:**
- Consumes: `Vec2`.
- Produces: `splineToPolyline(controls: Vec2[], opts?: { startTangent?: Vec2; endTangent?: Vec2; samplesPerSegment?: number }): Vec2[]` — varsayılan `samplesPerSegment = 32`; çıktı `controls[i]`'yi tam olarak `i·samplesPerSegment` indeksinde içerir; uzunluk `(controls.length − 1)·samplesPerSegment + 1`. 1 kontrol noktası → `[controls[0]]`. Teğetler yön vektörüdür (normalize edilir), gidiş yönündedir.

- [ ] **Step 1: Failing testler**

```ts
const C = [{x:0,y:0},{x:10,y:10},{x:20,y:0},{x:30,y:10}];
test('kontrol noktalarından tam geçer', () => {
  const p = splineToPolyline(C, { samplesPerSegment: 16 });
  expect(p).toHaveLength(49);
  C.forEach((c, i) => expect(p[i * 16]).toEqual(c));
});
test('doğrusal kontrol noktaları → düz çizgi', () => {
  const p = splineToPolyline([{x:0,y:0},{x:5,y:0},{x:20,y:0}]);
  p.forEach(q => expect(Math.abs(q.y)).toBeLessThan(1e-9));
});
test('ardışık çift nokta NaN üretmez', () => {
  const p = splineToPolyline([{x:0,y:0},{x:10,y:10},{x:10,y:10},{x:20,y:0}]);
  p.forEach(q => { expect(Number.isFinite(q.x)).toBe(true); expect(Number.isFinite(q.y)).toBe(true); });
});
test('zorlanmış başlangıç teğeti', () => {
  const p = splineToPolyline([{x:0,y:0},{x:10,y:10}], { startTangent: {x:1,y:0}, samplesPerSegment: 64 });
  const angle = Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x);
  expect(Math.abs(angle)).toBeLessThan(0.1);
});
test('x\'te geri dönen döngü çizilebilir', () => {
  const loop = [{x:0,y:0},{x:10,y:-5},{x:12,y:5},{x:0,y:8}];
  const p = splineToPolyline(loop);
  expect(Math.min(...p.slice(40).map(q => q.x))).toBeLessThan(5);
});
```

- [ ] **Step 2: FAIL**
- [ ] **Step 3: Uygula** — Barry–Goldman piramidi, düğüm aralığı `t_{i+1} = t_i + |P_{i+1} − P_i|^0.5`. Sıfır uzunluklu segment (çift nokta) doğrusal ara değerlemeyle (sabit nokta) üretilir; düğüm aralığı hesabında sıfır yerine `1e-6` kullanılır. Teğet verilmeyen uçta hayali nokta yansıtmayla: `P_{-1} = 2P_0 − P_1` (sonda simetrik). **Teğet verilen uçta o uç segment kübik Hermite ile üretilir:** başlangıçta `m0 = T̂·|P_1 − P_0|`, segmentin öbür ucundaki teğet, Catmull-Rom'un o noktadaki teğeti (2 noktalı spline'da, öbür uca da teğet verilmediyse `P_1 − P_0`). Sonda simetrik. Böylece uçtaki yön tam olarak `T̂` olur.
- [ ] **Step 4: PASS**
- [ ] **Step 5: Commit** — `feat(core): centripetal Catmull-Rom spline`

---

### Task 5: Model, eklem kuralları, parça örnekleri

**Files:** Create `src/core/model.ts`, `src/core/joints.ts` · Test `src/core/model.test.ts`, `src/core/joints.test.ts`

**Interfaces:**
- Consumes: Task 2–4.
- Produces (`model.ts`):
  - `createProject(): Project` — `image: null, calibration: null, series: [], export: { decimal: '.', digits: 6, layout: 'wide' }`.
  - `createSeries(name: string, color: string): Series` — `visible: true, locked: false, order: 'x'`, boş parça/eklem.
  - `lineOf(a: Vec2, b: Vec2, n?: number): LinePart` (varsayılan n=10), `splineOf(controls: Vec2[], n?: number): SplinePart` (varsayılan 20), `pointsOf(points: Vec2[]): PointsPart`.
  - `findPart(series: Series, partId: string): Part` (yoksa `Error`).
  - `partSamples(series: Series, partId: string): Vec2[]` — detached varsa onu; `points` → noktalar; `line` → `sampleByArcLength(ends, n)`; `spline` → `sampleByArcLength(splineToPolyline(controls, endTangents(series, partId)), n)`.
- Produces (`joints.ts`):
  - `class JointError extends Error`
  - `partEnd(part: LinePart | SplinePart, end: EndName): Vec2`
  - `outward(part: LinePart | SplinePart, end: EndName): Vec2` — uçtan dışarı bakan birim vektör, komşu kontrol noktasından (`end`: `last − prev`, `start`: `first − second`).
  - `jointAt(series: Series, ref: EndRef): Joint | undefined`
  - `canJoin(series: Series, a: EndRef, b: EndRef, kind: JointKind): boolean`
  - `endTangents(series: Series, partId: string): { startTangent?: Vec2; endTangent?: Vec2 }` — yalnız teğet eklemli spline uçları için; gidiş yönünde.

Teğet kuralı (dışa bakan vektörlerle): eklemde iki parçanın dışa bakan yönleri zıt olmalı. Diğer taraf doğruysa: spline'ın dışa bakanı `= −outward(doğru)`. İki spline ise `u = normalize(outward(A) − outward(B))`; A'nınki `u`, B'ninki `−u`. Dönüşüm: `start` ucunda `startTangent = −dışa bakan`, `end` ucunda `endTangent = dışa bakan`.

- [ ] **Step 1: Failing testler**

```ts
// joints.test.ts
const L = { ...lineOf({x:0,y:0},{x:10,y:0}), id: 'L' };
const S = { ...splineOf([{x:10,y:0},{x:20,y:10},{x:30,y:0}]), id: 'S' };
const S2 = { ...splineOf([{x:30,y:0},{x:40,y:10},{x:50,y:0}]), id: 'S2' };
const L2 = { ...lineOf({x:10,y:0},{x:10,y:10}), id: 'L2' };
const ser = (parts, joints = []) => ({ ...createSeries('A', '#000'), parts, joints });

test('doğru + spline teğet: spline doğrunun yönüne uyar', () => {
  const s = ser([L, S], [{ a: ['L','end'], b: ['S','start'], kind: 'tangent' }]);
  const t = endTangents(s, 'S').startTangent!;
  expect(t.x).toBeCloseTo(1, 9); expect(t.y).toBeCloseTo(0, 9);
});
test('spline + spline teğet: ortak ortalama teğet', () => {
  const s = ser([S, S2], [{ a: ['S','end'], b: ['S2','start'], kind: 'tangent' }]);
  const a = endTangents(s, 'S').endTangent!, b = endTangents(s, 'S2').startTangent!;
  expect(a.x).toBeCloseTo(b.x, 9); expect(a.y).toBeCloseTo(b.y, 9);
  expect(a.x).toBeCloseTo(1, 9);  // (1,-1)/√2 ile (1,1)/√2 ortalaması
});
test('doğru + doğru teğet yasak, sivri serbest', () => {
  const s = ser([L, L2]);
  expect(canJoin(s, ['L','end'], ['L2','start'], 'tangent')).toBe(false);
  expect(canJoin(s, ['L','end'], ['L2','start'], 'corner')).toBe(true);
});
test('dolu uca ikinci eklem, nokta parçası ve bağımsız parça yasak', () => {
  const P = { ...pointsOf([{x:1,y:1}]), id: 'P' };
  const D = { ...lineOf({x:0,y:0},{x:1,y:1}), id: 'D', detached: [{x:0,y:0},{x:1,y:1}] };
  const s = ser([L, S, L2, P, D], [{ a: ['L','end'], b: ['S','start'], kind: 'corner' }]);
  expect(canJoin(s, ['L','end'], ['L2','start'], 'corner')).toBe(false);
  expect(canJoin(s, ['P','start'], ['L2','start'], 'corner')).toBe(false);
  expect(canJoin(s, ['D','end'], ['L2','end'], 'corner')).toBe(false);
});

// model.test.ts
test('doğru örnekleri N uç noktaları sayar', () => {
  const s = { ...createSeries('A','#000'), parts: [{ ...lineOf({x:0,y:0},{x:10,y:0}, 3), id: 'L' }] };
  expect(partSamples(s, 'L')).toEqual([{x:0,y:0},{x:5,y:0},{x:10,y:0}]);
});
test('spline örnekleri uçlardan başlar, N adet', () => {
  const s = { ...createSeries('A','#000'), parts: [{ ...splineOf([{x:0,y:0},{x:10,y:10},{x:20,y:0}], 7), id: 'S' }] };
  const p = partSamples(s, 'S');
  expect(p).toHaveLength(7); expect(p[0]).toEqual({x:0,y:0}); expect(p[6]).toEqual({x:20,y:0});
});
test('bağımsız noktalar varsa onlar döner', () => {
  const det = [{x:1,y:1},{x:2,y:3}];
  const s = { ...createSeries('A','#000'), parts: [{ ...lineOf({x:0,y:0},{x:10,y:0}), id: 'L', detached: det }] };
  expect(partSamples(s, 'L')).toBe(det);
});
```

- [ ] **Step 2: FAIL** → **Step 3: Uygula** → **Step 4: PASS**
- [ ] **Step 5: Commit** — `feat(core): proje modeli ve eklem kuralları`

---

### Task 6: Düzenleme komutları + geri al / yinele

**Files:** Create `src/core/commands.ts`, `src/core/history.ts` · Test `src/core/commands.test.ts`, `src/core/history.test.ts`

**Interfaces:**
- Consumes: Task 2–5.
- Produces (`commands.ts`), hepsi saf, yeni `Project` döner; kilitli seride değişiklik yapan her komut projeyi **aynen** (aynı referans) döndürür:
  - `addSeries(p, s: Series)`, `addPart(p, seriesId, part: Part)`, `deletePart(p, seriesId, partId)` (parçaya ait eklemleri de siler)
  - `movePoints(p, refs: PointRef[], delta: Vec2)` — eklemli bir uç taşınınca eklemin öbür ucu da taşınır; aynı nokta iki kez taşınmaz.
  - `setPointPosition(p, ref: PointRef, pos: Vec2)` — eklemi de taşır.
  - `setN(p, seriesId, partId, n: number)` — `n` tam sayı ≥ 2 değilse `RangeError`.
  - `setDetached(p, seriesId, partId, on: boolean)` — `true`: o anki `partSamples` kopyalanır; `false`: `detached = null` (elle düzeltmeler gider; uyarı arayüzün işi).
  - `joinEnds(p, seriesId, a: EndRef, b: EndRef, kind: JointKind)` — `canJoin` değilse `JointError`; `b` ucu `a` ucunun konumuna taşınır.
  - `splitJoint(p, seriesId, jointIndex: number)`, `setJointKind(p, seriesId, jointIndex, kind)` (geçersizse `JointError`).
  - `reversePart(p, seriesId, partId)` — uçlar/kontroller/detached ters çevrilir, bu parçayı gösteren eklemlerde `start`↔`end` değişir.
  - `setOrder(p, seriesId, order: SortOrder)`.
- Produces (`history.ts`): `interface History { past: Project[]; present: Project; future: Project[] }`; `createHistory(p): History`; `apply(h, fn: (p: Project) => Project): History` (fn aynı referansı dönerse `h` aynen döner; `future` temizlenir; `past` en fazla 200); `undo(h): History`; `redo(h): History`; `canUndo(h)`, `canRedo(h)`.

- [ ] **Step 1: Failing testler**

```ts
// commands.test.ts
const base: Project = { ...createProject(), series: [{ ...createSeries('A', '#000'), id: 'A',
  parts: [{ ...lineOf({x:0,y:0},{x:10,y:0}), id: 'L' },                       // n = 10
          { ...splineOf([{x:10,y:0},{x:20,y:10},{x:30,y:0}]), id: 'S' }],
  joints: [{ a: ['L','end'], b: ['S','start'], kind: 'corner' }] }] };
test('eklemli uç taşınınca iki parça birlikte hareket eder', () => {
  const p = movePoints(base, [{ seriesId: 'A', partId: 'L', kind: 'end', index: 1 }], { x: 0, y: 2 });
  expect(findPart(p.series[0], 'L')).toMatchObject({ ends: [{x:0,y:0},{x:10,y:2}] });
  expect((findPart(p.series[0], 'S') as SplinePart).controls[0]).toEqual({ x: 10, y: 2 });
});
test('eklemin iki ucu da seçiliyse bir kez taşınır', () => {
  const p = movePoints(base, [
    { seriesId: 'A', partId: 'L', kind: 'end', index: 1 },
    { seriesId: 'A', partId: 'S', kind: 'control', index: 0 }], { x: 1, y: 0 });
  expect((findPart(p.series[0], 'S') as SplinePart).controls[0]).toEqual({ x: 11, y: 0 });
});
test('kilitli seri değişmez', () => {
  const locked = { ...base, series: [{ ...base.series[0], locked: true }] };
  expect(movePoints(locked, [{ seriesId: 'A', partId: 'L', kind: 'end', index: 0 }], { x: 5, y: 5 })).toBe(locked);
});
test('setN geçersiz → RangeError', () => { expect(() => setN(base, 'A', 'L', 1)).toThrow(RangeError); });
test('bağımsız yap / geri kapat', () => {
  const on = setDetached(base, 'A', 'L', true);
  expect(findPart(on.series[0], 'L')).toMatchObject({ detached: partSamples(base.series[0], 'L') });
  expect(findPart(setDetached(on, 'A', 'L', false).series[0], 'L')).toMatchObject({ detached: null });
});
test('reversePart eklem uç adlarını çevirir', () => {
  const p = reversePart(base, 'A', 'S');
  expect(p.series[0].joints[0].b).toEqual(['S', 'end']);
});
test('joinEnds b ucunu a ucuna taşır; doğru+doğru teğet JointError', () => { /* … iki doğru, corner → konum eşit; tangent → throw */ });

// history.test.ts
test('apply / undo / redo', () => {
  let h = createHistory(base);
  h = apply(h, p => setN(p, 'A', 'L', 5));
  expect(findPart(h.present.series[0], 'L')).toMatchObject({ n: 5 });
  h = undo(h); expect(h.present).toBe(base);
  h = redo(h); expect(findPart(h.present.series[0], 'L')).toMatchObject({ n: 5 });
});
test('değişmeyen işlem geçmişe girmez; 200 sınırı', () => {
  let h = createHistory(base);
  expect(apply(h, p => p)).toBe(h);
  for (let i = 0; i < 250; i++) h = apply(h, p => setN(p, 'A', 'L', 2 + (i % 5)));
  expect(h.past).toHaveLength(200);
});
```

`joinEnds` testinin gövdesini, yorumdaki iki iddiayla yaz.

- [ ] **Step 2: FAIL** → **Step 3: Uygula** → **Step 4: PASS**
- [ ] **Step 5: Commit** — `feat(core): düzenleme komutları ve geri al/yinele`

---

### Task 7: Dışa aktarma

**Files:** Create `src/core/export.ts` · Test `src/core/export.test.ts`

**Interfaces:**
- Consumes: Task 2, 5.
- Produces: `class ExportError extends Error`; `seriesDataPoints(p: Project, seriesId: string): Vec2[]`; `formatTable(p: Project, opts: { layout: 'wide' | 'long'; decimal: '.' | ','; digits: number; delimiter: '\t' | ',' | ';' }): string`.

Sıralama algoritması:

```
zincirler: parçaları dizideki sırayla gez; ziyaret edilmemiş bir parçadan başla.
  Başlangıç ucu: parçanın 'start' ucu eklemsizse oradan; değilse zincirin
  eklemsiz ucunu bulana kadar geri yürü (döngüyse ilk parçanın 'start'ı).
  Her parçanın örneklerini, girilen uçtan çıkılan uca doğru ekle (gerekirse ters);
  bir sonraki parçaya geçerken ortak eklem noktasını ikinci kez ekleme.
order 'path': zincirler sırayla birleştirilir.
order 'x': aynı liste x'e göre kararlı (stable) sıralanır.
Sonra her nokta calibration.toData ile veri uzayına çevrilir. calibration yoksa ExportError.
```

Biçim: sayı `toFixed(digits)`, `'.'` → `decimal`; `-0` → `0`. Satırlar `\r\n` ile ayrılır, sonda satır sonu yok. Geniş düzen başlığı her seri için `"<ad> x", "<ad> y"`; kısa seriler boş hücreyle tamamlanır. Uzun düzen başlığı `series, x, y`. `decimal === delimiter` → `ExportError`.

- [ ] **Step 1: Failing testler** (kalibrasyon: X1 (0,0)=0, X2 (1,0)=1, Y1 (0,0)=0, Y2 (0,1)=1 → piksel = veri)

```ts
// A: L (0,0)-(10,0) n=3, B: (10,0)-(20,10) n=3, L.end–B.start sivri; dizide sıra [B, L]
test('x sırası, eklem bir kez', () => {
  expect(seriesDataPoints(proj('x'), 'A').map(p => [p.x, p.y]))
    .toEqual([[0,0],[5,0],[10,0],[15,5],[20,10]]);
});
test('path sırası zincirin eklemsiz ucundan başlar', () => {
  expect(seriesDataPoints(proj('path'), 'A').map(p => [p.x, p.y]))
    .toEqual([[0,0],[5,0],[10,0],[15,5],[20,10]]);
});
test('path sırası x\'te geri dönen döngüyü korur', () => {
  // tek parça: nokta parçası [(0,0),(10,0),(10,10),(0,10)], order 'path'
  expect(seriesDataPoints(loopProj, 'A').map(p => p.x)).toEqual([0,10,10,0]);
});
test('geniş tablo, virgül ondalık, sekme', () => {
  expect(formatTable(proj('x'), { layout: 'wide', decimal: ',', digits: 1, delimiter: '\t' }))
    .toBe('A x\tA y\r\n0,0\t0,0\r\n5,0\t0,0\r\n10,0\t0,0\r\n15,0\t5,0\r\n20,0\t10,0');
});
test('uzun tablo', () => {
  expect(formatTable(proj('x'), { layout: 'long', decimal: '.', digits: 0, delimiter: ',' }).split('\r\n')[1]).toBe('A,0,0');
});
test('ondalık = ayırıcı → ExportError', () => {
  expect(() => formatTable(proj('x'), { layout: 'wide', decimal: ',', digits: 2, delimiter: ',' })).toThrow(ExportError);
});
test('kalibrasyon yok → ExportError', () => {
  expect(() => seriesDataPoints({ ...proj('x'), calibration: null }, 'A')).toThrow(ExportError);
});
test('farklı uzunlukta seriler boş hücreyle tamamlanır', () => { /* 1 noktalı ikinci seri B → 3. satır "…\t\t" ile biter */ });
```

`proj(order)`, `loopProj` yardımcılarını test dosyasında yorumdaki tarife göre yaz; son testin gövdesini yorumdaki iddiayla yaz.

- [ ] **Step 2: FAIL** → **Step 3: Uygula** → **Step 4: PASS**
- [ ] **Step 5: Commit** — `feat(core): sıralama ve tablo biçimli dışa aktarma`

---

### Task 8: Proje dosyası

**Files:** Create `src/core/projectFile.ts` · Test `src/core/projectFile.test.ts`

**Interfaces:**
- Produces: `class ProjectFileError extends Error`; `serializeProject(p: Project): string` (`{ format: 'ouzoplot', version: 1, ...p }`, 2 boşluk girinti); `parseProject(text: string): Project`.

- [ ] **Step 1: Failing testler**

```ts
test('gidiş-dönüş', () => { expect(parseProject(serializeProject(sample))).toEqual(sample); });
test('geçersiz JSON', () => { expect(() => parseProject('{')).toThrow(ProjectFileError); });
test('başka biçim', () => { expect(() => parseProject('{"format":"wpd"}')).toThrow(/ouzoplot/); });
test('daha yeni sürüm', () => {
  expect(() => parseProject(JSON.stringify({ format: 'ouzoplot', version: 2 }))).toThrow(/sürüm|version/i);
});
test('eksik alanlar → ProjectFileError', () => {
  expect(() => parseProject('{"format":"ouzoplot","version":1}')).toThrow(ProjectFileError);
});
```

`sample`: kalibrasyonlu, iki serili, bir eklemli, bir detached parçalı proje.

- [ ] **Step 2: FAIL** → **Step 3: Uygula** (alan doğrulaması: `series` dizi, her parçanın `type`'ı bilinen üç tipten biri) → **Step 4: PASS**
- [ ] **Step 5: Tüm testler** — `npm test` → hepsi PASS; `npx tsc --noEmit` hatasız.
- [ ] **Step 6: Commit** — `feat(core): sürüm kontrollü proje dosyası`

---

## Bu planın kapsamı dışında

M2–M9 (tuval, kalibrasyon arayüzü, araçlar, dışa aktarma penceresi, renk/snap, otomatik çıkarma, PWA, yayın). Her biri için ayrı plan, o aşamaya başlamadan yazılır.
