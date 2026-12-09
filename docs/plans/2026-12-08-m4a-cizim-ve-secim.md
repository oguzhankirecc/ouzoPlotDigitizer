# M4a — Çizim Araçları ve Seçim Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Kullanıcı seri ekleyip yönetir; nokta, doğru ve eğri araçlarıyla şekilleri görsele oturtur; şekilleri ve noktaları tekli/çoklu/kutu seçimiyle seçip sürükler, ok tuşuyla kaydırır, siler; seçili parçanın N'ini değiştirir.

**Architecture:** Projeye yazan her işlem M1'in saf komutlarıdır (gerekenler Task 1'de eklenir). Yarım çizim (doğrunun ilk ucu, eğrinin kontrol noktaları), seçim, etkin seri ve sürükleme önizlemesi geçmişe girmeyen arayüz durumudur ve mağazada tutulur. Sürükleme boyunca proje "önizleme" olarak güncellenir ve bırakınca **tek** geçmiş girdisi olur. İsabet testi, kutu seçimi ve çizim saf fonksiyonlardır.

**Tech Stack:** M3 yığını; yeni bağımlılık yok.

**Spec:** `docs/02-ozellikler.md` §3, §4.1–4.3, §5, §7; `docs/04-arayuz.md` (sol panel, bağlam kartı, kısayollar); yol haritası `docs/05-yol-haritasi.md` M4.

## M4'ün bölünmesi [C]

M4 tek plana sığmayacak kadar büyük. İki parça, ikisi de ayrı birleştirilir:

- **M4a (bu plan):** seri paneli, nokta/doğru/eğri araçları, şekil ve nokta çizimi, seçim (tekli, Shift+tık, kutu), sürükleme, ok tuşu, silme, N (kart + `+`/`−`), kısayollar V C P L S.
- **M4b (sonraki plan):** eklem oluşturma (uç uca sürükle-bırak), ayırma, eklem tipi; bağımsız toggle (uyarıyla); sıralama ve yönü ters çevirme; x/y'yi yazarak girme; eğriye kontrol noktası ekleme; Playwright ana akış testi (yol haritasının kabul ölçütü).

## Global Constraints

- Geometri görsel piksel uzayında; isabet ve adım ölçüleri **ekran (CSS) pikseli**.
- Kilitli serinin hiçbir parçası seçilemez, taşınamaz, silinemez; gizli seri çizilmez ve seçilemez.
- Ok adımı 1 ekran px, Shift ile 10 → görselde `adım / scale`.
- N tamsayı, `2 ≤ N ≤ 1000`; `setN` arayüze asla hata fırlatmaz.
- Arayüz metinleri yalnız `tr.json` / `en.json` içinde (TR + EN birlikte).
- `src/core/**` React/DOM'a bağımlı olmaz.
- Kısayollar odak metin alanındayken çalışmaz.

## Bu planda verilen kararlar [C]

