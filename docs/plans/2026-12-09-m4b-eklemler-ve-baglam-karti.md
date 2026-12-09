# M4b — Eklemler ve Bağlam Kartının Geri Kalanı Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Kullanıcı parçaları uç uca sürükle-bırakla eklemler, eklemi ayırır / tipini değiştirir; noktaları bağımsız yapar; seri sıralamasını ve parça yönünü değiştirir; seçili noktanın x/y'sini yazarak girer; eğriye çift tıkla kontrol noktası ekler. Ana akış Playwright ile doğrulanır.

**Architecture:** Çekirdekte eklem komutları (`joinEnds`, `splitJoint`, `setJointKind`, `setDetached`, `reversePart`, `setOrder`, `setPointPosition`) M1'den beri hazır ve testli; M4b onları arayüze bağlar. Çekirdeğe yalnız iki saf parça eklenir: eğriye kontrol noktası ekleme (`insertControl` + `nearestOnSpline`) ve sürükleme sonunda eklem hedefi bulma (`findJoinTarget`). Eklem oluşturma, sürükleme bırakılırken **aynı geçmiş girdisinde** yapılır. Kartlar `PartCard` içinde büyür; tek tepe noktası seçiliyken ayrı `VertexCard` x/y alanlarını verir.

**Tech Stack:** M4a yığını; yeni bağımlılık yok. E2E betiği makinede kurulu `playwright`'ı kullanır (projeye bağımlılık eklenmez).

**Spec:** `docs/02-ozellikler.md` §4.4, §6, §7, §10 (sıralama); `docs/04-arayuz.md` (bağlam kartı); yol haritası `docs/05-yol-haritasi.md` M4. M4a'dan: `docs/plans/2026-12-08-m4a-cizim-ve-secim.md` (Task 7 elle doğrulaması bu planın Task 6'sına dahil).

## Global Constraints

- Eklem yalnız doğru ve eğri **uçlarına** kurulur; nokta parçalarına ve bağımsız yapılmış parçalara kurulmaz; her uçta en fazla bir eklem; aynı parçanın iki ucu birbirine eklenmez (`canJoin`).
- **Doğru + doğru** eklem teğet olamaz; yeni eklem **sivri** başlar.
- Bağımsız yapılmış parçaya değen eklem **kilitlidir**: uçlar taşınmaz, tipi değişmez; "Ayır" ile çözülür.
- Bağımsız noktaları geri kapatmak elle düzeltmeleri siler: önce `window.confirm`, sonra tek geçmiş girdisi.
- Kilitli seriye hiçbir yazma yapılmaz; gizli seri çizilmez ve seçilemez (M4a kuralı).
- Eklem hedefi isabeti: 8 ekran px (`VERTEX_HIT`), görsel uzayına `/ scale` ile çevrilir.
- Her kullanıcı işlemi **tek** geri alma adımıdır (sürükle + eklem dahil).
- Arayüz metinleri yalnız `tr.json` / `en.json` içinde (TR + EN birlikte). `src/core/**` React/DOM'a bağımlı olmaz.
- Kısayollar odak metin alanındayken çalışmaz (x/y kutuları dahil).

## Bu planda verilen kararlar [C]

