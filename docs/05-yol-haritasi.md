# 05 — Geliştirme Yol Haritası

> Durum: **Taslak, onay bekliyor** · M0–M9 tamamlandı, **v1.0 hazır** (2026-12-09). Son güncelleme: 2026-12-09
> Dayandığı tasarım: [01](01-amac-ve-vizyon.md) · [02](02-ozellikler.md) ·
> [03](03-teknik-mimari.md) · [04](04-arayuz.md)

## İlkeler

- **Önce çekirdek, sonra ekran.** Hassasiyet vaadi matematik çekirdeğinde;
  arayüzden önce testlerle sağlamlaşır.
- **Her aşama çalışan, test edilmiş bir şey bırakır.** Yarım özellik ana dala
  girmez.
- **Elle araçlar önce, otomatik çıkarma sonra** (tasarım kararı).
- **Her aşamanın ayrıntılı planı, o aşamaya başlamadan yazılır** ve
  `docs/plans/` altına konur. Bu belge aşamaları ve kabul ölçütlerini verir.
- Test önce yazılır (TDD); her görev küçük bir commit'tir.

## Genel bakış

```
M0 Altyapı ─► M1 Çekirdek ─► M2 Tuval ─► M3 Kalibrasyon ─► M4 Elle araçlar ─► M5 Dışa aktarma+Proje
                                                                                    │
                                                        ★ v0.1 — ilk kullanılabilir sürüm
                                                                                    │
                     M6 Serbest çizim ◄──────────────────────────────────────────────┘
                     M7 Renk altyapısı + Snap ─► M8 Otomatik çıkarma ─► M9 Cila + Yayın ★ v1.0
                                                                                    │
                                                    M10 Düzenleme iyileştirmeleri ★ v1.1
                                                                                    │
                                                    M11 Parçalar, alanlar, renkler ★ v1.2
                                                                                    │
                                  M12 Dokunmatik/x'te okuma/hepsini çıkar ★ v1.3 ─► M13 Koyu tema ★ v1.4
                                                          ─► M14 Maske ★ v1.5 ─► M15 Eğik görsel ★ v1.6
```

M6 ve M7 birbirinden bağımsızdır; sırası değişebilir.

---

## M0 — Proje altyapısı

**Amaç:** Boş ama tam donanımlı proje iskeleti.

- Git deposu; Vite + React + TypeScript (strict).
- Vitest + Testing Library; `npm test` çalışır.
- i18next iskeleti: `tr` ve `en` çeviri dosyaları, dil tarayıcıdan seçilir,
  tercih `localStorage`'da.
- Klasör yapısı: `src/core` (saf TS), `src/canvas`, `src/ui`, `src/worker`,
  `src/i18n`.
- **Ön koşul:** Node.js LTS kurulu.

**Kabul:** `npm run dev` boş uygulamayı açar, başlık TR/EN geçer; `npm test`
yeşil.

## M1 — Çekirdek matematik ve veri modeli (saf TypeScript)

**Amaç:** Arayüz olmadan, testlerle kanıtlanmış hesap motoru.

- Kalibrasyon: 4 nokta, eksen başına lineer/log, eğik/dönük görsel desteği,
  ileri ve geri dönüşüm, hatalı girişte anlaşılır hata.
- Yay uzunluğuyla örnekleme (N uç noktaları sayar).
- Centripetal Catmull-Rom spline; uçta zorlanmış teğet desteği.
- Proje modeli: seri, parça (doğru / spline / nokta), eklem (sivri / teğet),
  bağımsız noktalar, sıralama ayarı.
- Eklem kuralları (doğru katı; eğri+eğri ortalama teğet; doğru+doğru teğet yok).
- Komutlar (parça ekle, nokta taşı, N değiştir, bağımsız yap, birleştir, ayır,
  yön çevir, sil) + geri al / yinele.
- Dışa aktarma: x'e göre / eğri boyunca sıralama, eklem tekrarsız, geniş /
  uzun tablo, ondalık ayırıcı, basamak.
- Proje dosyası kaydet/aç (sürüm kontrollü).

**Kabul:** Tüm çekirdek testleri yeşil; doğruluk testlerinde (y = 2x + 1,
log-log güç yasası, histerezis döngüsü) kayan nokta hatası < 1e-6.

## M2 — Tuval ve görüntüleme

