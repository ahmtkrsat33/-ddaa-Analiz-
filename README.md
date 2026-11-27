# İDDAA ANALİZ

Türkçe, mobil uyumlu futbol istatistik ve maç analiz paneli.

## Mevcut özellikler
- Koyu temalı, mobil uyumlu analiz arayüzü
- Kupon taslağı: toplam oran ve olası brüt dönüş hesabı
- Beklenen değer (EV), adil oran ve ima edilen olasılık hesaplayıcısı
- API-Football için sunucu taraflı günlük fikstür endpointi
- Premium maç kartları: lig, başlama saati, canlı dakika, skor ve 1-X-2 oran alanları
- API-Football maç oranları tarih bazında sayfalı toplu sorguyla alınır; 1-X-2, 1.5/2.5/3.5 gol alt/üst, karşılıklı gol ve çifte şans piyasaları (sağlayıcı kapsamına bağlı)
- Oranlar üç saatlik önbellekte tutulur; sayfalar kullanıcı isteğiyle yüklenir
- Tahmin arşivi: gerçek oranlı maç seçimlerini tarayıcıda saklama
- Sonuç takibi: API-Football tamamlandı durumunu ve skorunu doğruladığında seçimleri doğru/yanlış olarak sonuçlandırma
- API anahtarı yoksa canlı veri olmadığını açıkça belirten durum ekranı
- Oran sorgularında kontrollü sıralı istek, kota hatasında otomatik durdurma ve tarayıcı önbelleği

## Canlı fikstürü etkinleştirme
1. API-Football hesabı açıp API anahtarı al: https://www.api-football.com/pricing/
2. Vercel projesinde **Settings → Environment Variables** bölümüne git.
3. `API_FOOTBALL_KEY` adında değişken oluştur ve anahtarı değer olarak gir.
4. Production ortamını seçip kaydet; ardından yeni deployment oluştur veya `main` dalına yeni commit gönder.

API anahtarı yalnızca sunucu tarafındaki API fonksiyonlarında kullanılır; tarayıcıya gönderilmez. Endpoint `date=YYYY-MM-DD` parametresi kabul eder ve saatleri Europe/Istanbul zaman diliminde ister. Yanıtlar kısa süreli önbelleğe alınır.

## Önemli veri notu
Canlı fikstür API anahtarı ve sağlayıcı paket kapsamı gerektirir. Liglerin veri kapsamı değişebilir. Oran kapsamı maç ve lig bazında değişebilir. Arşiv şu an tarayıcıya özeldir; farklı cihazlar arasında senkronize edilmez. Sonuçlar yalnızca sağlayıcı tamamlanmış maç ve skor döndürdüğünde kesinleştirilir. Demo maç, oran ve tahmin verileri kaldırılmıştır. Uygulama yalnızca sağlayıcıdan dönen gerçek fikstür ve oranları gösterir; veri yoksa bunu açıkça belirtir.

## Yol haritası
1. API-Football anahtarıyla fikstürü etkinleştirmek ve lig kapsamını doğrulamak
2. Takım formu, iç/dış saha ve gol istatistikleri
3. Şeffaf olasılık modeli, adil oran ve beklenen değer
4. Veri kalitesi, belirsizlik ve tahmin arşivi
5. Sonuç takibi ve geçmiş performans raporu

Tahminler olasılıksaldır; kesin kazanç veya garanti vaat edilmez. Sorumlu karar ver.


## Kota ve kesinti davranışı

API-Football yanıtı kota veya plan sınırı hatası verirse uygulama bunu gerçek veri eksikliği olarak ayırt eder; sahte oran veya maç üretmez. Başarıyla alınan günlük fikstür aynı tarayıcıda yerel önbelleğe yazılır ve sağlayıcı geçici olarak yanıt vermezse son kayıtlı gerçek fikstür gösterilebilir. Oran kapsamı maç ve lig bazında değişebilir.


Oran sorguları artık aynı anda toplu şekilde gönderilmez; küçük gruplar halinde sıralı çalışır. Sağlayıcı `requests` kota hatası döndürürse yeni oran istekleri durdurulur ve arayüzde gerçek durum gösterilir. Kota doluyken oran üretilemez; kullanıcıya sahte değer gösterilmez.
