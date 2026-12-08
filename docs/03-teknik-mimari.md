# 03 — Teknik Altyapı ve Mimari

> Durum: **Taslak**. Son güncelleme: 2026-12-08
>
> İşaretler: **[K]** kullanıcının kararı · **[C]** Claude'un kararı/önerisi.

## Platform [K]

- **Web uygulaması**, tarayıcıda çalışır. **Sunucu yok**: tüm işlem istemcide;
  görsel hiçbir yere gönderilmez.
- Statik barındırma (ör. GitHub Pages); çevrim dışı çalışabilir.
- Hesap / bulut kaydı yok; projeler yerel `.json` dosyası.

## Teknoloji yığını

| Katman | Seçim | Kim |
|---|---|---|
| Dil | TypeScript (strict) | [C] |
| Arayüz çatısı | **React** | [K] |
| Derleme / geliştirme sunucusu | Vite | [C] |
| Durum yönetimi | Zustand (+ geri al/yinele için komut geçmişi) | [C] |
| Tuval çizimi | Kendi Canvas 2D çizicimiz (kütüphane yok) | [C] |
| Görsel işleme | Web Worker içinde saf TypeScript | [C] |
| Çeviri | i18next + react-i18next (TR / EN) | [C] |
| Birim testleri | Vitest | [C] |
| Uçtan uca testler | Playwright | [C] |
| Çevrim dışı | vite-plugin-pwa | [C] |
| Geliştirme ortamı | Node.js LTS (yalnız geliştirmede; kullanıcıda gerekmez) | [C] |

Neden kendi Canvas çizicimiz: piksel altı hassasiyet, büyüteç ve yüzlerce
nokta için çizim üzerinde tam kontrol gerekiyor; Konva/Fabric gibi kütüphaneler
bu ihtiyaçlarda engel olabilir.

## Değerlendirilen yaklaşımlar

| Yaklaşım | Artı | Eksi | Sonuç |
|---|---|---|---|
| **React + TS** | En geniş ekosistem; i18n, test, PWA hazır; uzun vadede bakımı kolay | Biraz fazla şablon kod, paket biraz büyük | **Seçildi [K]** |
| Svelte + TS | Daha az kod, küçük ve hızlı | Daha küçük ekosistem | Reddedildi |
| Çatısız TS | Tam kontrol, en hafif | Paneller, durum, i18n elle yazılır; bu proje panel-zengin | Reddedildi |

Performans açısından kritik kısım (tuval çizimi) üç seçenekte de aynı şekilde
Canvas'a yazıldığından seçim arayüz katmanının sağlamlığına göre yapıldı.

Ayrıca değerlendirilen: sunucu + hesaplar (B) yerine **sunucusuz (A) [K]** —
gizlilik, sıfır maliyet, yarı geliştirme süresi.

## Katmanlar [C]

```
┌─────────────── Tarayıcı (sunucu yok) ───────────────┐
│  Arayüz (React)   paneller, bağlam kartı, araç      │
│                   çubuğu, i18n                      │
│        │                                            │
│  Tuval            Canvas 2D: görsel, şekiller, lup, │
│                   fare/klavye etkileşimi            │
│        │                                            │
│  ÇEKİRDEK (saf TS, React'ten bağımsız)              │
│   kalibrasyon · spline · yay uzunluğu örnekleme ·   │
│   eklemler · proje modeli · komut geçmişi · dışa    │
│   aktarma                                           │
│        │                                            │
│  Web Worker       renk algılama, snap, otomatik     │
│                   çıkarma                           │
└─────────────────────────────────────────────────────┘
```

Kurallar:

- **Çekirdek** React, DOM veya Canvas'a bağımlı değildir; tamamı birim testiyle
  doğrulanır. Hassasiyet vaadi buraya dayanır.
- Tüm geometri **görsel piksel uzayında** saklanır; veri değerleri kalibrasyondan
  türetilir. Kalibrasyon değişince veri kendiliğinden güncellenir.
- Her kullanıcı işlemi bir **komut** olarak çekirdekte uygulanır; geri al/yinele
  bunun üzerinden çalışır.
- Ağır görsel işleme Worker'da; arayüz hiç donmaz.

## Proje dosyası (taslak şema) [C]

```jsonc
{
  "format": "ouzoplot", "version": 1,
  "image": { "name": "fig3.png", "dataUrl": "data:image/png;base64,..." },
  "calibration": {
    "x": { "p1": {"x":px,"y":py}, "v1": 0, "p2": {"x":px,"y":py}, "v2": 400, "scale": "linear" },
    "y": { "p1": {"x":px,"y":py}, "v1": 1, "p2": {"x":px,"y":py}, "v2": 100, "scale": "log" }
  },
  "series": [{
    "id": "s1", "name": "Numune A", "color": "#e8590c",
    "visible": true, "locked": false, "order": "x",
    "parts": [
      { "id": "p1", "type": "line",   "ends": [{"x":..,"y":..}, {"x":..,"y":..}], "n": 4, "detached": null },
      { "id": "p2", "type": "spline", "controls": [{"x":..,"y":..}, ...], "n": 12,
        "detached": null /* veya bağımsız noktalar: [{"x":..,"y":..}, ...] */ },
      { "id": "p3", "type": "points", "points": [{"x":..,"y":..}, ...] }
    ],
    "joints": [{ "a": ["p1","end"], "b": ["p2","start"], "kind": "corner" }]
  }],
  "export": { "decimal": ",", "digits": 6, "layout": "wide" }
}
```

- Noktalar `{"x", "y"}` nesneleri olarak yazılır (görsel piksel uzayında).
- `version` alanı sayesinde ileride format değişirse eski dosyalar çevrilir.
- Açılışta dosya bütünüyle doğrulanır: N ≥ 2, eklemler var olan doğru/spline
  parçalarına bağlı, her uçta en fazla bir eklem, kimlikler tekil, basamak 0–15.

## Test stratejisi [C]

- Çekirdek: her matematik fonksiyonu için birim testi (bilinen değerli sentetik
  grafikler: ör. y = 2x + 1 doğrusu, log-log güç yasası, histerezis döngüsü).
- Doğruluk testi: üretilmiş test görsellerinde çıkarılan veri ile gerçek veri
  arasındaki hata belirli eşiğin altında olmalı.
- Uçtan uca: Playwright ile ana akış (yapıştır → kalibre et → doğru + eğri çiz
  → N değiştir → panoya kopyala).

## Barındırma [C]

- GitHub Pages (ücretsiz, statik). Her sürüm ana dala birleşince otomatik
  yayınlanır (GitHub Actions).
