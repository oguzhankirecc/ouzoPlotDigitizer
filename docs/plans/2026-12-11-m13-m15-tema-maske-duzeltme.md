# M13–M15 — Koyu Tema, Fırçayla Maske, Eğik Görsel Düzeltme (Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Durum:** planlandı, kodlanmadı (2026-12-11). Sıra: M12 (dokunmatik, x'te okuma, hepsini çıkar) → **M13 koyu tema (v1.4)** → **M14 fırçayla maske (v1.5)** → **M15 eğik görsel düzeltme (v1.6)**. Üçü birbirinden bağımsızdır; sıra değişebilir.

## Global Constraints

- Proje dosya biçimi geriye uyumlu kalır (yeni alanlar isteğe bağlıdır; eski uygulama onları yok sayar). Arayüz metinleri yalnız `tr.json` / `en.json`.
- Her milestone: lint, `tsc -b`, tüm birim testleri, derleme, tüm e2e akışları + kendi e2e betiği geçer; kılavuz (TR/EN), tur metni ve yol haritası güncellenir; sürüm artar.

---

## M13 — Koyu tema

**Goal:** Açık / Koyu / Sistem seçeneği; seçim kalıcı; tüm arayüz ve tuval iki temada okunur ve erişilebilir.

**Kararlar [C]**
- **Mekanizma:** `<html data-theme="light|dark">`. Ayar `ouzo.theme` anahtarıyla `localStorage`'da (dil ayarının yaptığı gibi); değer `auto` (varsayılan) ise `prefers-color-scheme` izlenir (`matchMedia` değişimini dinler). Tema, ilk boyamadan önce `index.html`'deki küçük bir satır içi betikle uygulanır (açılışta beyaz çakma olmaz).
- **Değişkenler:** Bugünkü `:root` değişkenleri (`--bg --panel --line --ink --mute --acc --sel`) koyu karşılıklarıyla `[data-theme=dark]` altında tanımlanır. CSS'teki **sabit renkler değişkene çevrilir**: üst çubuk (`#2b3240`), seçili satır (`#e7f0fb`), uyarı bandı (`#fff1f0`…), bağlantı mavisi (`#1971c2`), kart gölgeleri, `.palette-swatch` çerçevesi. Denetim: `grep -nE '#[0-9a-f]{3,6}' src/**/*.css` sonucu değişken tanımları dışında boş olmalı.
- **Tuval:** `BACKGROUND` (`#e9ebef`) tema değişkeninden okunur (`getComputedStyle` ile, tema değişince bir kez yeniden çizim). **Görsel olduğu gibi** çizilir (tersine çevirme yok: renk algılama bozulmasın). Tuval üzerindeki katmanlar (seri çizgileri, hale, kalibrasyon işaretleri, alan/fırça rengi, piksel ızgarası `GRID_COLOR`, büyüteç çerçevesi) koyu zeminde yeterli kontrast için tema paletinden alınır: kalibrasyon turuncusu/mavisi koyuda biraz açılır; seçim halesi `color + 59` alfası koyuda `+80`.
- **Seri paleti:** `PALETTE` koyu zeminde de ayırt edilir (en koyu girdi kontrol edilir; gerekirse iki temaya ayrı palet, mevcut projelerin renkleri **değişmez**).
- **Anahtar:** Üst çubukta tek düğme, döngü Sistem → Açık → Koyu (ikon + erişilebilir ad "Tema: Sistem"); `T` kısayolu yok (çakışma riski). PWA `theme-color` meta etiketi ve manifest arka planı temaya göre güncellenir.
- **Erişilebilirlik:** axe-core taraması **iki temada** da ciddi ihlal vermez (renk kontrastı dahil); `forced-colors` uyumu bozulmaz.

**Görevler**
- [ ] M13.1 `theme.ts` (okuma/yazma/uygulama, `matchMedia`), `index.html` ön-uygulama, birim testleri
- [ ] M13.2 CSS sabit renk denetimi + koyu değişkenler; ExportDialog, modal, kartlar, tur kartı
- [ ] M13.3 Tuval/çizim renkleri tema paletinden; tema değişince yeniden çiz; renderer testleri
- [ ] M13.4 Üst çubuk düğmesi, i18n, `theme-color`
- [ ] M13.5 e2e: iki temada ekran görüntüsü + axe; yenilemede tema korunur
- [ ] M13.6 Kılavuz, yol haritası, sürüm 1.4.0

