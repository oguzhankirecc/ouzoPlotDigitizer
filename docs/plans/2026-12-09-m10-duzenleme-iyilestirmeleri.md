# M10 — Düzenleme İyileştirmeleri Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** v1.0 sonrası kullanıcı geri bildirimi: (1) ok tuşuyla ince ayar yaparken köşedeki büyüteç
kaydırılan noktayı gösterir; (2) kalibrasyon noktaları Seç aracında da görünür, tıklanınca etkinleşir,
sürüklenir ya da ok tuşuyla taşınır; (3) veri noktaları çizim araçlarındayken de tıklanınca etkinleşip
düzenlenebilir; (4) Ctrl+Z bir eğriyi bütün olarak değil nokta nokta geri alır; (5) isteğe bağlı,
tüm araç ve kısayolları adım adım gösteren bir eğitim turu.

**Architecture:** Büyüteç `cursor` yerine `focus ?? cursor` izler; `focus` ok tuşuyla kaydırmada
kaydırılan noktanın görsel konumudur ve fare hareket edince silinir. Kalibrasyon işaretleri Seç
aracında projenin kalibrasyonundan çizilir; bir işarete basmak Kalibre aracına geçirir, o noktayı
seçer ve sürüklemeyi aynı hareketle sürdürür. Nokta/Doğru/Eğri araçlarında boşta basılan bir köşe
noktası seçim aracındaki "taşı" hareketini başlatır. Geri alma: yarım çizim önce nokta nokta geri
alınır (yinele ile geri gelir); bitmiş bir eğri geçmişe kontrol noktası başına bir adım olarak yazılır.
Tur, durumu store'da (`tourStep`) tutan, modal olmayan bir kart; her adım bir arayüz öğesini
(`data-tour`) vurgular ve gerekirse aracı değiştirir.

**Tech Stack:** M9 yığını; yeni bağımlılık yok.

**Spec:** `docs/05-yol-haritasi.md` M10.

## Global Constraints

- Proje dosya biçimi değişmez. Arayüz metinleri yalnız `tr.json` / `en.json` (anahtar kümeleri eşit).
- Mevcut davranışlar bozulmaz: Kalibre aracındaki tıklama/sürükleme/ok tuşu, Seç aracı, serbest çizim
  ve otomatik çıkarma tek geri alma adımı olarak kalır.
- Kabul: tüm birim testleri, lint, `tsc -b`, derleme ve e2e betikleri (yeni `e2e/edit-flow.mjs` dahil) geçer.

## Bu planda verilen kararlar [C]

- **Büyüteç odağı:** `nudgeCal` / `nudgeSelection` sonrası `focus` = kaydırılan kalibrasyon noktası ya
  da seçimin ilk köşe noktası. `setCursor` (fare hareketi) `focus`'u siler. Odak, imleç tuvalin
  dışındayken de büyüteci gösterir. Araç değişince ve seçim temizlenince silinir.
- **Kalibrasyon düzenleme:** İşaretler yalnız Seç ve Kalibre araçlarında çizilir (Seç aracında
  seçilmemiş görünümde). Seç aracında işarete basma = `editCalPoint(slot)` (Kalibre aracına geç +
  noktayı seç) + sürükleme. Kalibre aracındaki mevcut davranış aynen kalır. Veri noktası ile
  kalibrasyon işareti üst üste gelirse veri noktası önceliklidir (Seç aracının asıl işi veri).
- **Çizim araçlarında nokta düzenleme:** Nokta aracında her zaman, Doğru/Eğri araçlarında yalnız yarım
  çizim yokken, bir köşe noktasının `VERTEX_HIT` (8 px) içine basmak yeni nokta koymaz; o noktayı seçer,
  sürüklenirse taşır (snap ve uç birleştirme Seç aracındaki gibi). Gövdeye (çizgiye) basmak eskisi gibi
  yeni nokta koyar. Serbest çizim değişmez. Nokta aracıyla konan nokta artık tüm parçayı değil yalnız
  o noktayı seçer; böylece ok tuşu yalnız onu kaydırır.
