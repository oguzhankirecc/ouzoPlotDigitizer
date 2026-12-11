# M12 — Dokunmatik Kullanım, İstenen x'lerde Okuma, Tüm Serileri Çıkar (Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Durum:** planlandı, kodlanmadı (2026-12-11). Sürüm hedefi: **v1.3**.

**Goal:** (1) Uygulama telefonda ve tabletta rahat kullanılır; (2) kullanıcı "x = 0, 5, 10 … değerlerinde y kaç?" diye sorabilir ve bunu dışa aktarabilir; (3) görseldeki tüm çizgi renkleri tek tıkla ayrı serilere çıkarılır.

## Global Constraints

- Proje dosya biçimi geriye uyumlu kalır (yeni alanlar isteğe bağlı). Arayüz metinleri yalnız `tr.json` / `en.json`.
- Masaüstü davranışı bozulmaz; mevcut e2e akışları geçmeye devam eder.
- Kabul: lint, `tsc -b`, tüm birim testleri, derleme, tüm e2e akışları + yeni `e2e/m12-flow.mjs` (mobil görünüm dahil).

## Bölüm A — Dokunmatik ve dar ekran

**Bugünkü durum:** Tuval Pointer Events kullanıyor ve `touch-action: none` ayarlı; yani tek parmak zaten fare gibi çalışır. Eksik olanlar: iki parmak hareketi, parmağın altını gösteren büyüteç, dar ekran yerleşimi, klavyesiz ince ayar, dokunma hedef boyutları.

**Kararlar [C]:**
- **İki parmakla yakınlaştır/kaydır:** Tuvalde aktif işaretçiler `Map<pointerId, Vec2>` olarak izlenir. İkinci parmak inince süren hareket (çizim, sürükleme, kutu) **iptal edilir** (kısmi sonuç yazılmaz, `cancelMove` / `cancelDrawing`). İki parmağın orta noktası kaydırır, aralarındaki mesafe oranı `zoomAt` ile yakınlaştırır. Saf matematik `src/canvas/pinch.ts`'te (birim testli).
- **Parmak altı büyüteci:** Dokunma sırasında (`pointerType === 'touch'`) büyüteç parmağın **üstünde** durur (parmak kapatmasın): imlecin 60 px yukarısı, ekran kenarına sığdırılır. Nokta, parmak kalkınca konur (şimdiki "bırakınca" davranışı zaten böyle; nokta aracı `pointerdown`'da koyuyor — dokunmada `pointerup`'a ertelenir, böylece kullanıcı parmağı kaydırıp ayarlayabilir).
- **Ekranda ince ayar düğmeleri:** Bir nokta seçiliyken (kalibrasyon ya da veri) tuvalin köşesinde küçük bir **yön tuşu kartı** çıkar (▲▼◀▶ + "×10" kipi). Dokunmatik cihazda ve `?` ayarında açılır, masaüstünde Ayarlar'dan kapalı. Düğmeler mevcut `nudgeCal` / `nudgeSelection`'ı çağırır; büyüteç `focus` ile zaten izler.
- **Duyarlı yerleşim (≤ 800 px):** Sol panel çekmeceye dönüşür (☰ düğmesi, üst çubukta); sağdaki kartlar (kalibrasyon, parça, otomatik…) altta **alt sayfa** olarak, tuvali kısmen kaplayarak açılır; araç çubuğu tek satır, yatay kaydırılır. Durum çubuğu kısalır. Kırılma noktası CSS'te (`@media (max-width: 800px)`); davranış kodu değil yerleşim değişir.
- **Dokunma hedefleri:** `@media (pointer: coarse)` altında düğmeler ≥ 40 px, tepe noktası isabet yarıçapı 8 → 16 px, kalibrasyon işareti 8 → 16 px.
- **Dosya açma:** `capture` yok; telefonda "Görsel aç" zaten kamera/galeriyi sunar. Paste/sürükle-bırak masaüstüne özgü kalır.
- **PWA:** manifest `display: standalone`, `orientation: any`; iOS için `apple-touch-icon` eklenir.
- **Tur:** Dokunmatikte klavye kısayolu anlatan adımlar uygun düğmeleri gösterir ("iki parmakla yakınlaştır" adımı eklenir).

**Görevler**
- [ ] A1 `pinch.ts` + testler; `CanvasView` çok işaretçi, jest iptali
- [ ] A2 Dokunma büyüteci konumu (`pointerType`), nokta aracı dokunmada `pointerup`'ta
- [ ] A3 Yön tuşu kartı (`NudgePad.tsx`), ayar bayrağı, testler
- [ ] A4 Duyarlı CSS: çekmece sol panel, alt sayfa kartlar, toolbar kaydırma, `pointer: coarse` boyutları
- [ ] A5 PWA manifest/ikon; tur adımı; kılavuz bölümü "Telefonda kullanım"
- [ ] A6 e2e: Playwright `hasTouch` + 390×844 görünüm; iki parmak sentetik olaylarla (CDP `Input.dispatchTouchEvent`)

## Bölüm B — İstenen x değerlerinde okuma

