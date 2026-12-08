# 01 — Amaç ve Vizyon

> Durum: **Taslak**, brainstorming sürüyor. Son güncelleme: 2026-12-08

## Ne yapıyoruz?

WebPlotDigitizer benzeri bir grafik sayısallaştırma web uygulaması: bir grafiğin
görüntüsünden sayısal veriyi geri çıkarır.

## Neden? (Kullanıcının sözleriyle)

Mevcut araçlarda bir çizgiyi veya eğriyi tanımlamak için çok sayıda noktayı tek
tek tıklamak gerekiyor. Bu hem yavaş hem de hassasiyeti kontrol etmek zor.
Uygulamayı farklı kılacak şey, **şekli toptan oturtmak** ve **ince ayarı
klavyeyle hassas yapmak**.

## Farkı yaratan çekirdek fikirler (kullanıcının kararları)

1. **Doğru aracı:** Düz bir çizgi 10 nokta tıklanarak değil, 2 uç nokta ile
   tanımlanır.
2. **Eğri aracı:** Bir eğri fareyle şekillendirilerek görselin üzerine oturtulur.
3. **Hassas konumlandırma:** Noktalar tekli veya çoklu seçilir, ok tuşlarıyla
   kaydırılır.
4. **Örnekleme kullanıcıda:** Şekil oturtulduktan sonra üzerinde kaç veri noktası
   olacağı seçilir.

## Hedefler

- Bir doğruyu/eğriyi sayısallaştırmak WebPlotDigitizer'dan belirgin şekilde daha
  az tıklama gerektirsin.
- Hassasiyet, kullanıcının elinin titremesine değil ince ayar araçlarına bağlı
  olsun.
- Birden çok serili, karışık (doğru + eğri + nokta) grafikler tek projede
  işlenebilsin.

## Hedef dışı (ilk sürüm)

- Kullanıcı hesabı, bulut kaydı, çevrim içi paylaşım.
- Tarih/zaman eksenleri, polar/üçgen grafikler, bar grafik özel modu.
- PDF'ten doğrudan sayfa alma.

## Anti-hedefler (çalışsa bile başarısızlık sayılır)

- Kullanıcıyı yine nokta nokta tıklamaya zorlayan bir akış.
- Görselin kullanıcının bilgisayarından dışarı çıkması.