- **Nokta nokta geri alma:**
  - Yarım Doğru/Eğri: Ctrl+Z son tıklanan noktayı siler (tek nokta kalmışsa çizimi iptal eder);
    Ctrl+Y/Ctrl+Shift+Z geri getirir. Yeni bir tıklama bu yineleme yığınını temizler.
  - Bitmiş Eğri: geçmişe "ilk iki kontrol", sonra her kontrol için bir adım yazılır; Ctrl+Z son kontrolü
    kaldırır, ilk iki kontrolden sonra eğri tamamen gider. Yeni seri aynı ilk adımda eklenir.
  - Nokta aracı: her nokta zaten bir adımdı; geri alınca çizim kopmaz, bir sonraki tıklama aynı
    parçaya eklenir (parça hâlâ varsa).
  - Doğru (iki nokta), serbest çizim (tek hareket) ve otomatik çıkarma tek adım kalır.
- **Eğitim turu:** Yardım penceresinde ve boş ekranda "Eğitim turunu başlat". Görsel yoksa önce örnek
  proje yüklenir. 15 adım: hoş geldin, görsel aç, kalibrasyon, seç ve düzenle (sürükle, ok tuşu, büyüteç,
  Delete), nokta, doğru, eğri (Enter / çift tıklama), serbest çizim, renk seçici, otomatik çıkarma, snap,
  seriler paneli, geri al/yinele, yakınlaştırma ve kaydırma, dosya (kaydet/dışa aktar). Kart modal değil
  (kullanıcı adım sırasında aracı deneyebilir); İleri / Geri / Bitir, ilerleme "3 / 15". Vurgulanan öğe
  `data-tour` özniteliğiyle bulunur ve çerçevelenir; kart öğenin altına (yer yoksa üstüne) konur,
  hedefsiz adımlarda ortada durur. Tur görünürken kısayollar çalışır; kartın içindeyken Esc turu kapatır.

## Review Focus

1. Odak/imleç geçişi: fare oynayınca büyüteç tekrar imleci izler; odak eski bir noktada asılı kalmaz.
2. Seç aracında kalibrasyon işaretine basıp sürükleme tek geri alma adımı; veri noktası önceliği.
3. Çizim araçlarında var olan noktaya tıklama yinelenen nokta üretmez; gövdeye tıklama eskisi gibi.
4. Kademeli eğri geçmişi: geri al/yinele tutarlı; yeni seri ilk adımda; `HISTORY_LIMIT` aşımı sorun değil.
5. Tur: her adımın hedefi mevcut; dil değişince metin güncellenir; turdan çıkınca vurgu kalmaz.

---

## Task 1: Büyüteç odağı

**Files:** `src/state/store.ts`, `src/canvas/Loupe.tsx`, testler `src/state/store.test.ts`, `src/canvas/Loupe.test.tsx`

- [ ] `AppState.focus: Vec2 | null`; `nudgeCal`/`nudgeSelection` sonunda kaydırılan noktayı yazar;
  `setCursor`, `setTool`, `clearSelection`, `loadImage`/`loadProject` siler.
- [ ] `Loupe`: `at = focus ?? cursor`; görüntü içi kontrolü ve köşe seçimi `at` ile.
- [ ] Testler: ok tuşu sonrası odak = noktanın yeni konumu; fare hareketi odağı siler; büyüteç
  imleç yokken odakla görünür.

## Task 2: Kalibrasyon işaretleri Seç aracında

**Files:** `src/state/store.ts` (`editCalPoint`), `src/canvas/CanvasView.tsx`, `src/canvas/renderer.ts`, testler

- [ ] Sahne: Seç aracında `calibration = { draft: draftFromCalibration(project.calibration), selected: null }`.
- [ ] `editCalPoint(slot)`: `setTool('calibrate')` + `selectCal(slot)`.
- [ ] Seç aracında basış: önce veri `hitTest`; yoksa `hitCalPoint` → `editCalPoint` + `drag` başlat.
  Üzerine gelince imleç `move`.