**Kararlar [C]:**
- **Saf çekirdek:** `src/core/atX.ts` → `yAtX(polyline, x)`: çokgenin x'te kestiği **tüm** y değerleri (eğri geri dönüyorsa birden çok). `seriesAtX(project, seriesId, xs)` veri uzayında çalışır: parçaların çokgenini veri koordinatına çevirir (kalibrasyon log olabilir), `x` aralığın dışındaysa **boş** döner (ekstrapolasyon yok), birden çok kesişimde ilki (en küçük y-sırası değil, **yol sırasında ilki**) alınır ve "çoklu" bayrağı işaretlenir.
- **Sıralama `path` olan seri** (döngü/histerezis) için x'te okuma anlamsız: kullanıcıya uyarı gösterilir, kesişimlerin hepsi ayrı satır olarak verilir.
- **Dışa aktarma penceresine yeni kip:** "Örnekleme: **Eğri boyunca N nokta** (şimdiki) | **Belirli x değerlerinde**". İkincisinde girdi: başlangıç, bitiş, adım **ya da** virgülle/boşlukla ayrılmış serbest liste (`0, 5, 10` / `0:5:100` gösterimi). Log eksende adım "çarpan" olarak da girilebilir (`1:10:1e4` yerine `logspace` onay kutusu).
- **Tüm seriler aynı x'lerde → tek tablo:** wide düzende ilk sütun ortak x, her seri bir y sütunu (boş hücre = o x'te veri yok); long düzende (seri, x, y).
- **Sağ kart:** "X'te oku" alanı (tek değer girince seçili seri için y'yi ve tuvalde x'in dikey kılavuzunu gösterir; durum çubuğuna tıkla-oku değil).
- **Doğruluk:** Test grafiği (sin, doğru) üzerinde okunan y, gerçek y'den ≤ 0,5 px eşdeğeri sapar.

**Görevler**
- [ ] B1 `atX.ts` (çokgen kesişimi, veri uzayı, log) + testler
- [ ] B2 `export.ts`: x listesi ayrıştırıcı (`parseXList`), `formatTableAtX` + testler
- [ ] B3 `ExportDialog`: örnekleme kipi, girdiler, önizleme (ilk 8 satır)
- [ ] B4 "X'te oku" kartı + dikey kılavuz çizimi
- [ ] B5 Kılavuz, tur adımı, e2e (dışa aktarılan metin okunur)

## Bölüm C — Tüm serileri tek seferde çıkar

**Kararlar [C]:**
- **Girdi:** Damlalıktaki baskın renk listesi (`palette`). Otomatik kartında **"Tüm renkleri çıkar"** düğmesi: önce renk listesini gösteren bir **onay penceresi** ("Bu renklerden her biri için ayrı seri açılacak"); her renk bir onay kutusu (varsayılan hepsi açık; siyah gibi eksen rengi muhtemel renkler varsayılan **kapalı** — görseldeki en koyu ve en çok pikselli renk).
- **İşlem:** Seçilen her renk için yeni seri (ad "Seri N", palet rengi), `detect` = o renk + ortak tolerans/mod/N/alanlar (etkin serinin ayarları), sonra her seri için Worker'da `extract`. Çıktılar **tek geçmiş adımı** olarak işlenir ("hepsini çıkar" tek Ctrl+Z ile geri alınır).
- **Sıra:** Worker'a istekler sırayla gider (şerit kuralı: aynı tipte tek istek); ilerleme "3 / 5" gösterilir; kullanıcı **İptal** ile durdurur, o ana kadar bulunanlar atılır (tek adım bütünlüğü korunur).
- **Boş sonuç:** Parça bulunamayan renk için seri açılmaz ve özet satırında "X rengi: çizgi bulunamadı" yazılır.
- **Çakışma:** Aynı piksel iki renge uyuyorsa (yakın renkler) iki seri de onu bulabilir; kullanıcı tolerans düşürerek ayırır. Uyarı metni özette.

**Görevler**
- [ ] C1 Çekirdek: `commands.addSeriesWithParts` (seri + parçalar tek komut) + test
- [ ] C2 Store: `extractAll(colors, shared)` (sıralı, iptal edilebilir, tek `apply`), ilerleme durumu
- [ ] C3 Arayüz: düğme, onay penceresi (renk kutuları), ilerleme ve özet
- [ ] C4 Kılavuz, tur metni, e2e (birden çok renkli test grafiğinde 3 seri)

## Bölüm D — Kapanış

- [ ] D1 Kılavuz (TR/EN), yardım tablosu, yol haritası "M12 ✔", sürüm 1.3.0, tüm e2e, PR

## Review Focus

1. İki parmak hareketi başlarken yarım kalan çizim/taşıma sızıntı bırakmıyor (geçmişte fazladan adım yok).
2. Dokunmatikte nokta, parmak kalkınca ve büyütecin gösterdiği yere konuyor.
3. x'te okuma: dikey çizgiye yakın eğrilerde ve log eksende doğru; aralık dışında boş.
4. "Hepsini çıkar" tek geri alma adımı; iptal geçmişi kirletmez.
