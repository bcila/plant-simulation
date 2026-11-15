# 🌿 Plantopia

Ortaokul öğrencileri için **3D bitki yetiştirme ve yaşam döngüsü** oyunu.
Tohum seç, sula, gübrele ve bitkinin tohumdan tohuma uzanan yolculuğunu adım adım izle.

## Çalıştırma

```bash
npm install
npm run dev
```

Üretim derlemesi: `npm run build`

## Neler var?

- **Tek saksı, üç tohum:** Fasulye, ayçiçeği ve domates.
- **6 gelişim aşaması:** Tohum → Çimlenme → Filizlenme → Büyüme → Çiçeklenme → Meyve & Tohum.
- **Gerçek 3D sahne (Three.js):** Kesitli saksı, toprağın altında görünen kökler, aşamaya göre şekillenen bitki, yaprak salınımı, sürükle-döndür ve yakınlaştırma.
- **Kökleri gör** düğmesi toprağı saydamlaştırarak kök sistemini gösterir.
- **Görünümü sıfırla** düğmesi kamerayı varsayılan açıya ve kadraja döndürür.
- **Bakım sistemi:** Su ve besin göstergeleri, sağlık halkası. Doğru zamanda bakım hızlı büyütür; aşırı ya da yetersiz bakım bitkiyi yorar.
- **Animasyonlar:** Sulama kabından su damlaları + toprakta halkalar, gübre şişesinden toprağa düşen granüller.
- **Bilimsel anlatım:** Her yeni aşamada bilgilendirme penceresi; ayrıca “Biliyor muydun?” kutusu ve aşama rayından geçmiş aşamaların tekrar okunması.
- **Tarayıcıda kayıt:** İlerleme `localStorage` içinde tutulur; sayfa kapansa da devam eder. “Yeni tohum” ile sıfırlanır.

## Teknoloji

React 19 + TypeScript + Vite. 3D için Three.js (OrbitControls).
Backend, kullanıcı hesabı ve karmaşık oyun sistemleri yoktur; tüm oyun tek sayfada çalışır.

## Dosya yapısı

```
src/
  App.tsx                  ana ekran, aşama rayı, bakım paneli
  App.css                  oyun arayüzü stilleri
  data/plants.ts           bitki tanımları, aşamalar, bilimsel metinler
  game/usePlantopia.ts     oyun durumu, büyüme/bakım mantığı, localStorage
  three/PlantScene.ts      Three.js sahnesi, saksı, kökler, bitki modelleri, animasyonlar
  components/SceneView.tsx React ↔ Three.js köprüsü
  components/SeedPicker.tsx tohum seçim ekranı
  components/SeedArt.tsx   tohum kartı illüstrasyonları (SVG)
  components/InfoModal.tsx aşama ve kutlama pencereleri
```

## Oyun mantığı (özet)

- Her aşamanın büyüme süresi farklıdır; ilerleme sağlık, su ve besin durumuna bağlıdır.
- Su ve besin zamanla azalır. İdeal aralıkta tutulduğunda sağlık artar, aşırı veya eksik değerlerde düşer.
- Bilgilendirme penceresi açıkken (aşama penceresi veya geçmiş aşama okuması) oyun duraklar; çocuk okurken bitki tükenmez. Sekme arka plana geçince de zaman durur.
- Sulama ve gübreleme toprağı %88’in üzerine çıkarırsa taşma olur ve sağlık düşer; buton 20 puan ekler.
- Son aşama tamamlandığında “Yaşam döngüsü tamamlandı” kutlaması gelir ve bakım butonları kapanır.
- Pencereler ESC veya arka plana tıklayarak kapanır; odak tuzağı ve `prefers-reduced-motion` desteği vardır.
