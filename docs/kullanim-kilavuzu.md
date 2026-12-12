# ouzoPlotDigitizer — Kullanım Kılavuzu

ouzoPlotDigitizer, bir grafik görselinden (makale, rapor, ekran görüntüsü) sayısal veri
çıkarır. Tarayıcıda çalışır; kurulum gerektirmez, görselin hiçbir yere yüklenmez.

> English: [user-guide.md](user-guide.md)

## İçindekiler

1. [Başlarken](#1-başlarken)
2. [Görsel açma](#2-görsel-açma)
3. [Kalibrasyon](#3-kalibrasyon)
4. [Seriler](#4-seriler)
5. [Elle çizim araçları](#5-elle-çizim-araçları)
6. [Düzenleme](#6-düzenleme)
7. [Renk, snap ve otomatik çıkarma](#7-renk-snap-ve-otomatik-çıkarma)
8. [Dışa aktarma](#8-dışa-aktarma)
9. [Proje kaydı](#9-proje-kaydı)
10. [Kısayollar](#10-kısayollar)
11. [Sınırlamalar ve ipuçları](#11-sınırlamalar-ve-ipuçları)
12. [Telefonda kullanım](#12-telefonda-kullanım)

## 1. Başlarken

- Uygulamayı tarayıcıda aç. İlk açılıştan sonra **internet olmadan da çalışır**; tarayıcının
  "Uygulamayı yükle" seçeneğiyle masaüstüne/ana ekrana eklenebilir.
- Denemek için boş ekrandaki **Örnek projeyi aç** düğmesine bas: kalibre edilmiş bir grafik,
  bir eğri ve bir nokta serisi gelir.
- Üst çubuktaki **Yardım** (veya `?`) kısa adımları ve kısayolları gösterir; **English / Türkçe**
  dili değiştirir.
- **Eğitim turunu başlat** (boş ekranda ve Yardım penceresinde) tüm araçları adım adım gösterir;
  görsel yoksa örnek proje açılır. Tur sırasında araçları deneyebilir, **Turu kapat** ile
  istediğin an çıkabilirsin.
- Çalışman tarayıcıda **otomatik saklanır**; sayfayı kapatıp açınca kaldığın yerden devam
  edersin. Kalıcı yedek için projeyi **Kaydet** ile dosyaya al.
- Yeni bir sürüm yüklendiğinde altta "Yeni sürüm hazır" bandı çıkar; **Yenile** güvenlidir.

## 2. Görsel açma

Üç yol: görseli tuvale **sürükle-bırak**, panodan **Ctrl+V** ile yapıştır veya **Görsel aç**.
PNG, JPEG, WebP, GIF, SVG gibi tarayıcının açabildiği her biçim olur.

Görünüm: **tekerlek** yakınlaştırır (imlecin olduğu yere), **Space + sürükle** veya **orta
tuş** kaydırır; **Sığdır**, **%100**, **+ / −** düğmeleri araç çubuğundadır. Çok yakınlaşınca
pikseller keskin görünür ve piksel ızgarası çıkar. Nokta sürüklerken köşede **büyüteç** açılır;
bir noktayı ok tuşlarıyla kaydırırken de büyüteç o noktayı gösterir (fareyi oynatınca yeniden
imleci izler).

## 3. Kalibrasyon

Görsel açılınca **Kalibrasyon (C)** aracı etkin olur.

1. x ekseninde iki noktaya tıkla (X1, X2), y ekseninde iki noktaya tıkla (Y1, Y2). X1 ile Y1
   genellikle aynı başlangıç noktasıdır; aynı yere iki kez tıklayabilirsin.
2. Sağdaki kartta her noktanın **değerini** yaz. Ondalık ayırıcı olarak nokta veya virgül olur.
3. Eksen **logaritmik** ise kartta "Logaritmik" seç (değerler pozitif olmalı).
4. **Bitti**. Durum çubuğunda "Kalibre ✓" görünür ve imlecin veri koordinatı yazar.

Noktaları sonradan sürükleyebilir veya seçip ok tuşlarıyla kaydırabilirsin. **Seç (V)** aracında
da kalibrasyon işaretleri görünür: birine tıklamak Kalibrasyon aracına geçirip o noktayı seçer,
basılı tutup sürüklemek doğrudan taşır. Kalibrasyon
değişince tüm veriler kendiliğinden yeniden hesaplanır (noktalar piksel olarak saklanır).

## 4. Seriler

Sol panelde seriler (ad, renk, görünür, kilit, sil) ve etkin serinin parçaları listelenir.
**+ Yeni seri** yeni bir seri açar. Çizim, etkin seriye eklenir; hiç seri yoksa ilk çizimde
"Seri 1" kendiliğinden oluşur. Kilitli veya gizli seriye çizilemez.

Parça listesinde her parçanın yanında **◉** (gizle / göster) ve **×** (sil) düğmeleri vardır.
Parçanın adına tıklamak onu seçer; seçili parça listede seri renginde bir şeritle, tuvalde
her seride aynı **parlak mavi, ışıldayan bir çerçeveyle** belirgin olur; tek tek seçilen
noktaların çevresinde de mavi bir halka parlar. Gizli parça çizilmez ve tıklanamaz, ama dışa
aktarmaya girer (gizli seri gibi). Silme Ctrl+Z ile geri alınır.

## 5. Elle çizim araçları

| Araç | Kullanım |
|---|---|
| **Nokta (P)** | Her tık bir nokta ekler ve yalnız onu seçer (ok tuşları onu kaydırır). |
| **Doğru (L)** | İki tık (veya bas-sürükle-bırak) bir doğru parçası çizer. |
| **Eğri (S)** | Tıklarla kontrol noktaları; son noktaya tekrar tıkla veya **Enter** ile bitir, **Esc** iptal. Çizim sürerken **Ctrl+Z** son tıkı geri alır. |
| **Serbest (F)** | Basılı tutup çiz; bırakınca eğriye oturtulur. **Yumuşatma** kaydırıcısı kontrol noktası sayısını belirler ve son çizimi yeniden oturtur. |

Çizim araçları var olan bir noktanın üstünde de çizer: doğru ya da eğri başka bir parçanın
noktasından başlatılabilir (Snap açıkken oraya oturur). Var olan noktaları ve kontrolleri seçmek,
sürüklemek, ok tuşlarıyla kaydırmak için **Seç (V)** aracına geç.

Doğru ve eğri parçalarının veri noktaları **N** ile belirlenir: parça boyunca eşit yay
uzunluğunda N nokta. N, parça kartında veya `+` / `−` ile değişir.

## 6. Düzenleme

**Seç (V)** aracıyla:

- Parçaya tıkla → seçilir, sağda **parça kartı** açılır (N, bağımsız noktalar, eklemler,
  sıralama, yönü ters çevir).
- Tepe noktasını (uç, kontrol noktası) sürükle; **Shift+tık** seçime ekler; boş alanda
  sürükleyerek **kutu seçimi** yapılır.
- Ok tuşları seçimi 1 ekran pikseli kaydırır (**Shift** ile 10).
- **Delete** seçileni siler. Eğrinin üstüne **çift tık** ya da **Alt+tık** araya yeni kontrol
  noktası ekler (Seç aracında ve, çizim yokken, Eğri aracında).
- Bir parçanın ucunu başka bir parçanın ucuna bırakınca **eklem** kurulur: **köşe** veya
  **teğet** (yumuşak geçiş). Eklem kartta ayrılabilir veya tipi değiştirilebilir.
- **Noktaları bağımsız yap**: parçanın örnek noktaları tek tek düzenlenebilir hale gelir.
- Tek bir noktanın x/y değeri kartta yazılarak da değiştirilebilir.
- Her işlem **Ctrl+Z / Ctrl+Y** ile geri alınır / yinelenir. Geri alma **nokta nokta** gider:
  yarım çizimde son tık, bitmiş eğride son kontrol noktası, Nokta aracında son nokta. Doğru,
  serbest çizim ve otomatik çıkarma tek adımdır.

## 7. Renk, snap ve otomatik çıkarma

- **Damlalık (I):** görselde çizgiye tıkla ya da karttaki **Görseldeki renkler** kutularından
  birini seç (görseldeki en baskın 6 renk, arka plan hariç); renk etkin serinin "çizgi rengi" olur. **Tolerans**
  kaydırıcısıyla ne kadar benzer rengin sayılacağını ayarla; eşleşen pikseller tuvalde mavi
  vurgulanır ve sayısı kartta yazar.
- **Snap (G):** açıkken bıraktığın noktalar (nokta, doğru uçları, eğri kontrolleri, sürüklenen
  tepe noktası, kalibrasyon noktaları) en yakın çizginin **ortasına** oturur. Serinin çizgi
  rengi varsa o renk aranır; yoksa arka plandan ayrışan çizgi. Snap açıkken bitirdiğin **eğri** ve
  **serbest çizim** de bütünüyle çizgiye oturur: kontrol noktaları çizgiye taşınır, eğri çizgiden
  1 pikselden fazla ayrılan yerlere ara kontrol noktası eklenir (Eğri aracında bu ayrı bir geri
  alma adımıdır).
- **Otomatik (A):** görselde çizgiye **tıkla** (renk seçilir), istersen **sürükleyerek** arama
  alanları ekle (eksenleri, ızgarayı, lejantı dışarıda bırakmak için). Kartta alan aracı
  **Dikdörtgen** ya da **Fırça** (boyutu kaydırıcıyla) seçilir; her sürükleme yeni bir alan ekler ve
  **tüm alanlar birlikte** aranır (ör. iki dikdörtgen + bir fırça). **Sonuncuyu sil** /
  **Tümünü temizle**; alan yoksa tüm görselde aranır. Sonra modu seç ve **Çıkar**:
  - **Eğri:** her algılanan çizgi düzenlenebilir bir eğri parçası olur.
  - **Ham noktalar:** çizginin üstüne eşit aralıklı N nokta.
  - **İşaretçiler:** her işaretçinin (daire, kare…) merkezi bir nokta.

  **Çıkar** sonucu önce **kesikli önizleme** olarak gösterir; seriye bir şey eklenmez. Kartta
  "N parça bulundu" yazar: **Seriye ekle** parçaları serinin mevcut parçalarının yanına ekler (tek
  geri alma adımı), **Vazgeç** atar. Böylece bir alanı çıkarıp ekledikten sonra alanı temizleyip
  başka bir alanı çıkarabilir ve onu da aynı seriye ekleyebilirsin; önce eklenenler silinmez. Kesik çizgiler
  tek parça olarak bulunur; aynı renkteki iki çizgi kesişirse her biri düz devam eder.
- **Tüm renkleri çıkar…:** karttaki bu düğme, **Görseldeki renkler**den istediklerini işaretlemeni
  ister (eksen/ızgara olması en olası siyah renk varsayılan olarak kapalıdır) ve her rengi kendi
  serisine çıkarır; arama alanı, mod ve N etkin serininkilerden alınır. İlerleme "3 / 5" diye
  görünür, **İptal** ile durdurulur. Sonuç vermeyen renk için seri açılmaz, özette adı geçer.
  Hepsi **tek geri alma adımıdır**.

## 8. Dışa aktarma

**Dışa aktar** penceresi tüm serileri tablo olarak gösterir:

- **Ondalık ayırıcı** (nokta/virgül), **basamak** sayısı, **düzen** (geniş: her seri iki sütun;
  uzun: seri, x, y).
- **Panoya kopyala** (Excel/Sheets'e yapıştırılır) veya **CSV indir**.
- Serinin sıralaması parça kartında: **x'e göre** (varsayılan) veya **yol boyunca** (döngüler,
  histerezis için).

- **Örnekleme:** *Eğri boyunca N nokta* (varsayılan) ya da **Belirli x değerlerinde**. İkincisinde
  x'leri aralık (`0:5:100`, çarpanla `1:*10:10000`) ya da liste (`1, 2, 5, 10`; boşluk, `;` ya da
  boşluklu virgül ayırır, tek virgül ondalık işaretidir) olarak yaz; tüm seriler ortak x'lerle tek
  tabloya girer. Eğrinin çizilmediği x'ler boş kalır; eğri x'i birden çok kez kesiyorsa geniş
  düzende ilk kesişim yazılır, **uzun** düzende hepsi ayrı satır olur. Değerler **eğriden okunur**,
  dışarı uzatılmaz.
- **X'te oku:** araç çubuğundaki düğme küçük bir kart açar; bir x yaz, her serinin o x'teki y'si
  görünür ve tuvalde dikey bir kılavuz çizgisi çıkar.

Dışa aktarma için kalibrasyon gerekir.

## 9. Proje kaydı

**Kaydet** projeyi (görsel dahil) `.ouzoplot.json` dosyası olarak indirir; **Proje aç** geri
yükler. Dosyada kalibrasyon, seriler, parçalar, eklemler, renk/tolerans/alan ayarları ve dışa
aktarma ayarları bulunur.

**Görseli kapat** işi bitirip boş ekrana döner. Kaydedilmemiş değişiklik varsa önce sorar:
**Kaydet ve kapat**, **Kaydetmeden kapat** ya da **Vazgeç**. Kapatılan iş tarayıcıdaki otomatik
kayıttan da silinir.

## 10. Kısayollar

| Tuş | İşlem |
|---|---|
| V C P L S F I A | Seç, Kalibrasyon, Nokta, Doğru, Eğri, Serbest, Damlalık, Otomatik |
| G | Snap aç/kapa |
| Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z) | Geri al (nokta nokta) / yinele |
| Delete, Backspace | Seçileni sil |
| ← ↑ → ↓ (Shift: 10) | Seçileni 1 ekran pikseli kaydır |
| + / − | Seçili parçanın N'i |
| Enter / Esc | Çizimi bitir / iptal; Esc seçimi bırakır |
| Space + sürükle, orta tuş | Kaydır |
| Tekerlek | Yakınlaştır |
| ? | Yardım |

## 11. Sınırlamalar ve ipuçları

- Otomatik çıkarma görseli **sütun sütun** tarar: x'e göre geri dönen eğriler (kapalı
  döngüler) tek parça olarak gelmez; bunları elle veya parçalar halinde çıkar.
- Aynı renkteki ızgara/eksen çizgileri sonuca karışırsa arama alanını daralt veya toleransı düşür.
- Çakışan işaretçiler tek nokta olarak algılanır.
- Görsel tarayıcı tarafından okunamıyorsa (nadiren) renk araçları kapanır; elle araçlar çalışır.
- Tarayıcı depolaması dolarsa "Otomatik kayıt yapılamadı" uyarısı çıkar: projeyi **Kaydet** ile al.

## 12. Telefonda kullanım

- **İki parmak** yakınlaştırır ve kaydırır; ikinci parmak değince o an başlamış çizim/sürükleme
  iptal olur.
- **Nokta, Doğru ve Eğri** araçlarında nokta **parmağını kaldırdığın yerde** konur. Parmağın
  altındaki yer büyüteçte **parmağının üstünde** görünür; kaldırmadan önce kaydırarak ayarla.
- **Ok tuşları** (dokunmatik ekranda hep açık; araç çubuğundaki **Ok tuşları** düğmesiyle kapatılır)
  sağ üstte ▲▼◀▶ olarak durur: seçili nokta ya da kalibrasyon noktası için 1 piksel, **×10** ile 10
  piksel. Yeni koyduğun nokta kendiliğinden seçilir; seçim yokken tuşlar soluktur.
- Ekran 800 px'ten darsa seri paneli **☰** düğmesiyle çekmece olarak açılır, kartlar altta açılır,
  araç çubuğu yana kaydırılır (sağa doğru kaydır: Damlalık, Otomatik, X'te oku…). Kartların üstündeki
  **Kartları küçült** yalnız başlıklarını bırakır, görsel ortaya çıkar. Dokunmatikte düğmeler ve
  tutamaklar büyür, kısayol harfleri gizlenir.
- Tarayıcının "Ana ekrana ekle" seçeneğiyle uygulama gibi kurulur ve internetsiz çalışır.