---

## M14 — Fırçayla maske

**Goal:** Yazı, lejant, ızgara ya da başka bir seriyle karışan bölgeleri fırça/dikdörtgenle boyayıp **tüm renk işlemlerinden hariç tutmak**; yanlış boyananı silgiyle geri almak.

**M11'deki "arama alanı"ndan farkı:** Arama alanı, *nerede aranacağını* serinin içinde seçer (dahil et). Maske, *neresine bakılmayacağını* **görsel için** seçer (hariç tut) ve her seri için geçerlidir.

**Kararlar [C]**
- **Model:** `Project.mask?: MaskStroke[]`, `MaskStroke = Region & { erase?: boolean }` (mevcut `Region` türü yeniden kullanılır: dikdörtgen ya da fırça). Sıralı işlenir; `erase: true` olanlar önceki boyamayı siler. Projeye yazılır, geçmişe girer (her vuruş bir adım).
- **Etki:** Hariç tutulan pikseller (a) renk eşleşme maskesinden ve otomatik çıkarmadan, (b) snap'ten, (c) baskın renk hesabından ve arka plan kestiriminden düşer. Çekirdekte tek yer: `regionMask` ile aynı rasterleştirici; `maskOut(img, strokes) → Uint8Array` (1 = hariç). `extract`, `snapToLine`, `dominantColors` bu diziyi isteğe bağlı parametre olarak alır; Worker `image` mesajıyla birlikte `mask` mesajı da alır (değişince yeniden gönderilir).
- **Araç:** Araç çubuğuna **Maske (M)**. Kartta: Dikdörtgen | Fırça | **Silgi**, fırça boyutu, "Son vuruşu sil", "Maskeyi temizle", "Maskeyi göster" onay kutusu. Maske tuvalde yarı saydam gri-kırmızı örtüyle çizilir; Maske aracı dışında "göster" kapalıysa çizilmez ama etkisini sürdürür (durum çubuğunda "Maske açık" rozeti).
- **Etkileşim:** Fırça gesti, otomatik aracın fırçasıyla aynı kodu kullanır (`BRUSH_STEP`, ekran px'ten görsel px'e). Dokunmatikte (M12) çalışır.
- **Performans:** Maske, vuruş listesi değiştikçe bir kez rasterleştirilir ve `WeakMap`/anahtarla önbelleğe alınır; çizimde yalnız vuruşlar çizilir (piksel dizisi çizilmez).
- **Doğruluk:** Test grafiğinde maske, gürültü/lejant çizgisini kapatınca otomatik çıkarma tek temiz eğri verir (ortalama hata ≤ 0,5 px); silgi, boyananı tam geri açar.

**Görevler**
- [ ] M14.1 Tür + `projectFile` doğrulama + `commands` (`addMaskStroke`, `removeLastMask`, `clearMask`) + testler
- [ ] M14.2 `maskOut` rasterleştirici; `extract` / `snapToLine` / `dominantColors` entegrasyonu + testler
- [ ] M14.3 Worker protokolü: `mask` mesajı, yeniden gönderme; yerel motor eşdeğeri + testler
- [ ] M14.4 Store (`maskTool`, vuruş ekleme/silme), araç, `MaskCard`, tuval hareketi ve çizim
- [ ] M14.5 Tur adımı, i18n, kılavuz
- [ ] M14.6 e2e: lejantlı grafikte maske → temiz çıkarma; silgi; Ctrl+Z; sürüm 1.5.0

---

## M15 — Eğik görsel düzeltme

**Goal:** Telefonla çekilmiş ya da eğri taranmış grafiği, dört köşesini işaretleyerek **dikdörtgene düzeltmek** (perspektif + döndürme), böylece eksenler yatay/dikey olur ve kalibrasyon güvenilir olur.