**Amaç:** Görseli yükleyip rahatça gezinmek.

- Görsel girişi: dosya seç, sürükle-bırak, Ctrl+V.
- Canvas 2D çizici: görsel + şekil katmanı, piksel uzayı ↔ ekran dönüşümü.
- Yakınlaştırma (tekerlek, imleç merkezli), kaydırma (Space+sürükle).
- Büyüteç (lup) bileşeni; `scale ≥ 16`'da piksel ızgarası.
- Ayrıntılı plan: [plans/2026-12-08-m2-tuval-ve-goruntuleme.md](plans/2026-12-08-m2-tuval-ve-goruntuleme.md).
- Tuval odaklı düzen iskeleti: sol panel, yüzen araç çubuğu, durum çubuğu.

**Kabul:** 4000×3000 görselde akıcı zoom/pan; durum çubuğu imleç pikselini
gösterir.

## M3 — Kalibrasyon arayüzü

- Kalibrasyon aracı: X1, X2, Y1, Y2 tıklanır, değerler kartta yazılır, eksen
  tipi lineer/log seçilir.
- Kalibrasyon noktaları sürüklenir ve ok tuşuyla kaydırılır.
- Durum çubuğu artık veri koordinatı gösterir; kalibrasyon eksikse uyarı.

**Kabul:** Bilinen grafikte imleç koordinatı ±1 piksel doğrulukla doğru değeri
gösterir.

## M4 — Elle sayısallaştırma araçları ✔

> İki planda uygulanır: **M4a** (seri paneli, araçlar, seçim, N) ve **M4b** (eklemler, bağlam kartının geri kalanı, Playwright). Bkz. `plans/2026-12-08-m4a-cizim-ve-secim.md` ve `plans/2026-12-09-m4b-eklemler-ve-baglam-karti.md`.

**Amaç:** Uygulamanın kalbi.

- Seri paneli (ekle, ad, renk, görünür, kilit) ve parça listesi.
- Nokta, doğru ve eğri (spline) araçları.
- Seçim: tekli, Shift+tık, kutu seçimi; ok tuşu 1 px / Shift 10 px (ekran
  pikseli); kaydırırken lup.
- Bağlam kartı: N (− / +), bağımsız toggle (kapatırken uyarı), eklem tipi,
  sıralama, yönü ters çevir, x/y'yi yazarak girme.
- Eklem oluşturma (uç uca sürükle-bırak) ve ayırma.
- Kontrol noktası ekleme (eğri üzerine tıklama) ve silme.
- Kısayollar (V, C, P, L, S, Delete, Ctrl+Z/Y, + / −).

**Kabul:** Doğru + eğriden oluşan bir seri, tek tek tıklamadan, N=20 ile
oturtulabilir; Playwright ile ana akış testi.

## M5 — Dışa aktarma, proje kaydı, tamamlanmış i18n → ★ v0.1 ✔

> Ayrıntılı plan: [plans/2026-12-09-m5-disa-aktarma-ve-proje-kaydi.md](plans/2026-12-09-m5-disa-aktarma-ve-proje-kaydi.md).

- Dışa aktar penceresi: panoya kopyala (sekmeli), CSV indir; düzen, ondalık
  ayırıcı, basamak.
- Proje `.json` kaydet / aç (görsel içinde gömülü).
- Otomatik kayıt: son çalışma tarayıcı deposunda (IndexedDB).
- Tüm metinler TR + EN.

**Kabul:** Uçtan uca: yapıştır → kalibre et → doğru + eğri → N değiştir →
panoya kopyala → Excel'e yapıştır. **v0.1 yerel olarak kullanılabilir.**

## M6 — Serbest çizim + yumuşatma ✔

> Ayrıntılı plan: [plans/2026-12-09-m6-serbest-cizim.md](plans/2026-12-09-m6-serbest-cizim.md).

- Serbest çizim aracı (F); yumuşatma kaydırıcısı kontrol noktası sayısını
  belirler (Ramer–Douglas–Peucker benzeri sadeleştirme).
- Sonuç normal bir spline parçası.

## M7 — Renk algılama altyapısı + Snap

- Web Worker; görsel pikselleri Worker'a aktarılır.
- Damlalık, renk toleransı, eşleşen piksellerin önizleme vurgusu.
- Snap (G): bırakılan nokta en yakın eşleşen çizginin ortasına.
- Kalibrasyon noktaları da snap kullanabilir.

