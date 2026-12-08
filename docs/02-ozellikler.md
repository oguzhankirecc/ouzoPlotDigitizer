# 02 — Özellikler ve Davranışlar

> Durum: **Taslak**. Son güncelleme: 2026-12-08
>
> İşaretler: **[K]** kullanıcının kararı · **[C]** Claude'un kararı/önerisi,
> düzeltilebilir.

## 1. Görsel girişi [C]

- Dosya seç, sürükle-bırak, **panodan yapıştır (Ctrl+V)**.
- PDF'ten sayfa alma ilk sürümde yok.

## 2. Eksen kalibrasyonu [C]

- 4 referans nokta: X1, X2 (x ekseni), Y1, Y2 (y ekseni); değerleri yazılır.
- Her eksen ayrı ayrı **lineer veya log**. [K: araçlar eksen tipini bilir]
- Kalibrasyon noktaları da ok tuşlarıyla kaydırılabilir ve snap kullanabilir.
- Hafif dönük/eğik görseller 4 noktadan hesaplanan dönüşümle düzelir.

## 3. Seriler [K]

- Bir grafikte **birden çok seri (veri seti)**.
- Bir seri **doğru, eğri ve nokta** parçalarını birlikte tutabilir. Parçalar
  **bağlı olmak zorunda değil**.
- [C] Her serinin adı, rengi, görünür/gizli ve kilitli durumu var. Sol panelde
  liste; aktif seri vurgulu. Yeni parçalar aktif seriye eklenir.

## 4. Araçlar

### 4.1 Nokta aracı [C]

- Tek tek nokta koyar. Nokta (scatter) grafikleri ve tekil değerler için gerekli.

### 4.2 Doğru aracı [K]

- 2 uç nokta ile tanımlanır; uçlar sürüklenir ve ok tuşlarıyla kaydırılır.
- Üzerindeki veri noktası sayısı **N** kullanıcı tarafından seçilir.
- [C] Log eksende doğru **ekranda düz** kabul edilir (görsel olarak oturtulan şey).

### 4.3 Eğri aracı [K]

- **Ana yöntem:** tıklanan kontrol noktalarından geçen spline. Kontrol noktaları
  sürüklenir, ok tuşlarıyla kaydırılır; araya nokta eklenir, nokta silinir.
- **Seçenek:** serbest çizim + yumuşatma; sonuç düzenlenebilir kontrol
  noktalarına dönüşür.
