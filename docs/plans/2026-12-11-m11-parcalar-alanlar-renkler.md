# M11 — Parçalar, Çoklu Alan, Snap, Kapatma, Baskın Renkler Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** v1.1 sonrası ikinci geri bildirim turu (2026-12-11):
1. Parça listesinde her parçanın yanında **sil** düğmesi.
2. Otomatik çıkarmada **birden çok arama alanı**: dikdörtgen ve fırçayla boyanmış alanlar birlikte (ör. 2 dikdörtgen + 1 fırça).
3. **Snap eğride çalışsın:** eğrinin yalnız kontrol noktaları değil, gövdesi de çizgiye otursun.
4. Eğriye **araya kontrol noktası** eklemek kolay ve keşfedilebilir olsun.
5. Görseli **kapat**: kaydedilmemiş iş varsa "Kaydetmek ister misin?" diye sorsun.
6. Damlalık, görseldeki **baskın 5–6 rengi** hazır sunsun.
7. Seçilen parça tuvalde ve listede **belirgin** olsun; parça **gizlenebilsin**.

**Architecture:**
- Parça modeli isteğe bağlı `hidden?: boolean` alır. Gizli parça çizilmez, seçilmez ve tıklanmaz, ama dışa aktarılır (seri gizlemeyle aynı kural). Seçili parçanın altına seri renginde yarı saydam geniş bir hale çizilir.
- Arama alanı `SeriesDetect.areas?: Region[]` olur. `Region` ya dikdörtgendir (`{ type: 'rect', x, y, width, height }`) ya da fırçadır (`{ type: 'brush', radius, points }`). Eski dosyalardaki tek `area` okunurken bir dikdörtgen bölgeye çevrilir. Çıkarmada bölgelerin birleşimi bir piksel maskesine çevrilir; renk maskesi bununla kesilir; iz sürme ve işaretçi bulma birleşimin sınır kutusunda çalışır. Worker protokolü `area` yerine `areas` taşır.
- Snap: eğri ya da serbest çizim bittiğinde (snap açıksa) `hugLine` uygulanır. Kontrol noktaları çizgiye oturtulur. Ardından her kontrol aralığının ortasında eğri ile çizgi karşılaştırılır; 1 px'ten fazla sapma varsa çizgi üzerindeki nokta yeni kontrol olarak eklenir. Bu en çok 4 tur yinelenir ve en çok 200 kontrol olur.
- Baskın renkler: görsel yüklenince (en çok ~500 bin piksellik örneklemle) renkler 5 bit/kanala nicelenir. Arka plana yakın olanlar atlanır, birbirine yakın kutular birleştirilir ve en kalabalık 6 renk alınır.
- Kapatma: `savedPresent` son kaydedilen ya da açılan projeyi tutar. Kirli sayılma koşulu: iş var ve `history.present !== savedPresent`. `closeImage()` her şeyi boş başlangıca döndürür; otomatik kayıt da silinir.

**Tech Stack:** M10 yığını; yeni bağımlılık yok.

## Global Constraints

- Eski proje dosyaları (tek `area`) açılmaya devam eder; yeni dosyalar `areas` yazar. Dosya sürümü değişmez: eski uygulama `areas`'ı yok sayar.
- Arayüz metinleri yalnız `tr.json` / `en.json`.
- Kabul: lint, `tsc -b`, tüm birim testleri, derleme ve tüm e2e akışları (yeni `e2e/m11-flow.mjs` dahil) geçer.

## Bu planda verilen kararlar [C]

- **Parça satırı:** `[özet] [◉/○ gizle] [× sil]`. Silme tek geri alma adımıdır, onay sorulmaz (Ctrl+Z yeter). Gizli parçanın özeti soluk görünür.
- **Seçili parça:** Tuvalde 10 px'lik, seri renginde (%35 saydam) hale ve 3,5 px çizgi çizilir. Listede satır, sol kenarda seri renginde bir şeritle gösterilir.
- **Alanlar:** Otomatik kartında "Alan: Dikdörtgen | Fırça" seçimi ve fırça boyutu kaydırıcısı (4–60 ekran px) bulunur. Her sürükleme bir bölge ekler ve her ekleme ayrı bir geri alma adımıdır. Tıklama renk seçmeye devam eder. Kartta "3 alan · Sonuncuyu sil · Tümünü temizle" yazar. Hiç alan yoksa tüm görselde aranır.
- **Kontrol ekleme:** Eğri gövdesine çift tık hem Seç hem Eğri aracında (çizim yokken) çalışır. Seç ve Eğri araçlarında Alt+tık da kontrol ekler. Parça kartındaki ipucu ile tur adımları bunu anlatır.
- **Snap eğri:** Eğri aracında bitirmede, serbest çizimde bırakmada uygulanır. Eğri aracında, kontroller tek tek eklendikten sonra son bir geri alma adımı olarak gelir.
- **Kapat:** Üst çubukta "Kapat" düğmesi (görsel yokken kapalı). Kirliyse üç seçenekli pencere açılır: "Kaydet ve kapat", "Kaydetmeden kapat", "Vazgeç". Esc vazgeçer.
- **Baskın renkler:** Damlalık kartında "Görseldeki renkler" başlığıyla en çok 6 renk kutusu gösterilir. Tıklanan renk etkin serinin çizgi rengi olur (damlalıkla aynı komut).

## Tasks

- [ ] T1 Parçalar: `hidden` alanı, `setPartHidden`, sil ve gizle düğmeleri, seçim halesi, liste vurgusu
- [ ] T2 Kontrol ekleme: Eğri aracında çift tık, Alt+tık, ipucu
- [ ] T3 Snap eğri: `hugLine` (çekirdek), store'da eğri ve serbest çizim bitişi
- [ ] T4 Çoklu alan: `Region`, birleşim maskesi, eski `area` dönüşümü, Worker protokolü, fırça hareketi, çizim, kart
- [ ] T5 Baskın renkler: `dominantColors` (çekirdek), store `palette`, damlalık kartı
- [ ] T6 Kapat: `savedPresent`, `closeImage`, onay penceresi, otomatik kaydın temizlenmesi
- [ ] T7 Kılavuz (TR/EN), tur metinleri, yardım tablosu, `e2e/m11-flow.mjs`, yol haritası, sürüm 1.2.0