**Kararlar [C]**
- **Çekirdek:** `src/core/warp.ts` — `homography(src4, dst4)` (8×8 doğrusal sistem, Gauss eleme, dejenere durumda `WarpError`), `warpImage(img, H, width, height)` (ters eşleme + çift doğrusal örnekleme, kenar dışı = beyaz/şeffaf değil **kenar rengi**: görselin köşe medyanı). Hedef boyut: karşılıklı kenar uzunluklarının büyüğü (genişlik = max(üst, alt), yükseklik = max(sol, sağ)); üst sınır 8000 px kenar (bellek koruması), aşılırsa orantılı küçülür ve kullanıcıya bildirilir.
- **Arayüz — "Düzelt" aracı (D):** Görselin üstünde 4 sürüklenebilir köşe tutamacı (başlangıç: görselin köşeleri içeri 10 %), aralarında kılavuz çizgileri ve **önizleme ızgarası** (düzeltilince nasıl görüneceğini gösteren 8×8 kılavuz). Köşeler ok tuşları ve büyüteçle ince ayar alır (mevcut `focus` mekanizması). Kartta: **Uygula**, **Sıfırla**, **90° döndür (↺ ↻)**, **Orijinale dön** (düzeltilmişse).
- **Uygulama:** Düzeltilmiş görsel `canvas`'a çizilip PNG `dataUrl` olarak projeye yazılır (`project.image`); piksel verisi yeniden okunur, renk motoru yeni görseli alır. **Orijinal korunur:** `ProjectImage.original?: string` (orijinal dataUrl; "Orijinale dön" için). Dosya boyutu iki katına çıkar; bunu kartta belirtir ve düzeltme yapılmadıkça alan yazılmaz.
- **Eldeki iş:** Kalibrasyon ya da seri varsa uygulama **uyarı penceresiyle** onay ister ("Düzeltme, kalibrasyon ve çizimleri siler"); onaylanırsa iş sıfırlanır (görsel değiştiği için noktalar anlamsızlaşır). Bu yüzden araç, görsel yüklendiği an (iş yokken) çıkan bir öneri bandıyla da sunulur: "Görsel eğik mi? Düzelt".
- **Geri alma:** Uygulama geçmişe tek adım olarak girer ve Ctrl+Z ile görsel + iş geri gelir; bunun için geçmişin `Project` anlık görüntüsü görseli de taşıdığından ek bir şey gerekmez (görsel projenin parçası olduğu için) — bellek: en çok son 20 anlık görüntü görsel içerdiğinden `HISTORY_LIMIT`'e ek olarak "görsel değiştiren adımda geçmiş budanır" kuralı (önceki adımlar atılır, uyarı verilir).
- **Otomatik köşe önerisi (isteğe bağlı, sonraya):** Büyük dörtgen/eksen çerçevesi algılama bu milestone'da **yok**; kullanıcı köşeleri elle koyar.
- **Doğruluk:** Bilinen homografiyle bozulmuş üretilmiş ızgara görselinde (4 köşe verilince) düzeltilmiş görseldeki ızgara çizgileri ≤ 1 px içinde yatay/dikey; köşe → köşe eşlemesi ≤ 0,01 px.

**Görevler**
- [ ] M15.1 `warp.ts` (`homography`, `warpImage`, hedef boyut) + sağlam birim testleri (kimlik, öteleme, dönme, perspektif, dejenere)
- [ ] M15.2 Tür (`ProjectImage.original?`) + proje dosyası doğrulama; `commands.replaceImage`
- [ ] M15.3 Store (`straighten` durumu, köşeler, `applyStraighten`, `revertImage`), geçmiş budama, renk motoruna yeni görsel
- [ ] M15.4 Araç + `StraightenCard`, tutamaçlar, önizleme ızgarası, ok tuşu/büyüteç, öneri bandı
- [ ] M15.5 i18n, tur adımı, kılavuz bölümü ("Eğik görseli düzelt")
- [ ] M15.6 e2e: eğik üretilmiş grafik → düzelt → kalibre et → çıkar, hata ≤ eşik; sürüm 1.6.0

## Review Focus (üç milestone için)

1. Koyu tema: sabit renk kalmadı; tuvalde seçili parça/hale/kalibrasyon iki temada seçilir; axe iki temada temiz.
2. Maske: tüm renk yolları (eşleşme, çıkarma, snap, palet) aynı dizi üzerinden; Worker ile yerel motor aynı sonucu verir.
3. Düzeltme: ters eşleme sınırları, sıfır alanlı/kendini kesen dörtgen reddi, bellek sınırı, geçmiş budama.
