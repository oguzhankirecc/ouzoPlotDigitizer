# ouzoPlotDigitizer — Tasarım Belgeleri

Brainstorming sürecinde alınan kararlar. Kod yazımına henüz başlanmadı.

> Durum: Tasarım (01–04), yol haritası (05) ve M0–M1 planı **onaylandı**
> (2026-12-08). Uygulama yöntemi: **Native** (Claude tüm görevleri tek
> oturumda yapar, sonda bağımsız tüm-dal incelemesi). Kodlama, kullanıcı
> açıkça "başla" deyince ve Node.js kurulunca başlar.

| Dosya | İçerik |
|---|---|
| [01-amac-ve-vizyon.md](01-amac-ve-vizyon.md) | Neden, hedefler, hedef dışı, anti-hedefler |
| [02-ozellikler.md](02-ozellikler.md) | Araçlar, örnekleme, seriler, dışa aktarma |
| [03-teknik-mimari.md](03-teknik-mimari.md) | Platform ve mimari |
| [04-arayuz.md](04-arayuz.md) | Ekran düzeni, etkileşim, kısayollar |
| [05-yol-haritasi.md](05-yol-haritasi.md) | Aşamalar M0–M9, kabul ölçütleri, riskler |
| [plans/](plans/) | Aşama başına ayrıntılı uygulama planları |
| [mockups/](mockups/) | Görsel taslaklar |

İşaretler: **[K]** kullanıcının kararı · **[C]** Claude'un kararı/önerisi.

Bu klasör bir bütün olarak **tasarım belgesidir**; okuma sırası 01 → 04.

## Yapıcıya (geliştiriciye) bırakılanlar

- Bileşen ve dosya yapısı, isimlendirme.
- Spline/örnekleme algoritmalarının sayısal ayrıntıları (yay uzunluğu için
  sayısal integrasyon yöntemi vb.), sonuçlar testlerle doğrulandığı sürece.
- Otomatik çıkarmanın görüntü işleme algoritması (renk mesafesi, iskelet
  çıkarma, işaretçi merkezi bulma), sonuçlar testlerle doğrulandığı sürece.
- Görsel stil ayrıntıları (renkler, ikonlar), taslaktaki düzene sadık kalarak.

## Açık sorular

- Hedef kullanıcı: yalnız kullanıcı mı, ekip mi, herkese açık mı?
  (Lisans ve yayın kararını etkiler; geliştirmeyi etkilemez.)