- **Eklem oluşturma:** tek bir uç tepe noktası sürüklenip bırakıldığında, bırakılan konum başka bir parçanın **eklemsiz** ucuna 8 ekran px'ten yakınsa `joinEnds(p, seriesId, hedefUç, sürüklenenUç, 'corner')` çağrılır (sürüklenen uç hedefin konumuna oturur). Birden çok öğe taşınıyorsa veya sürüklenen uç zaten eklemliyse eklem kurulmaz. Eklem kurulamazsa (bağımsız, aynı parça…) sürükleme normal taşıma olarak biter.
- **Hedef seçimi:** aynı serideki adaylar arasında en yakın olan; eşitlikte sonraki parça.
- **Eklem göstergesi:** tuvalde eklem noktasında seri renginde halka r=6 (sivri), tutamaç büyüklüğünde içi dolu elmas yerine **çift halka** r=6/r=9 (teğet). Kilitli eklem soluk (`globalAlpha .5`).
- **Eklem satırı (PartCard):** seçili doğru/eğrinin her ucu için ("Başlangıç" / "Bitiş"): eklem yoksa "—"; varsa `[Sivri | Teğet]` seçici (doğru+doğru'da Teğet pasif; kilitliyse ikisi pasif) ve "Ayır" düğmesi.
- **Bağımsız toggle:** PartCard'da onay kutusu "Noktaları bağımsız yap" (yalnız doğru/eğri). Açmak anında; kapatmak `confirm.discardDetached` onayı ister. Bağımsızken N kutusu pasif (sayı bilgi olarak kalır).
- **Sıralama:** PartCard'da, seçili parçanın serisi için `select` "Sıralama: x'e göre / Eğri boyunca" (`setOrder`). **Yönü ters çevir** düğmesi seçili parçayı çevirir (`reversePart`); tüm parça türlerinde çalışır.
- **x/y yazarak girme:** `VertexCard` — seçimde **tam bir** tepe noktası ve hiç parça yokken görünür; kalibrasyon varsa veri koordinatı (`toData`/`toPixel`), yoksa görsel pikseli. Alan Enter/blur ile uygulanır; sayı değilse eskiye döner. Tek geçmiş girdisi; eklemli uçta partneri de gider (`setPointPosition` zaten bunu yapar).
- **Kontrol noktası ekleme:** Seç aracında eğri **gövdesine çift tık** → en yakın kontrol aralığına, tıklanan noktaya en yakın eğri noktasında yeni kontrol (`insertControl`). Yeni nokta seçilir. Tutamaç üstüne çift tık, nokta/doğru üstüne çift tık hiçbir şey eklemez. Kilitli/gizli seri atlanır (isabet testi zaten atlar).
- **Eğri parçasında ara kontrol eklemek eklemleri bozmaz:** uç kontroller değişmez, eklem indeksleri uç adıyla ('start' | 'end') tutulduğundan korunur.

## Review Focus

1. Sürüklenen uç, kendi parçasının diğer ucuna veya zaten eklemli bir uca bırakılır → eklem kurulmaz, hata fırlamaz, tek geçmiş girdisi.
2. Eklem kurulduktan sonra Ctrl+Z → hem konum hem eklem birlikte geri gelir (iki ayrı adım değil).
3. Bağımsız toggle kapatılırken onay reddedilir → proje değişmez; onaylanırsa tek Ctrl+Z ile bağımsız noktalar geri gelir.
4. x/y kutusuna `"abc"`, `""`, `"1e999"` (sonsuz), log eksende çevrilemeyen değer → eski değere döner, proje `parseProject`'ten geçer.
5. Eğriye çift tık: iki kontrolün tam üstüne, eğrinin uç noktasına ve çok kısa (sıfır uzunluklu) aralığa tıklamak → yinelenen veya NaN'li kontrol oluşmaz.

Her biri aşağıda ilgili görevin testlerinde yer alır.

## Dosya yapısı

```
src/
  core/
    curveQuery.ts      nearestOnSpline (yeni)
    joinTarget.ts      findJoinTarget (yeni)
    commands.ts        + insertControl
  state/store.ts       + eklem bırakma, insertControlAt, bölme/tip, bağımsız, sıra, ters, setVertexData
  canvas/
    seriesView.ts      + drawJoints
    CanvasView.tsx     + bırakırken eklem, çift tık ile kontrol ekleme
  ui/
    PartCard.tsx       + eklem satırları, bağımsız, sıralama, ters
    VertexCard.tsx     (yeni) x/y alanları
    AppShell.tsx  AppShell.css
  i18n/tr.json en.json
e2e/main-flow.mjs      Playwright ana akış (yeni)
```

---

### Task 1: Çekirdek — eğriye kontrol ekleme ve eklem hedefi

**Files:** Create `src/core/curveQuery.ts`, `src/core/joinTarget.ts`; Modify `src/core/commands.ts`; Test `src/core/curveQuery.test.ts`, `src/core/joinTarget.test.ts`, `src/core/commands.test.ts`

**Interfaces:**
- Produces: `nearestOnSpline(series: Series, partId: string, p: Vec2): { index: number; point: Vec2; distance: number } | null` — `index` = noktanın düştüğü kontrol aralığının başlangıç kontrolü (0 … controls.length−2), `point` eğri üzerindeki en yakın nokta (eklem teğetleri dahil `endTangents` ile çizilen eğri). Spline değilse veya <2 kontrol ise `null`.
- Produces: `insertControl(p: Project, seriesId: string, partId: string, afterIndex: number, pt: Vec2): Project` — `controls` dizisine `afterIndex + 1` konumuna ekler; eğri olmayan parça veya aralık dışı indeks → `RangeError`; `pt` komşu kontrollerden birine **tam eşitse** veya sonlu değilse proje aynı referansla döner (değişmez).
- Produces: `findJoinTarget(p: Project, ref: PointRef, tol: number): { target: EndRef; moving: EndRef } | null` — `tol` görsel pikseli; `ref` bir doğru ucu veya eğri **uç** kontrolü olmalı (ara kontrol → `null`), bağımsız değil, eklemsiz; aday: aynı serideki başka doğru/eğri parçasının eklemsiz, bağımsız olmayan ucu, `tol` içinde; `canJoin(..., 'corner')` geçmeli.
- Consumes: `splineToPolyline` (`samplesPerSegment` varsayılan 32), `endTangents`, `canJoin`, `jointAt`, `vertexPosition`.

- [x] **Step 1: Failing testler**
  - `nearestOnSpline`: kontroller (0,0) (10,0) (20,0) düz; (14, 3) → `index` 1, `point.x≈14`, `distance≈3`; (4,−2) → `index` 0; doğru parçası ve noktalar parçası için `null`.
  - `insertControl`: `afterIndex=0` ile `[a,b,c]` → `[a,x,b,c]`; uç kontroller ve eklemler aynen kalır; `afterIndex=-1` ve `afterIndex=controls.length-1` → `RangeError`; `pt` bir komşuya eşit → aynı referans; kilitli seri → aynı referans; sonuç `parseProject(serializeProject(...))`'den geçer (**Review Focus 5**: `{x: NaN, y: 0}` aynı referans).
  - `findJoinTarget`: iki doğru, uçlar 5 px uzakta, `tol=8` → hedef; `tol=4` → `null`; sürüklenen uç aynı parçanın öbür ucuna yakın → `null`; hedef uç zaten eklemli → `null`; hedef parça bağımsız → `null`; sürüklenen ref eğrinin ara kontrolü → `null`; nokta parçası ucu yok → `null` (**Review Focus 1**).
- [x] **Step 2:** `npx vitest run src/core` → FAIL.
- [x] **Step 3: Uygula** — `nearestOnSpline`: polyline segmentlerine nokta-doğru parçası mesafesi; polyline indeksi `i` için `index = min(floor(i / 32), controls.length − 2)`. `insertControl` `updateSeries` kalıbını kullanır. `findJoinTarget` yalnız uç çiftleri üzerinde döner.
- [x] **Step 4:** testler yeşil; `npx tsc -b` temiz.
- [x] **Step 5: Commit** — `feat(core): eğriye kontrol noktası ekleme ve eklem hedefi bulma`

---

### Task 2: Mağaza — eklemler ve kontrol ekleme

**Files:** Modify `src/state/store.ts`; Test `src/state/joints.test.ts` (yeni)

**Interfaces:**
- Consumes: Task 1 (`findJoinTarget`, `insertControl`, `nearestOnSpline`), `joinEnds`, `splitJoint`, `setJointKind`, `JointError`.
- Produces (AppState):
  - `endMove(joinTol?: number): void` — mevcut `endMove` korunur; `joinTol` (görsel px) verilirse ve taşınan tek şey bir uç tepe noktasıysa `findJoinTarget` ile hedef aranır ve `base` üzerine **tek** `apply` ile `taşıma + joinEnds(…, 'corner')` yazılır.
  - `splitJointAt(key: PartKey, end: EndName): void` — ucun eklemini ayırır (yoksa değişmez).
  - `setJointKindAt(key: PartKey, end: EndName, kind: JointKind): void` — `JointError` (doğru+doğru teğet, kilitli) asla dışarı fırlamaz: değişmez ve `error` olarak `'error.jointNotAllowed'` set edilir.
  - `insertControlAt(key: PartKey, p: Vec2): void` — `nearestOnSpline` ile aralığı bulur, `insertControl` uygular, yeni kontrolü `selection.vertices`'a koyar (parça seçimi temizlenir).

- [x] **Step 1: Failing testler** (`createAppStore` + sahte `decode`, M4a store testleriyle aynı kalıp)
  - İki doğru, A.end ve B.start 5 px arayla; B.start seçilip `beginMove/previewMove` ile A.end konumuna yakın getirilir, `endMove(8/scale)` → `series.joints` uzunluğu 1, `kind: 'corner'`, iki uç aynı konumda; `undo()` tek adımda hem eklemi hem konumu geri alır, `history.past` uzunluğu bir artmıştır (**Review Focus 2**).
  - Sürüklenen uç kendi parçasının diğer ucuna bırakılır → eklem yok, hata yok, tek geçmiş girdisi (**Focus 1**). Zaten eklemli uca bırakma → eklem sayısı aynı.
  - İki parça seçiliyken (çoklu taşıma) bırakma → eklem kurulmaz.
  - `splitJointAt`: eklem kalkar; ikinci çağrı değişmez. `setJointKindAt` doğru+eğri → `tangent`; doğru+doğru → proje değişmez, `error === 'error.jointNotAllowed'`.
  - `insertControlAt`: 3 kontrollü eğrinin 1. aralığına (gövdeye yakın nokta) → 4 kontrol, yeni kontrol seçili; eşit noktaya ikinci çağrı → değişmez (**Focus 5**).
- [x] **Step 2:** kırmızı. **Step 3:** uygula; taşıma mantığı `endMove`'da kalır, eklem adımı yalnız `joinTol !== undefined` iken çalışır. **Step 4:** `npx vitest run src/state` yeşil, `tsc -b` temiz.
- [x] **Step 5: Commit** — `feat(state): sürükle-bırak eklem, eklem ayırma/tip ve kontrol noktası ekleme`

---

### Task 3: Mağaza — bağımsız, sıralama, yön, x/y

**Files:** Modify `src/state/store.ts`; Test `src/state/partSettings.test.ts` (yeni)

**Interfaces:**
- Consumes: `setDetached`, `reversePart`, `setOrder`, `setPointPosition`, `createTransform`.
- Produces (AppState):
  - `setPartDetached(key: PartKey, on: boolean, confirmDiscard?: () => boolean): void` — kapatırken (`on=false`, parça şu an bağımsız) `confirmDiscard` verilmişse ve `false` dönerse hiçbir şey yapmaz. Açarken veya parça zaten istenen durumdaysa değişmez.
  - `setSeriesOrder(seriesId: string, order: SortOrder): void`
  - `reverseParts(keys: PartKey[]): void` — tek geçmiş girdisi; kilitli seriyi atlar.
  - `setVertexData(ref: PointRef, field: 'x' | 'y', text: string): void` — `text`'i `parseNumber` ile çözer; sayı değilse/sonsuzsa veya kalibrasyonlu `toPixel` sonlu değilse değişmez. Kalibrasyon varsa mevcut noktanın veri koordinatında yalnız `field` değişir, `toPixel` ile geri çevrilip `setPointPosition`; yoksa görsel pikseli doğrudan.

- [x] **Step 1: Failing testler**
  - `setPartDetached(key, true)` → `detached` dolu (`partSamples` kadar); `false` + `confirmDiscard=()=>false` → proje aynı referans; `()=>true` → `detached === null`; tek `undo` bağımsız hâli geri getirir (**Focus 3**). Nokta parçasında hiçbir şey olmaz.
  - `setSeriesOrder`: `'path'` yazılır; kilitli seride de yazılır mı? **Hayır** — `setOrder` `updateSeries` kullanır, kilitliyse değişmez (test bunu sabitler).
  - `reverseParts`: doğru ucu yer değiştirir, eklem uç adları döner; iki parça tek `undo` ile geri gelir.
  - `setVertexData`: kalibresiz `('x','12.5')` → piksel x=12.5; kalibreli (x: 0→100 px… veri 0→10) veri x'i `'5'` → doğru piksel; log eksende `'0'` → değişmez; `'abc'`, `''`, `'1e999'` → değişmez ve `parseProject(serializeProject(p))` hatasız (**Focus 4**). Eklemli uçta partner de gider.
- [x] **Step 2–4:** kırmızı → uygula → yeşil; `tsc -b`, `oxlint` temiz.
- [x] **Step 5: Commit** — `feat(state): bağımsız nokta, sıralama, yön çevirme ve x/y girişi`

---

### Task 4: Tuval — eklem göstergesi, bırakırken eklem, çift tıkla kontrol ekleme

**Files:** Modify `src/canvas/seriesView.ts`, `src/canvas/renderer.ts`, `src/canvas/CanvasView.tsx`; Test `src/canvas/seriesView.test.ts`, `src/canvas/CanvasTools.test.tsx`

**Interfaces:**
- Produces: `drawJoints(ctx: CanvasRenderingContext2D, p: Project, v: Viewport, dpr: number): void` — her görünür serinin her eklemi için eklem konumunda (a ucunun konumu) halka (sivri r=6; teğet çift halka r=6 ve r=9; kilitliyse `globalAlpha=.5`); `drawScene` bunu `drawSeries`'ten sonra çağırır.
- Consumes: Task 2 `endMove(joinTol)`, `insertControlAt`; `hitTest`.

- [x] **Step 1: Failing testler**
  - `drawJoints` sahte `ctx` ile: sivri eklem 1 yay (arc) çizer r=6; teğet 2 yay (r=6 ve r=9); gizli seride çizim yok; eklemsiz projede çağrı yok.
  - `CanvasTools`: Seç aracında bir doğru ucunu başka doğru ucunun 5 px yakınına sürükleyip bırak → `series.joints.length === 1`; uzak bırak → 0 (M4a'nın sürükleme testi kalıbıyla, `getBoundingClientRect` sahtesi).
  - Eğri gövdesine `dblClick` → kontrol sayısı +1 ve yeni kontrol seçili; tutamaç üstüne `dblClick` → değişmez; doğru gövdesine `dblClick` → değişmez; kontrolün tam üstüne tık → değişmez (**Focus 5**).
- [x] **Step 2–3:** kırmızı → uygula. `CanvasView.endGesture` taşımada `s.endMove(VERTEX_HIT / s.viewport.scale)`; `onDoubleClick` Seç aracında `hitTest` → `kind==='part'` ve parça eğri ise `insertControlAt`. İki tık da normal seçim işler; çift tık seçimi bozmaz.
- [x] **Step 4:** yeşil. **Step 5: Commit** — `feat(canvas): eklem göstergesi, bırakırken eklem ve çift tıkla kontrol noktası`

---

### Task 5: Arayüz — bağlam kartı ve x/y kartı

**Files:** Modify `src/ui/PartCard.tsx`, `src/ui/AppShell.tsx`, `src/ui/AppShell.css`, `src/i18n/tr.json`, `src/i18n/en.json`; Create `src/ui/VertexCard.tsx`; Test `src/ui/PartCard.test.tsx`, `src/ui/VertexCard.test.tsx`

i18n anahtarları (TR / EN):

| anahtar | TR | EN |
|---|---|---|
| `joint.start` / `joint.end` | Başlangıç eklemi / Bitiş eklemi | Start joint / End joint |
| `joint.none` | Eklem yok | No joint |
| `joint.corner` / `joint.tangent` | Sivri / Teğet | Corner / Tangent |
| `joint.split` | Ayır | Split |
| `joint.locked` | Kilitli (bağımsız noktalar) | Locked (detached points) |
| `part.detached` | Noktaları bağımsız yap | Detach points |
| `part.reverse` | Yönü ters çevir | Reverse direction |
| `part.order` | Sıralama | Order |
| `part.orderX` | x'e göre | By x |
| `part.orderPath` | Eğri boyunca | Along the path |
| `vertex.title` | Nokta | Point |
| `vertex.x` / `vertex.y` | x değeri / y değeri | x value / y value |
| `confirm.discardDetached` | Elle yapılan düzeltmeler silinecek. Devam edilsin mi? | Manual edits will be discarded. Continue? |
| `error.jointNotAllowed` | Bu eklem tipi burada kurulamaz. | This joint type is not allowed here. |

- [x] **Step 1: Failing testler**
  - `PartCard`: eklemli doğru+eğri seçiliyken "Bitiş eklemi" satırı `Sivri` seçili; `Teğet`'e tık → `joints[0].kind === 'tangent'`; "Ayır" → `joints` boş; doğru+doğru eklemde `Teğet` seçeneği `disabled`; bağımsız parçaya değen eklemde seçiciler `disabled` ve "Kilitli" metni görünür; eklemsiz uç "Eklem yok".
  - Bağımsız onay kutusu: işaretle → `detached` dolu, N kutusu `disabled`; işareti kaldır + `window.confirm` sahte `false` → hâlâ bağımsız (**Focus 3**); `true` → `detached === null`.
  - Sıralama `select` → `order: 'path'`; "Yönü ters çevir" → uçlar yer değiştirir; nokta parçasında da çalışır.
  - `VertexCard`: tek tepe noktası seçiliyken x/y kutuları; kalibresizde piksel, kalibrelide veri değeri; `'7.25'` + Enter → konum güncellenir; `'abc'` / `''` / `'1e999'` + blur → kutu eski değere döner (**Focus 4**); parça da seçiliyse veya iki nokta seçiliyse kart yok; kısayol tuşu (`Delete`) kutuya yazarken noktayı silmez.
  - EN metinleri.
- [x] **Step 2–4:** kırmızı → uygula → yeşil; `tsc -b`, `oxlint`, `build` temiz. `PartCard` ve `VertexCard` sağ üstte `.side-cards` sütununda alt alta durur (tek noktalı seçimde ikisi de görünür).
- [x] **Step 5: Commit** — `feat(ui): eklem satırları, bağımsız toggle, sıralama, yön çevirme ve x/y kartı`

---

### Task 6: Ana akış testi ve tarayıcıda doğrulama

**Files:** Create `e2e/main-flow.mjs`; Modify `docs/05-yol-haritasi.md`, `docs/plans/2026-12-08-m4a-cizim-ve-secim.md` (Task 7'yi "M4b Task 6'da yapıldı" diye işaretle)

- [x] **Step 1:** `e2e/main-flow.mjs`: `playwright`'ı `createRequire` ile yükler (yoksa anlaşılır hata verip çıkar), `vite` dev sunucusunu başlatır, sentetik 1000×800 grafiği (M3'teki) `file-input`'a yükler. Akış: dört kalibrasyon noktası + değerler → durum çubuğunda veri koordinatı; Doğru aracıyla bir doğru; Eğri aracıyla 5 kontrol + Enter; iki parçanın N'sini 20 yap; eğri ucunu doğru ucuna sürükle → eklem; PartCard'da Teğet; ok tuşuyla bir kontrol kaydır; eğriye çift tıkla kontrol ekle; kutu seçimiyle iki nokta; Ctrl+Z zinciri. Her adımda `page.evaluate` ile değil **arayüzden** doğrular (kart metni, durum çubuğu); ekran görüntüsü `e2e/out/` (gitignore'a eklenir).
- [x] **Step 2:** M4a Task 7'nin 3. adımını (ikinci seri kilitle → kutu seçimi seçmez; gizle → çizilmez; EN'e geç) aynı betikte koş.
- [x] **Step 3:** `node e2e/main-flow.mjs` → "OK" ve çıkış kodu 0; ekran görüntülerini aç, şekillerin görsele oturduğunu ve eklem halkalarını gözle doğrula.
- [x] **Step 4:** `npm test`, `npx tsc -b`, `npm run lint`, `npm run build` hepsi temiz.
- [x] **Step 5:** Yol haritasında M4 "tamam"; M4a plan kutucukları işaretli. **Commit** — `test(e2e): M4 ana akış ve yol haritası güncellemesi`

## Bu planın kapsamı dışında

Dışa aktarma ve proje kaydetme arayüzü (M5); serbest çizim (M6); snap (M7); eklemli eğrinin kapalı döngü özel çizimi (veri tarafı M1'de var, arayüz ek bir şey yapmaz).
