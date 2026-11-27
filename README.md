# İDDAA ANALİZ

Türkçe, mobil uyumlu futbol istatistik ve maç analiz paneli.

## Mevcut özellikler
- Koyu temalı, mobil uyumlu analiz arayüzü
- Günün En Güçlü 5 alanı (şimdilik yalnızca örnek arayüz verisi)
- Kupon taslağı: toplam oran ve olası brüt dönüş hesabı
- Beklenen değer (EV), adil oran ve ima edilen olasılık hesaplayıcısı
- API-Football için sunucu taraflı günlük fikstür endpointi
- Premium maç kartları: lig, başlama saati, canlı dakika, skor ve 1-X-2 oran alanları
- API-Football maç oranı endpointi; 1-X-2, 2.5 gol alt/üst, karşılıklı gol ve çifte şans piyasaları (sağlayıcı kapsamına bağlı)
- Tahmin arşivi: gerçek oranlı maç seçimlerini tarayıcıda saklama
- Sonuç takibi: API-Football tamamlandı durumunu ve skorunu doğruladığında seçimleri doğru/yanlış olarak sonuçlandırma
- API anahtarı yoksa canlı veri olmadığını açıkça belirten durum ekranı

## Canlı fikstürü etkinleştirme
1. API-Football hesabı açıp API anahtarı al: https://www.api-football.com/pricing/
2. Vercel projesinde **Settings → Environment Variables** bölümüne git.
3. `API_FOOTBALL_KEY` adında değişken oluştur ve anahtarı değer olarak gir.
4. Production ortamını seçip kaydet; ardından yeni deployment oluştur veya `main` dalına yeni commit gönder.

API anahtarı yalnızca sunucu tarafındaki `/api/fixtures` fonksiyonunda kullanılır; tarayıcıya gönderilmez. Endpoint `date=YYYY-MM-DD` parametresi kabul eder ve saatleri Europe/Istanbul zaman diliminde ister. Yanıtlar kısa süreli önbelleğe alınır.

## Önemli veri notu
Canlı fikstür API anahtarı ve sağlayıcı paket kapsamı gerektirir. Liglerin veri kapsamı değişebilir. Oran kapsamı maç ve lig bazında değişebilir. Arşiv şu an tarayıcıya özeldir; farklı cihazlar arasında senkronize edilmez. Sonuçlar yalnızca sağlayıcı tamamlanmış maç ve skor döndürdüğünde kesinleştirilir. Günün 5 seçeneği alanındaki yüzdeler ve oranlar örnek veridir; gerçek tahmin veya bahis önerisi değildir.

## Yol haritası
1. API-Football anahtarıyla fikstürü etkinleştirmek ve lig kapsamını doğrulamak
2. Takım formu, iç/dış saha ve gol istatistikleri
3. Şeffaf olasılık modeli, adil oran ve beklenen değer
4. Veri kalitesi, belirsizlik ve tahmin arşivi
5. Sonuç takibi ve geçmiş performans raporu

Tahminler olasılıksaldır; kesin kazanç veya garanti vaat edilmez. Sorumlu karar ver.
