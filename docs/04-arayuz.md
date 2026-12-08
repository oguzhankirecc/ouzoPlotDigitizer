# 04 — Arayüz ve Kullanıcı Deneyimi

> Durum: **Taslak**. Son güncelleme: 2026-12-08
>
> İşaretler: **[K]** kullanıcının kararı · **[C]** Claude'un kararı/önerisi.
> Taslak: [mockups/01-ekran-duzeni.html](mockups/01-ekran-duzeni.html) — seçenek B.

## Ekran düzeni: Tuval odaklı (seçenek B) [K]

```
┌──────────────────────────────────────────────────────────┐
│ ouzoPlotDigitizer                          💾  ⤓ Dışa aktar │
├────────────┬─────────────────────────────────────────────┤
│ SERİLER    │      [↖ ⊹ • ╱ ∿ ✎ 🪄 🧲]  ← yüzen araç çubuğu │
│ ● Numune A │                                             │
│ ● Numune B │            TUVAL (görsel + şekiller)        │
│ + Yeni     │                               ┌──────────┐  │
│            │                               │ Eğri     │  │
│ PARÇALAR   │                               │ N − 12 + │  │
│ ╱ Doğru N=4│                               │ Bağımsız │  │
│ ∿ Eğri N=12│   (◎ büyüteç)                 │ Sivri|Teğ│  │
│            │                               └──────────┘  │
├────────────┴─────────────────────────────────────────────┤
│ x 401.7 · y 97.3   Zoom 200%   Kalibre ✓   ←→↑↓ 1px      │
└──────────────────────────────────────────────────────────┘
```

- **Tuval** ekranın büyük kısmını kaplar.
- **Yüzen araç çubuğu** tuvalin üstünde: Seç, Kalibrasyon, Nokta, Doğru, Eğri,
  Serbest çizim, Otomatik çıkarma, Snap (aç/kapa).
- **Sol panel:** seriler (ad, renk, görünür, kilit) ve aktif serinin parça
  listesi (tip + N). Listeden parça seçilebilir.
- **Bağlam kartı:** seçili parçanın/eklemin/noktanın ayarları seçimin yanında
  yüzen küçük bir kartta çıkar (N, bağımsız toggle, eklem tipi, x/y).
- **Büyüteç (lup):** nokta sürüklenirken veya ok tuşuyla kaydırılırken açılır.
- **Durum çubuğu:** imleç/seçim koordinatları (veri biriminde), zoom,
  kalibrasyon durumu, ok tuşu adımı.

## Dil [K]

- **İki dilli: Türkçe ve İngilizce**, arayüzden geçiş yapılabilir.
- [C] Tüm metinler baştan çeviri dosyalarında tutulur; koda doğrudan metin
  yazılmaz. Varsayılan dil tarayıcı dilinden seçilir, tercih hatırlanır.
- [C] Sayı biçimi arayüz dilinden bağımsızdır (dışa aktarmadaki ondalık ayırıcı
  ayarı ayrı).

## Claude'un kararları (düzeltilebilir)

- Bağlam kartı sürüklenebilir ve görseli örtüyorsa kenara kaçar.
- Seçili noktanın x/y'si kartta **yazılarak da düzenlenebilir** (sayıyı
  biliyorsan tıklamadan girersin).
- Kalibrasyon yapılmadan sayısallaştırma araçları çalışır ama durum çubuğu ve
  dışa aktarma uyarı verir; noktalar kalibrasyon sonradan değişince otomatik
  yeniden hesaplanır (noktalar piksel uzayında saklanır).
- Görünüm: **açık tema** varsayılan; koyu tema seçeneği sonra.
- Klavye kısayolları: araçlar tek harf (V seç, C kalibrasyon, P nokta, L doğru,
  S eğri, F serbest, A otomatik, G snap), Delete sil, Ctrl+Z/Y, Space+sürükle
  kaydır, tekerlek zoom, `+`/`−` seçili parçanın N'i.