**Kabul:** Snap açıkken bilinen çizgide noktalar çizgi merkezine ≤0,5 px.

**Durum: tamam** (2026-12-09) — plan: [M7](plans/2026-12-09-m7-renk-ve-snap.md); `e2e/color-flow.mjs`
ile tarayıcıda 8 snap'lenmiş noktanın tümü çizgi merkezine ≤0,5 px.

## M8 — Otomatik çıkarma

- Arama alanı dikdörtgeni.
- **Eğri modu:** bağlantılı her parça → spline (az kontrol noktalı oturtma).
- **Ham nokta modu:** algılanan çizgi boyunca N nokta, yay uzunluğuyla.
- **Nokta (işaretçi) modu:** her işaretçinin merkezi bir nokta.
- Renk, tolerans ve alan proje dosyasında saklanır.

**Kabul:** Üretilmiş test grafiklerinde (çizgi, kesik çizgi, scatter) gerçek
veriye ortalama hata belirlenen eşiğin altında.

**Durum: tamam** (2026-12-09) — plan: [M8](plans/2026-12-09-m8-otomatik-cikarma.md). Eşik: ortalama
≤ 0,5 px. Birim testlerinde (düz, kesik, sinüs, scatter) ve tarayıcıda `e2e/auto-flow.mjs` ile
(düz çizgi eğri/ham mod, kesik çizgi, 10 işaretçi) sağlandı.

## M9 — Cila ve yayın → ★ v1.0

- PWA: çevrim dışı çalışma.
- Performans (çok seri / çok nokta), erişilebilirlik, hata mesajları.
- Kullanım kılavuzu (TR + EN), örnek proje.
- GitHub deposu + GitHub Actions ile GitHub Pages'e otomatik yayın
  (deponun herkese açık olup olmayacağı ve lisans kararı bu aşamada).

**Durum: tamam** (2026-12-09) — plan: [M9](plans/2026-12-09-m9-cila-ve-yayin.md). PWA (çevrim dışı
açılış `e2e/release-flow.mjs` ile doğrulandı), büyük projede kare ~4 ms (önce ~33 ms), axe-core'da
ciddi ihlal yok, hata sınırı ve Worker yedeği, yardım penceresi, örnek proje, kılavuz
([TR](kullanim-kilavuzu.md) · [EN](user-guide.md)), CI ve GitHub Pages iş akışları.
**Açık karar (kullanıcı):** deponun görünürlüğü ve lisans; Pages için bir kez
Settings → Pages → Source: GitHub Actions.

## M10 — Düzenleme iyileştirmeleri (kullanıcı geri bildirimi) ✔

v1.0 yayınından sonra kullanıcının istediği düzeltmeler (2026-12-09) → ★ v1.1

**Durum: tamam** (2026-12-09) — plan: [M10](plans/2026-12-09-m10-duzenleme-iyilestirmeleri.md).
Beş madde birim testleriyle ve tarayıcıda `e2e/edit-flow.mjs` ile doğrulandı (tur için axe-core
taraması dahil); önceki tüm e2e akışları da geçiyor.

1. **Ok tuşuyla ayarlarken büyüteç (lup):** Bir nokta (kalibrasyon ya da veri noktası) ok
   tuşlarıyla hassas kaydırılırken ekranın bir köşesinde o noktanın yakınlaştırılmış görüntüsü
   görünsün. Bugünkü lup yalnızca fare imlecini izliyor; klavyeyle kaydırmada noktayı izlemeli.
2. **Kalibrasyon noktalarını sonradan düzenleme:** Konulmuş bir kalibrasyon noktasına
   tıklanınca etkin hâle gelsin; fareyle sürüklenerek ya da ok tuşlarıyla yeri değiştirilebilsin
   (kalibrasyon değerleri ve dönüşüm buna göre güncellensin).
3. **Veri noktalarını tıklayarak düzenleme:** Aynı biçimde bir veri noktasına tıklanınca etkin
   olsun; sürükleme ve ok tuşlarıyla taşınabilsin.
4. **Nokta nokta geri alma (Ctrl+Z):** Ctrl+Z bütün komutu (ör. tüm eğriyi) değil, son eklenen
   noktayı geri alsın; çizim sürerken de adım adım geri gidilebilsin.