- **Araçlar:** `select | calibrate | point | line | spline`; kısayollar V C P L S.
- **Etkin seri** arayüz durumudur (projeye yazılmaz). Çizim aracı ilk kez kullanıldığında seri yoksa "Seri 1" kendiliğinden oluşur ve etkin olur. Etkin seri kilitli veya gizliyse çizim yapılmaz, kısa uyarı çıkar (`error.seriesLocked` / `error.seriesHidden`).
- **Renk paleti** (yeni seriler sırayla): `#e8590c #1971c2 #2f9e44 #9c36b5 #c92a2a #0c8599 #f08c00 #5f3dc4`.
- **Nokta aracı:** ilk tık etkin seride yeni bir nokta parçası açar; sonraki tıklar aynı parçaya ekler. Araç değişince, Esc veya Enter ile parça kapanır; sonraki tık yeni parça açar. Her tık ayrı geri alma adımı.
- **Doğru aracı:** iki tık (veya bas-sürükle-bırak) → `lineOf(a, b)` (N=10). İlk tıktan sonra imlece lastik çizgi. Uzunluğu 3 ekran px'ten kısa doğru oluşmaz.
- **Eğri aracı:** her tık kontrol noktası ekler; önizleme imlece kadar uzar. **Enter** veya **son noktaya tekrar tıklama** (çift tık dahil) bitirir; en az 2 farklı nokta gerekir. **Esc** yarım eğriyi iptal eder. Bitmiş eğri tek geçmiş girdisi olur (`splineOf`, N=20). Son noktaya 3 px'ten yakın tık yeni nokta eklemez.
- Çizilen parça bitince **seçilir** ve araç değişmez (arka arkaya çizim).
- **Çizim görünümü:** şekil serinin renginde 2 px; örnek noktalar dolu daire r=3; nokta parçasının noktaları dolu daire r=4. **Tutamaçlar** (doğru uçları, eğri kontrolleri) içi boş kare 7 px — yalnız seçili parçalar ve seçili tepe noktalarının parçaları için. Seçili tepe noktası dolu kare. Seçili parça şekli 3.5 px. Kutu seçimi kesikli dikdörtgen.
- **Seçim modeli:** `{ parts: PartKey[]; vertices: PointRef[] }`. Tepe noktası = doğru ucu, eğri kontrolü, nokta parçasının noktası, bağımsız nokta. Şeklin gövdesine tık parçayı seçer; tepe noktasına tık o noktayı. Shift ekler/çıkarır. Boş yerden sürükleme kutu seçimidir: içindeki tüm tepe noktaları (Shift ile eklenir). İsabet: tepe noktası 8 px, gövde 6 px; üstte çizilen (sonraki) önce.
- **Sürükleme:** tepe noktası sürüklenirken nokta imlecin tam altındadır (M3 dersi); gövde sürüklenirken parça tutulduğu yerden kayar. 3 px eşiği. Birden çok seçim varsa tutulan öğe seçiliyse hepsi birlikte taşınır.
- **Ok tuşu birleştirme:** aynı seçimle art arda ok basışları tek geri alma adımında birleşir; başka herhangi bir işlem birleştirmeyi bitirir (M3 "basılı ok geçmişi doldurur" bulgusu burada çözülür).
- **Silme (Delete/Backspace):** nokta parçasının noktası → çıkar; eğri kontrolü → çıkar (2'den az kalırsa parça silinir; silinen uç kontrolde eklem varsa eklem kalkar); doğru ucu veya seçili parça → parça silinir. Tek geçmiş girdisi.
- **N:** bağlam kartı (`PartCard`) tek parça seçiliyken (veya seçili tepe noktaları tek parçaya aitse) sağ üstte: tür başlığı, `−` [sayı kutusu] `+`. `+`/`−` tuşları seçili tüm doğru/eğri parçalarının N'ini 1 artırır/azaltır. Kutuda geçersiz değer (boş, harf, ondalık) kabul edilmez ve eski değere döner; aralık dışı sınıra çekilir.
- **Sol panel:** "Seriler" başlığı, her satırda renk kutusu (`input type=color`), ad (çift tıkla düzenle, Enter/blur kaydeder, boş ad eskiye döner), göz (görünür) ve kilit düğmeleri, sil (parçası varsa onay). Etkin seri vurgulu; satıra tık etkin yapar. "+ Yeni seri". Altında etkin serinin parçaları: "Doğru · N=10", "Eğri · N=20", "Noktalar · 7"; tıklayınca parça seçilir.
- **Geri al/ileri al:** yarım çizim iptal olur; seçimden artık var olmayan öğeler atılır; etkin seri yoksa ilk seri etkin olur.

## Review Focus

1. Eğride aynı noktaya tekrar tık / çift tık → yinelenen kontrol noktası veya sıfır uzunluklu parça oluşmaz; tek noktalı eğri oluşmaz.
2. Son kontrol noktası/noktayı silmek → boş veya 1 kontrollü parça kalmaz; uç kontrol silinince o uçtaki eklem kalkar, proje `parseProject`'ten geçer.
3. Kutu seçimi gizli/kilitli serilerin üstünden geçince onlardan hiçbir şey seçilmez; ok tuşu onları oynatmaz.
4. Çizim veya sürükleme sürerken Ctrl+Z/ileri al → yarım çizim iptal, seçimde ölü referans kalmaz, çizim hata vermez.
5. N kutusuna `"abc"`, `""`, `"1"`, `"0"`, `"12.5"`, `"100000"` → değer eskiye döner veya 2/1000'e çekilir; hata fırlamaz.

Her biri aşağıda ilgili görevin testlerinde yer alır.

## Dosya yapısı

```
src/
  core/
    commands.ts        + setSeriesProps, setSeriesLocked, deleteSeries, appendPoint, deleteVertices
    vertices.ts        vertexRefs, vertexPosition (yeni; commands'taki yardımcılar buraya taşınır)
  state/store.ts       araçlar, etkin seri, seçim, yarım çizim, taşıma önizlemesi, silme, N
  canvas/
    hitTest.ts         hitTest, verticesInBox (yeni)
    seriesView.ts      drawSeries, drawDrawing, drawBox (yeni)
    renderer.ts  CanvasView.tsx
  ui/
    LeftPanel.tsx      seri listesi + parça listesi
    PartCard.tsx       (yeni)
    Toolbar.tsx  useShortcuts.ts  AppShell.css
  i18n/tr.json en.json
```

---

### Task 1: Çekirdek komutlar

**Files:** Create `src/core/vertices.ts` (+ test); Modify `src/core/commands.ts` (+ test)

**Interfaces — Produces:**
- `vertices.ts`: `vertexRefs(seriesId: string, part: Part): PointRef[]` (doğru: `end` 0,1; eğri: tüm `control`; nokta parçası: tüm `point`; `detached` varsa ayrıca tüm `detached`), `vertexPosition(p: Project, ref: PointRef): Vec2 | null` (yoksa `null`), `refExists(p, ref): boolean`, `sameRef(a, b): boolean`. commands.ts'deki `vertexArray`/`getVertex` buradan kullanılır.
- `setSeriesProps(p, seriesId, props: Partial<Pick<Series, 'name' | 'color' | 'visible'>>): Project` — kilitliyken de çalışır (görünürlük/ad/renk düzenleme kilit dışıdır); değişiklik yoksa aynı proje.
- `setSeriesLocked(p, seriesId, locked: boolean): Project`.
- `deleteSeries(p, seriesId): Project`.
- `appendPoint(p, seriesId, partId, pt: Vec2): Project` — nokta parçasına ekler; kilitliyse aynı proje.
- `deleteVertices(p, refs: PointRef[]): Project` — kurallar "Silme" kararındaki gibi; aynı dizideki birden çok indeksi doğru siler (büyükten küçüğe); `detached` noktası diziden çıkar.

- [x] **Step 1: Failing testler**
  - `vertexRefs` dört parça tipi için beklenen listeler; `vertexPosition` olmayan ref'e `null`.
  - `setSeriesProps` ad/renk/görünür yazar, aynı değerde `toBe` aynı proje; kilitli seride de çalışır. `setSeriesLocked`, `deleteSeries`.
  - `appendPoint` sıraya ekler; kilitli seride değişmez.
  - `deleteVertices`: nokta parçasından iki nokta (indeks 1 ve 3) birlikte silinir; son nokta silinince parça gider; 3 kontrollü eğriden 1 kontrol → 2 kalır; 2 kontrollüden 1 → parça gider; eklemli uç kontrol silinince eklem kalkar ve sonuç `parseProject(serializeProject(...))`'ten geçer (Review Focus 2); doğru ucu → parça gider; kilitli seride değişmez.

- [x] **Step 2: Kırmızı** — `npx vitest run src/core` → FAIL.
- [x] **Step 3: Uygula.**
- [x] **Step 4: Yeşil** — aynı komut PASS; `npm test` yeşil.
- [x] **Step 5: Commit** — `feat(core): seri komutları ve tepe noktası silme`

---

### Task 2: Mağaza — araçlar, seri, seçim, çizim, taşıma

**Files:** Modify `src/state/store.ts`; Test `src/state/store.test.ts` (uzunsa `src/state/drawing.test.ts` ayrı)

**Interfaces — Consumes:** Task 1. **Produces** (`AppState`'e):
```ts
type Tool = 'select' | 'calibrate' | 'point' | 'line' | 'spline';
type PartKey = { seriesId: string; partId: string };
type Selection = { parts: PartKey[]; vertices: PointRef[] };
type Drawing = { tool: 'point'; partId: string } | { tool: 'line' | 'spline'; points: Vec2[] } | null;
activeSeriesId: string | null;
selection: Selection;
drawing: Drawing;
addSeries(name: string): void;           // adı arayüz verir (çeviri), renk paletten; yeni seri etkin olur
setActiveSeries(id: string): void;
setSeriesProps(id, props): void; setSeriesLocked(id, locked): void; deleteSeries(id): void;
drawClick(p: Vec2, screenTol: number): void;   // araca göre: nokta ekle / doğru ucu / eğri kontrolü / son noktaya tık → bitir
finishDrawing(): void;                   // Enter
cancelDrawing(): void;                   // Esc
select(sel: Selection, mode: 'replace' | 'toggle' | 'add'): void;
clearSelection(): void;
beginMove(): void; previewMove(delta: Vec2): void; endMove(): void; cancelMove(): void;
nudgeSelection(dx: number, dy: number): void;  // görsel px; birleştirmeli
deleteSelection(): void;
setPartN(key: PartKey, n: number): void;       // 2..1000'e çeker, tamsayı değilse yok sayar
stepN(dir: 1 | -1): void;                       // seçili doğru/eğri parçaları
```
- Renk = `PALETTE[series.length % 8]`.
- Çizim, etkin seri kilitli/gizliyse `error` = `error.seriesLocked`/`error.seriesHidden`, proje değişmez.
- `beginMove` geçmişi saklar; `previewMove(delta)` `present`'ı `movePoints(taban, seçimRef'leri, delta)` ile değiştirir (geçmişe eklemeden); `endMove` tabana tek `apply` yapar; `cancelMove` tabana döner.
- Seçim ref'leri: seçili tepe noktaları ∪ seçili parçaların `vertexRefs`'i (tekilleştirilmiş), kilitli/gizli serilerden olanlar atılır.
- Ok birleştirme: `lastNudge` = seçimin anahtarı; aynıysa önceki girdinin üstüne yazılır (`history.past` aynı kalır), başka her eylem `lastNudge = null` yapar.
- `undo/redo`/araç değişimi: `drawing = null`, seçim `refExists` ile budanır (Review Focus 4).

- [x] **Step 1: Failing testler**
  - `doğru: iki tık bir doğru parçası oluşturur ve seçer; seri yoksa "Seri 1" oluşur`
  - `kısa doğru (3 px altı) oluşmaz`
  - `eğri: tıklar kontrol ekler; son noktaya tık bitirir; aynı yere çift tık yinelenen nokta eklemez` (Review Focus 1) — `screenTol` ile `scale` dikkate alınır
  - `eğri tek noktayla bitirilemez; Esc iptal eder; proje değişmez`
  - `nokta aracı aynı parçaya ekler; Esc'ten sonra yeni parça açar`
  - `kilitli/gizli etkin seride çizim olmaz, hata anahtarı yazılır`
  - `beginMove/previewMove/endMove tek geçmiş girdisi; cancelMove geri döner`
  - `ok tuşu birleştirilir: üç nudge tek girdi; araya başka işlem girince yeni girdi`
  - `deleteSelection kurallarla siler ve tek girdi`
  - `setPartN sınırlar: 1→2, 100000→1000, 12.5 ve NaN yok sayılır` (Review Focus 5)
  - `geri al çizimi iptal eder ve seçimi budar` (Review Focus 4)
  - `kilitli serinin parçası seçime girmez`

- [x] **Step 2: Kırmızı** — `npx vitest run src/state` → FAIL.
- [x] **Step 3: Uygula.**
- [x] **Step 4: Yeşil** — PASS; `npm test` yeşil.
- [x] **Step 5: Commit** — `feat(state): çizim araçları, seçim ve taşıma`

---

### Task 3: İsabet testi ve çizim

**Files:** Create `src/canvas/hitTest.ts`, `src/canvas/seriesView.ts` (+ testler); Modify `src/canvas/renderer.ts`

**Interfaces — Produces:**
- `VERTEX_HIT = 8`, `BODY_HIT = 6`.
- `hitTest(p: Project, v: Viewport, screen: Vec2): { kind: 'vertex'; ref: PointRef } | { kind: 'part'; key: PartKey } | null` — yalnız görünür ve kilitsiz seriler; önce tepe noktaları (en yakın), sonra gövde (doğru: ekrandaki doğru parçası; eğri: `splineToPolyline` + `endTangents`; nokta parçası: yalnız tepe noktaları); sonra çizilen önce.
- `verticesInBox(p: Project, v: Viewport, a: Vec2, b: Vec2): PointRef[]` — ekran dikdörtgeni, görünür+kilitsiz seriler (Review Focus 3).
- `drawSeries(ctx, p, v, dpr, selection)`, `drawDrawing(ctx, drawing, cursor, color, v, dpr)`, `drawBox(ctx, a, b, dpr)`.
- `Scene`'e `project`, `selection`, `drawing`, `cursorScreen`, `box` (hepsi opsiyonel).

- [x] **Step 1: Failing testler**
  - `hitTest`: uç noktaya 8 px içi `vertex`; doğrunun ortasına 5 px `part`, 7 px `null`; üst üste iki seride sonraki kazanır; gizli ve kilitli seri `null`; nokta parçasının gövdesi yok.
  - `verticesInBox`: kutu içindeki uçlar ve kontroller; gizli/kilitli seri dışarıda; ters köşelerle (b < a) aynı sonuç.
  - `drawSeries` (sahte bağlam): gizli seri hiç `stroke` üretmez; seçili parçanın tutamaçları çizilir (`strokeRect` sayısı = tepe noktası sayısı), seçili olmayanınki çizilmez; örnek nokta sayısı kadar `arc`.
  - `drawDrawing`: doğru aracında bir nokta + imleç → bir `lineTo`; eğri aracında 2 nokta + imleç → `splineToPolyline` önizlemesi (`lineTo` > 2).

- [x] **Step 2–4:** `npx vitest run src/canvas` kırmızı → uygula → yeşil; `npm test` yeşil.
- [x] **Step 5: Commit** — `feat(canvas): seri çizimi ve isabet testi`

---

### Task 4: Tuval etkileşimi

**Files:** Modify `src/canvas/CanvasView.tsx`; Test `src/canvas/CanvasView.test.tsx` (uzunsa `CanvasTools.test.tsx`)

**Interfaces — Consumes:** Task 2 eylemleri, Task 3 `hitTest`/`verticesInBox`.

Davranış: Space/orta tuş kaydırması her şeyden önce gelir (değişmez). `calibrate` M3'teki gibi. `point/line/spline`: sol tık `drawClick(img, 3 / scale)`; doğru aracında basılı sürükleyip bırakmak ikinci ucu bırakılan yere koyar. `select`: tepe noktası/gövde isabeti → seçim (Shift: toggle); seçili öğeye basıp 3 px sürükleme → `beginMove`/`previewMove`/`endMove`, tepe noktasında `delta = imleç − noktanın başlangıcı`; boşluktan sürükleme → kutu (Shift: ekle); boşluğa tık → seçimi temizle. `pointercancel` → `cancelMove`, kutu iptal.

- [x] **Step 1: Failing testler** (`fireEvent` ile, ekran ↔ görsel `imageToScreen`)
  - `doğru aracıyla iki tık doğru çizer`; `bas-sürükle-bırak da doğru çizer`
  - `eğri aracıyla üç tık + son noktaya tık eğriyi bitirir`
  - `seç aracında uç noktayı sürükleyince nokta imlecin altına gelir, tek girdi`
  - `gövdeyi sürükleyince parça tutulduğu yerden kayar`
  - `Shift+tık seçime ekler/çıkarır`; `kutu seçimi içteki tepe noktalarını seçer`
  - `pointercancel sürüklemeyi geri alır`
  - `Space basılıyken sol tuş çizmez`

- [x] **Step 2–4:** kırmızı → uygula → yeşil; `npm test` yeşil.
- [x] **Step 5: Commit** — `feat(canvas): çizim ve seçim etkileşimi`

---

### Task 5: Kısayollar

**Files:** Modify `src/ui/useShortcuts.ts`; Test `src/ui/useShortcuts.test.tsx`

Eklenenler: `P`/`L`/`S` araçlar; `Enter` → `finishDrawing` (nokta aracında parçayı kapatır); `Esc` sırası: yarım çizim iptal → kalibrasyon seçimi → seçim temizle → `select` aracına dön; oklar: `calDraft` seçimi varsa M3 davranışı, yoksa `nudgeSelection`; `Delete`/`Backspace` → `deleteSelection`; `+`/`=` ve `-` → `stepN`.

- [x] **Step 1: Failing testler:** P/L/S; Enter eğriyi bitirir; Esc sırası; ok tuşu seçimi ekran pikseliyle kaydırır ve basılı tutma tek girdi; Delete; `+`/`−`; metin kutusunda (seri adı, N kutusu) hiçbiri çalışmaz.
- [x] **Step 2–4:** kırmızı → uygula → yeşil.
- [x] **Step 5: Commit** — `feat(ui): çizim ve seçim kısayolları`

---

### Task 6: Sol panel, bağlam kartı, araç çubuğu + kabul testi

**Files:** Modify `src/ui/LeftPanel.tsx`, `src/ui/Toolbar.tsx`, `src/ui/AppShell.tsx`, `src/ui/AppShell.css`, `src/i18n/*.json`; Create `src/ui/PartCard.tsx`; Test `src/ui/LeftPanel.test.tsx`, `src/ui/PartCard.test.tsx`, `src/ui/AppShell.test.tsx`

i18n anahtarları (TR / EN):

| anahtar | TR | EN |
|---|---|---|
| `toolbar.point` / `toolbar.line` / `toolbar.spline` | Nokta (P) / Doğru (L) / Eğri (S) | Point (P) / Line (L) / Curve (S) |
| `panel.newSeries` | + Yeni seri | + New series |
| `panel.seriesName` | Seri {{n}} | Series {{n}} |
| `panel.parts` | Parçalar | Parts |
| `panel.show` / `panel.hide` | Göster / Gizle | Show / Hide |
| `panel.lock` / `panel.unlock` | Kilitle / Kilidi aç | Lock / Unlock |
| `panel.delete` | Seriyi sil | Delete series |
| `panel.color` | Renk | Colour |
| `panel.rename` | Seri adı | Series name |
| `part.line` / `part.spline` / `part.points` | Doğru / Eğri / Noktalar | Line / Curve / Points |
| `part.summaryN` | {{type}} · N={{n}} | {{type}} · N={{n}} |
| `part.summaryCount` | {{type}} · {{count}} | {{type}} · {{count}} |
| `part.n` | Nokta sayısı (N) | Number of points (N) |
| `part.nLess` / `part.nMore` | N azalt / N artır | Decrease N / Increase N |
| `confirm.deleteSeries` | "{{name}}" serisi ve tüm parçaları silinsin mi? | Delete series "{{name}}" and all its parts? |
| `error.seriesLocked` | Etkin seri kilitli. | The active series is locked. |
| `error.seriesHidden` | Etkin seri gizli. | The active series is hidden. |

- [x] **Step 1: Failing testler**
  - `LeftPanel`: yeni seri ekler ve etkin yapar; çift tıkla ad düzenlenir, boş ad eskiye döner; renk değişir; göz/kilit düğmeleri `aria-pressed`; parçası olan seriyi silerken onay sorar (`window.confirm` sahte); parça listesi satırına tık parçayı seçer.
  - `PartCard`: tek parça seçiliyken görünür, iki parça seçiliyken görünmez; `+`/`−` düğmeleri; kutuya `'abc'`, `''`, `'12.5'` → eski değere döner, `'1'` → 2, `'100000'` → 1000 (Review Focus 5).
  - `AppShell` **kabul testi** `doğru + eğri, tek tek tıklamadan, N=20`: görsel yükle, Doğru aracıyla 2 tık, Eğri aracıyla 4 tık + Enter, her parçayı seçip kartta N=20; seride 2 parça, ikisi `n=20`, `seriesDataPoints` 40 nokta; toplam tık sayısı 8 (tek tek 40 tık yerine).
  - Araç düğmeleri `aria-pressed`; EN metinleri.

- [x] **Step 2–4:** kırmızı → uygula → yeşil; `tsc`, `oxlint`, `build` temiz.
- [x] **Step 5: Commit** — `feat(ui): seri paneli, parça kartı ve araç düğmeleri`

---

### Task 7: Tarayıcıda doğrulama

> M4b Task 6'daki `e2e/main-flow.mjs` ile yapıldı (2026-12-09).

- [x] **Step 1:** Bilinen grafiği (M3'teki 1000×800 sentetik grafik) yapıştır, kalibre et.
- [x] **Step 2:** Eğriye 5 kontrolle eğri, eksene doğru çiz; N'leri değiştir; bir ucu sürükle, bir kontrolü ok tuşuyla kaydır (basılı tut → tek Ctrl+Z geri alır); kutu seçimiyle iki noktayı seçip taşı; bir kontrolü sil.
  Expected: şekiller görsele oturur, örnek noktalar eşit aralıklı, seçim/tutamaçlar doğru, her adım tek geri alma.
- [x] **Step 3:** İkinci seri ekle, kilitle, üzerinden kutu seç → seçilmez; gizle → çizilmez. EN'e geç.
- [x] **Step 4:** Ekran görüntüsü; `task-done`.

## Bu planın kapsamı dışında

M4b'ye kalanlar (yukarıda); serbest çizim (M6); snap (M7); dışa aktarma ve proje kaydetme arayüzü (M5).