- [ ] Testler: tıklama Kalibre'ye geçirip noktayı seçer; sürükleme kalibrasyonu tek adımda değiştirir;
  ok tuşu ardından noktayı kaydırır.

## Task 3: Çizim araçlarında noktaya tıklayıp düzenleme

**Files:** `src/canvas/CanvasView.tsx`, `src/state/store.ts` (`drawClick` seçim), testler `src/canvas/CanvasTools.test.tsx`, `src/state/drawing.test.ts`

- [ ] `startGesture`: Nokta aracında (her zaman) ve Doğru/Eğri'de (`drawing` yokken) köşe noktası
  isabeti → seçim + `move` hareketi (ortak `startMove` yardımcısı).
- [ ] `drawClick` (Nokta): yeni nokta yalnız kendini seçer (`kind: 'point'`, son indeks).
- [ ] Testler: var olan noktaya tıklama nokta sayısını değiştirmez ve onu seçer; sürükleme taşır;
  gövdeye tıklama yeni nokta koyar; ok tuşu yalnız son noktayı kaydırır.

## Task 4: Nokta nokta geri alma

**Files:** `src/state/store.ts`, testler `src/state/drawing.test.ts`

- [ ] Yarım çizim için `undo` son noktayı çıkarır, `redo` geri koyar (kapalı `drawingRedo` yığını;
  `drawClick`/`setTool`/`cancelDrawing`/`finishDrawing` temizler).
- [ ] `finishDrawing` (Eğri): `addPart(spline(c0,c1))` ardından her kontrol için `replaceControls` —
  her biri ayrı `apply`.
- [ ] `restore`: Nokta aracının `drawing`'i, parça geri yüklenen projede varsa korunur.
- [ ] Testler: 4 kontrollü eğri → 3 geri alma 2 kontrole, 4. geri alma eğriyi siler; yinele tersini
  yapar; yarım eğride Ctrl+Z/Ctrl+Y; nokta aracında geri alıp tıklayınca aynı parçaya ekler.

## Task 5: Eğitim turu

**Files:** `src/ui/tourSteps.ts`, `src/ui/Tour.tsx`, `src/ui/example.ts` (örnek proje yükleyici, AppShell'den taşınır),
`src/state/store.ts` (`tourStep`, `setTourStep`), `src/ui/AppShell.tsx`, `src/ui/HelpDialog.tsx`, `src/ui/Toolbar.tsx`,
`src/ui/LeftPanel.tsx`, `src/ui/FileMenu.tsx` (`data-tour`), `src/ui/AppShell.css`, `src/i18n/*.json`, testler `src/ui/Tour.test.tsx`

- [ ] Adım listesi (kimlik, hedef, araç). Her hedef `data-tour` ile işaretli.
- [ ] `Tour`: hedefi bulur, `tour-target` sınıfı ekler (çıkışta kaldırır), kartı konumlar; İleri/Geri/Bitir; Esc.
- [ ] Başlatma: Yardım ve boş ekran düğmesi; görsel yoksa örnek proje yüklenir, sonra 1. adım.
- [ ] Testler: başlat → ilk adım; İleri/Geri; adımın aracı etkin; son adımda Bitir kapatır;
  tüm adım hedefleri arayüzde var; TR/EN anahtarları.

## Task 6: Belgeler, e2e, yol haritası

- [ ] Kılavuz (TR/EN), yardım kısayol tablosu (geri alma açıklaması), README gerekmezse dokunulmaz.
- [ ] `e2e/edit-flow.mjs`: ok tuşunda büyüteç; Seç aracında kalibrasyon sürükleme; nokta aracında
  var olan noktaya tıklama; eğri nokta nokta geri alma; tur baştan sona; axe ihlali yok.
- [ ] Yol haritasında M10 "tamam".