5. **İsteğe bağlı eğitim (tutorial):** Tüm komutları ve araçları adım adım öğreten, kullanıcının
   isterse başlattığı (ve istediği an çıkabildiği) bir eğitim turu.

## M11 — Parçalar, çoklu alan, snap, kapatma, baskın renkler ✔

İkinci kullanıcı geri bildirimi (2026-12-11) → ★ v1.2

1. Parça listesinde sil (×) ve gizle (◉) düğmeleri; seçili parça tuvalde hale, listede şeritle belirgin.
2. Otomatik çıkarmada birden çok arama alanı: dikdörtgen ve fırça, birlikte aranır.
3. Snap açıkken bitirilen eğri ve serbest çizim gövdesiyle çizgiye oturur (tek çizgi rengine kilitli).
4. Eğriye araya kontrol noktası: çift tık ya da Alt+tık (Seç ve Eğri araçlarında), kartta ipucu.
5. Görseli kapat; kaydedilmemiş işte "Kaydet ve kapat / Kaydetmeden kapat / Vazgeç".
6. Damlalık kartında görseldeki baskın 6 renk.

**Durum: tamam** (2026-12-11) — plan: [M11](plans/2026-12-11-m11-parcalar-alanlar-renkler.md).
Birim testleri ve tarayıcıda `e2e/m11-flow.mjs` ile doğrulandı; önceki tüm e2e akışları da geçiyor.

## M12 — Dokunmatik kullanım, x'te okuma, tüm serileri çıkar → ★ v1.3 ✔

**Plan:** [M12](plans/2026-12-11-m12-dokunmatik-x-okuma-hepsini-cikar.md).

1. Telefon/tablet: iki parmakla yakınlaştır-kaydır, parmak üstü büyüteç, ekranda yön tuşları, duyarlı yerleşim.
2. İstenen x değerlerinde y okuma ve bunu (tüm seriler ortak x ile) dışa aktarma.
3. Damlalıktaki renklerin her biri için ayrı seri açıp hepsini tek adımda çıkarma.

**Durum: tamam** (2026-12-11) — telefonda iki parmak, parmak üstü büyüteç, ok tuşları, duyarlı yerleşim; x'te oku kartı ve belirli x'te dışa aktarma; Tüm renkleri çıkar. Birim testleri ve `e2e/m12-flow.mjs` ile doğrulandı.

## M13 — Koyu tema → ★ v1.4

**Durum: planlandı** — plan: [M13–M15](plans/2026-12-11-m13-m15-tema-maske-duzeltme.md).
Açık / Koyu / Sistem; kalıcı; tuval ve arayüz iki temada erişilebilir.

## M14 — Fırçayla maske → ★ v1.5

**Durum: planlandı** — plan: [M13–M15](plans/2026-12-11-m13-m15-tema-maske-duzeltme.md).
Yazı, lejant, ızgarayı fırçayla boyayıp renk eşleşmesi, çıkarma, snap ve baskın renklerden hariç tutma; silgi.

## M15 — Eğik görsel düzeltme → ★ v1.6

**Durum: planlandı** — plan: [M13–M15](plans/2026-12-11-m13-m15-tema-maske-duzeltme.md).
Dört köşeyle perspektif + döndürme düzeltmesi; orijinale dönüş.

---

## Sonraki sürümlere bırakılanlar

Tarih/zaman eksenleri · polar / üçgen / bar grafikler · PDF içe aktarma · hata çubukları
· eğri uydurma ve ölçümler (alan, eğim, tepe) · Excel dışa aktarma.

## Riskler

| Risk | Etki | Önlem |
|---|---|---|
| Teğet eklem + sürükleme etkileşimi kafa karıştırıcı olabilir | Kullanım | M4'te erken prototip; davranış tek yerde (çekirdek) |
| Otomatik çıkarma gürültülü görsellerde zayıf | Doğruluk | Çıktı her zaman düzenlenebilir; alan daraltma |
| Büyük görsellerde Canvas yavaşlığı | Akıcılık | M2'de 4000×3000 ölçütü; katmanlı çizim |
| Kalibrasyondaki küçük hata tüm veriye yayılır | Doğruluk | Kalibrasyonda da lup, ok tuşu, snap |