- Üzerindeki veri noktası sayısı **N** kullanıcı tarafından seçilir.
- [C] Spline tipi: parametrik **centripetal Catmull-Rom** (noktalardan tam geçer,
  taşma/ilmek yapmaz, x'te geri dönen eğrileri de çizer).
- [C] Serbest çizimde kontrol noktası sayısını "yumuşatma" kaydırıcısı belirler.

### 4.4 Eklemler [K]

- Parçalar isteğe bağlı olarak uçlarından birleştirilebilir.
- Eklem tipi **eklem başına seçilir: teğet veya sivri**.
- [C] Bir ucu diğerinin ucuna sürükleyip bırakınca eklem oluşur; "Ayır" komutu
  çözer. Yeni eklem sivri başlar. Eklem taşınınca iki parça birlikte esner.
- [C] **Teğet eklemin kuralları:**
  - **Doğru + eğri:** doğru katıdır; eğrinin uçtaki yönü doğrunun yönüne
    zorlanır. Doğru döndürülürse eğri onu izler.
  - **Eğri + eğri:** iki eğri, iki taraftaki yönlerin ortalaması olan ortak
    bir teğeti paylaşır.
  - **Doğru + doğru:** teğet eklem yapılamaz (iki doğruyu tek doğruya
    kilitlerdi); yalnız sivri.
- [C] Eklem yalnız doğru ve eğri parçalarının **uçlarına** kurulur; nokta tipi
  parçalara ve noktaları bağımsız yapılmış parçalara kurulmaz (bağımsız yapınca
  mevcut eklemler korunur ama kilitlenir). Her uçta en fazla bir eklem.
- [C] **Kilitli eklem:** eklemin iki ucu da taşınmaz, tipi değiştirilemez;
  "Ayır" ile çözülebilir. Bağımsız mod kapatılınca kilit kalkar.
- [C] Kapalı döngüde (zincir başladığı yere dönerse) kapanış noktası dışa
  aktarımda bir kez yazılır.

## 5. Örnekleme [K]

- N nokta parça üzerinde **eşit yay uzunluğu** ile yerleşir.
- [C] Yay uzunluğu ekran (piksel) uzayında ölçülür.
- [C] N parça başına seçilir ve **uç noktaları da sayar** (N=2 → yalnız iki
  uç). Eklem noktası dışa aktarımda bir kez yazılır.
- [C] x'te eşit aralık modu ilk sürümde yok.

## 6. Noktaların şekle bağlılığı [K]

- Varsayılan: örneklenen noktalar **şekle bağlı**; şekil veya N değişince
  yeniden üretilir.
- **"Noktaları bağımsız yap" toggle'ı**: açıkken noktalar tek tek seçilip
  kaydırılabilir.
- [C] Toggle geri kapatılınca elle düzeltmeler kaybolur; önce uyarı çıkar,
  işlem Ctrl+Z ile geri alınabilir.

## 7. Seçim ve hassas konumlandırma [K]

- Tekli ve çoklu seçim; seçilenler ok tuşlarıyla kaydırılır.
- [C] Adım = **ekranda 1 piksel** (zoom yaptıkça görselde piksel altı hassasiyet).
  Shift ile 10 kat büyük adım.
- [C] Çoklu seçim: Shift+tık ekler, kutu sürükleyerek seçim.
- [C] Kaydırma sırasında imleç yakınında büyüteç (lup) görünür.

## 8. Snap [K]

- **Opsiyonel**, varsayılan kapalı. Bırakılan nokta en yakın çizgi pikselinin
  ortasına çekilir.

## 9. Otomatik çıkarma [K]

- Renk tabanlı otomatik çıkarma olacak, **iki modda**:
  - **Eğri modu:** algılanan çizgi [C] düzenlenebilir bir spline parçasına
    oturtulur; sonra eğri aracıyla aynı şekilde düzenlenir.
  - **Nokta modu** [K: nokta bulutu grafikleri de gelebilir]: her işaretçinin
    (marker) merkezi bir nokta olur; noktalar tek tek düzenlenebilir.
- [C] Yol haritasında elle araçlardan sonra gelir; snap ile aynı renk algılama
  altyapısını paylaşır.
- [C] **Hedef rengin seçimi:** damlalık (eyedropper) ile görselden tıklanır;
  renk toleransı kaydırıcıyla ayarlanır. Eşleşen pikseller tuvalde yarı saydam
  vurgulanır (önizleme).
- [C] **Arama alanı:** varsayılan tüm çizim alanı; kullanıcı bir **dikdörtgen**
  çizerek alanı daraltabilir (ızgara, lejant, başlık dışarıda kalsın). Fırçayla
  maske boyama sonraki sürüme.
- [C] **Snap'in rengi:** etkin serinin son damlalık rengi; yoksa noktanın
  altındaki renk.
- [C] **Birden çok kopuk parça:** eğri modunda algılanan her bağlantılı parça
  ayrı bir spline parçası olur; kullanıcı istemediklerini siler. Kesişmelerde
  algoritma düz devam eden kolu seçer; kullanıcı gerekirse alanı daraltır.
- [C] Seçilen renk, tolerans ve alan proje dosyasında saklanır (yeniden
  çalıştırılabilir).
  - **Ham nokta modu** [K]: noktalar doğrudan algılanan çizgi piksellerinin
    üzerine konur (yumuşatma yok). **Nokta sayısı N kullanıcı tarafından
    seçilir** [K]; [C] N nokta algılanan çizgi boyunca eşit yay uzunluğuyla
    dağılır. Sonuç bağımsız noktalar olarak gelir, tek tek düzenlenebilir.
- [C] Eğri modu ile ham nokta modunun farkı: eğri modunda noktalar yumuşatılmış
  spline üzerindedir (gürültüyü süzer, şekil sonradan düzeltilebilir); ham
  modda pikselin tam üstündedir (görseldeki kalınlık/gürültü dahil).

## 10. Dışa aktarma

- [K] **Sıralama seri başına ayar:**
  - **x'e göre** (varsayılan): serinin tüm noktaları x'e göre sıralanır.
  - **Eğri boyunca**: her parça kendi çizim yönünde, parçalar serideki
    sırasıyla (bağlı zincirler zincir sırasıyla) yazılır. Döngü/histerezis ve
    S biçimli eğriler için.
- [C] Sıralama ayarı serinin bağlam kartında ve proje dosyasında
  (`"order": "x" | "path"`) tutulur. Parçanın yönü kartta "yönü ters çevir"
  ile değiştirilebilir.
- [C] **Panoya kopyala** (sekmeyle ayrılmış, seriler yan yana sütun çiftleri) —
  Excel/Origin için.
- [C] **CSV indir**: geniş düzen veya uzun tablo (seri, x, y).
- [C] Ondalık ayırıcı ve basamak sayısı ayarlanabilir.

## 11. Proje kaydı [K]

- `.json` proje dosyası kaydet/aç; tarayıcı son çalışmayı otomatik hatırlar.
- [C] Proje dosyası görseli de içinde taşır (tek dosyada tam proje).
- [C] Geri al / yinele (Ctrl+Z / Ctrl+Y) tüm işlemlerde.
