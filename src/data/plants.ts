export type PlantId = 'bean' | 'sunflower' | 'tomato'

export interface StageInfo {
  name: string
  emoji: string
  short: string
  detail: string
  fact: string
}

export interface PlantDef {
  id: PlantId
  name: string
  subtitle: string
  emoji: string
  accent: string
  accentSoft: string
  traits: string[]
  stages: StageInfo[]
}

export const STAGE_COUNT = 6

export const STAGE_LABELS = [
  'Tohum',
  'Çimlenme',
  'Filizlenme',
  'Büyüme',
  'Çiçeklenme',
  'Meyve & Tohum',
]

export const PLANTS: Record<PlantId, PlantDef> = {
  bean: {
    id: 'bean',
    name: 'Fasulye',
    subtitle: 'Hızlı çimlenen, toprağı seven dost',
    emoji: '🫘',
    accent: '#c98a52',
    accentSoft: '#f8ecdd',
    traits: ['Hızlı çimlenir', 'Azot sever', 'Bakla verir'],
    stages: [
      {
        name: 'Tohum',
        emoji: '🫘',
        short: 'Tohum toprağa ekildi ve dinleniyor.',
        detail:
          'Fasulye tohumu artık toprağın içinde. Tohumun sert kabuğu embriyoyu korur. Uygun sıcaklık ve nem sağlandığında tohum uyanacak ve büyümeye başlayacak.',
        fact: 'Bir fasulye tohumu, kendi ağırlığının yaklaşık yarısı kadar suyu emebilir. Bu su, çimlenmenin başlaması için ilk adımdır.',
      },
      {
        name: 'Çimlenme',
        emoji: '🌱',
        short: 'Tohum çatladı, ilk kök aşağı iniyor.',
        detail:
          'Tohum suyu emerek şişti ve kabuğu çatladı. Tohumun içindeki embriyo gelişiyor ve ilk olarak kök (radikula) ortaya çıkıyor. Bu olaya çimlenme denir. Kök, bitkiyi toprağa bağlayacak ve su ile mineralleri alacak.',
        fact: 'Kökler yerçekiminin yönünü algılar ve aşağı doğru büyür. Bu tepkiye geotropizma denir.',
      },
      {
        name: 'Filizlenme',
        emoji: '🌿',
        short: 'İlk yeşil filiz toprağın üstünde!',
        detail:
          'Kökün ardından sürgün toprağı delip yüzeye çıktı. İki kalın kotiledon yaprak, tohumda depolanan besini kullanarak ilk güneş ışığını yakalıyor. Artık bitki fotosentez yapmaya hazırlanıyor.',
        fact: 'Kotiledonlar tohumun besin deposudur. İlk gerçek yapraklar çıktığında görevlerini tamamlar, sararır ve dökülür.',
      },
      {
        name: 'Büyüme',
        emoji: '🪴',
        short: 'Gövde uzuyor, yapraklar genişliyor.',
        detail:
          'Gövde yukarı doğru uzuyor ve üçlü bileşik yapraklar açılıyor. Kök sistemi hem derinleşiyor hem de yanlara doğru genişliyor. Bitki su ve mineralleri kökleriyle alıp güneş enerjisiyle şeker üretiyor.',
        fact: 'Fasulye köklerinde yaşayan bazı bakteriler havadaki azotu toprağa bağlar. Bu yüzden fasulye toprağı zenginleştiren bir bitkidir.',
      },
      {
        name: 'Çiçeklenme',
        emoji: '🌸',
        short: 'Beyaz-mor çiçekler açtı.',
        detail:
          'Yaprak koltuklarında küçük beyaz ve mor çiçekler açıyor. Arılar ve rüzgâr, çiçekteki polenleri taşıyarak tozlaşmayı sağlıyor. Bu dönemde bitkinin su ihtiyacı belirgin şekilde artar.',
        fact: 'Fasulye çiçekleri çoğunlukla kendi kendini döller. Yine de arıların ziyareti tozlaşmayı destekler.',
      },
      {
        name: 'Meyve & Tohum',
        emoji: '🌾',
        short: 'Baklalar doldu, içinde yeni tohumlar var.',
        detail:
          'Çiçeklerden baklalar oluştu. Baklaların içinde yeni fasulye tohumları gelişiyor. Hasat zamanı geldiğinde bu tohumları yeniden ekerek yeni bir yaşam döngüsü başlatabiliriz.',
        fact: 'Bir bakla genellikle 4-8 tohum içerir. Her tohum, gelecek yılın yeni bitkisidir.',
      },
    ],
  },
  sunflower: {
    id: 'sunflower',
    name: 'Ayçiçeği',
    subtitle: 'Güneşe uzanan neşeli dev',
    emoji: '🌻',
    accent: '#e2a72e',
    accentSoft: '#fdf3d6',
    traits: ['Güneşi sever', 'Uzun boylu', 'Çok tohum'],
    stages: [
      {
        name: 'Tohum',
        emoji: '🌰',
        short: 'Tohum toprakta, sıcak günleri bekliyor.',
        detail:
          'Ayçiçeği tohumu toprağa yerleşti. Sert kabuğu embriyoyu korur ve içindeki besin, ilk büyüme günlerinde bitkiye enerji sağlayacak.',
        fact: 'Ayçiçeği çekirdeği aslında bir meyvedir; sert kabuğun içinde tek bir tohum bulunur.',
      },
      {
        name: 'Çimlenme',
        emoji: '🌱',
        short: 'Kabuk yumuşadı, kök aşağı uzuyor.',
        detail:
          'Tohum su alınca kabuk yumuşar ve embriyo büyümeye başlar. İlk olarak kökçük aşağı doğru uzanır, ardından sürgün yukarı yönelir. Toprak yeterince sıcaksa çimlenme hızlı olur.',
        fact: 'Ayçiçeği toprak 10-15 °C’nin üzerindeyken yaklaşık bir hafta içinde filizlenebilir.',
      },
      {
        name: 'Filizlenme',
        emoji: '🌿',
        short: 'İki küçük kotiledon güneşe bakıyor.',
        detail:
          'Küçük kotiledon yapraklar toprağın üstüne çıktı. Genç filiz güneşe doğru yöneliyor ve yapraklarıyla ışığı toplamaya başlıyor.',
        fact: 'Genç ayçiçekleri gün boyunca güneşi takip eder. Bu harekete heliotropizma denir; olgunlaşınca başları doğuya döner.',
      },
      {
        name: 'Büyüme',
        emoji: '🪴',
        short: 'Kalın gövde ve büyük kalp yapraklar.',
        detail:
          'Kalın gövde hızla yükseliyor, iri kalp biçimli yapraklar açılıyor. Bol güneş alan bitki fotosentezle daha fazla şeker üretiyor ve güçleniyor.',
        fact: 'Bir ayçiçeği 2-3 metreye kadar uzayabilir. Gövdesi, odunsu lifler sayesinde ağır çiçeğini taşıyacak kadar güçlenir.',
      },
      {
        name: 'Çiçeklenme',
        emoji: '🌻',
        short: 'Sarı taç açıldı, merkezde yüzlerce çiçek var.',
        detail:
          'Tepe tomurcuğu açıldı ve sarı dil çiçekleri güneş gibi bir taç oluşturdu. Merkezdeki küçük tüp çiçekler arılara nektar sunuyor. Tozlaşma tamamlandıkça merkez tohumlarla dolacak.',
        fact: 'Ayçiçeği tablası aslında yüzlerce küçük çiçekten oluşan bir çiçek topluluğudur.',
      },
      {
        name: 'Meyve & Tohum',
        emoji: '🌻',
        short: 'Tabla tohumla doldu, baş ağırlaştı.',
        detail:
          'Merkezdeki çiçekler tohumlara dönüştü. Baş ağırlaştıkça bitki hafifçe eğiliyor. Tohumlar yağ ve protein deposudur; kuşlar ve insanlar için besleyicidir.',
        fact: 'Bir ayçiçeği tablasında 1000’den fazla tohum olabilir. Arılar tozlaşmaya yardım ederek tohum sayısını artırır.',
      },
    ],
  },
  tomato: {
    id: 'tomato',
    name: 'Domates',
    subtitle: 'Güneşte kızaran minik hazine',
    emoji: '🍅',
    accent: '#d6563f',
    accentSoft: '#fbe6e0',
    traits: ['Sıcağı sever', 'Salkım çiçek', 'Kırmızı meyve'],
    stages: [
      {
        name: 'Tohum',
        emoji: '🌾',
        short: 'Minik tohumlar nemli toprakta uyandı.',
        detail:
          'Domates tohumları toprağa bırakıldı. Yassı ve hafif tohumlar, nemli ve ılık toprakta uygun koşulları bulduğunda çimlenmeye başlayacak.',
        fact: 'Bir domatesin içinde 50-100 arasında tohum bulunabilir. Bu tohumlar yeni bitkilerin başlangıcıdır.',
      },
      {
        name: 'Çimlenme',
        emoji: '🌱',
        short: 'Tohum çatladı, kökçük aşağı indi.',
        detail:
          'Tohum suyu emdi ve kabuğu çatladı. Kökçük toprağın içine doğru uzanıyor, embriyo ise yukarı çıkmak için hazırlanıyor. Sıcak toprak çimlenmeyi hızlandırır.',
        fact: 'Domates tohumları 20-25 °C’de en iyi çimlenir. Soğuk toprakta çimlenme gecikir.',
      },
      {
        name: 'Filizlenme',
        emoji: '🌿',
        short: 'Minik filiz gün ışığına kavuştu.',
        detail:
          'Yeşil filiz toprağın yüzeyine çıktı ve kotiledon yapraklarını güneşe açtı. Bu yapraklar kısa süre sonra görevini tamamlayacak; yerini gerçek, tüylü domates yaprakları alacak.',
        fact: 'İlk yapraklar tohumdan gelir. Gerçek yapraklar çıktığında bitki kendi besinini fotosentezle üretmeye başlar.',
      },
      {
        name: 'Büyüme',
        emoji: '🪴',
        short: 'Gövde kalınlaştı, tüylü yapraklar açtı.',
        detail:
          'Gövde kalınlaşıyor ve yapraklar genişliyor. Domates yapraklarındaki ince tüyler su kaybını azaltır; salgıladıkları koku ise bazı zararlıları uzak tutar. Kökler su ve mineral almaya devam ediyor.',
        fact: 'Domates yapraklarındaki tüyler sabah çiyini tutar. Bu su, bitkinin kurak saatlerde işine yarar.',
      },
      {
        name: 'Çiçeklenme',
        emoji: '🌼',
        short: 'Sarı yıldız çiçekler salkım hâlinde açtı.',
        detail:
          'Sarı yıldız biçimli çiçekler salkımlar hâlinde açtı. Her çiçek döllenirse bir domatese dönüşebilir. Bu dönemde düzenli sulama meyve tutumunu doğrudan etkiler.',
        fact: 'Domates çiçekleri kendi kendini dölleyebilir. Rüzgâr veya böceklerin oluşturduğu hafif titreşim, polenin dökülmesine yardım eder.',
      },
      {
        name: 'Meyve & Tohum',
        emoji: '🍅',
        short: 'Meyveler kızardı, içinde tohumlar gelişti.',
        detail:
          'Yeşil meyveler olgunlaşarak kızardı ve içindeki tohumlar gelişti. Kırmızı rengin sebebi likopen pigmentidir. Meyveler olgunlaştıkça vitamin ve şeker oranı artar.',
        fact: 'Domates botanik olarak bir meyvedir. İçindeki tohumlar, olgunlaşan meyveyle yayılarak yeni bitkiler oluşturur.',
      },
    ],
  },
}

export const PLANT_ORDER: PlantId[] = ['bean', 'sunflower', 'tomato']
