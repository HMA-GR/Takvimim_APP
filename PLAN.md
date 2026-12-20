# Takvimim — İlk sürüm planı

Takvimim, Android ve Windows için Türkçe bir takvim ve ajanda uygulamasıdır. Takvim her cihazda yerel olarak çalışır. İki uygulama aynı yerel ağda açıkken veriler eşitlenebilir.

## Takvim ve etkinlikler

- Aylık takvimde bir gün seçildiğinde o günkü etkinlikler ve gün kayıtları gösterilir. **Bugün** düğmesi takvimi bugüne getirir.
- Ekleme menüsünde **Etkinlik**, **Resmi tatil** ve **Önemli Gün** seçenekleri bulunur.
- **Etkinlik** menüsünden tek seferlik bir etkinlik oluşturulabilir veya kayıtlı bir etkinlik tipi seçilebilir. Kayıtlı tip seçildiğinde etkinlik doğrudan eklenir.
- Takvimdeki bir etkinliğe dokunarak başlangıç ve bitişi, notu ve bildirimleri düzenlemek ya da etkinliği silmek mümkündür. Birden fazla güne yayılan etkinlik, kapsadığı günlerde görünür.
- Saatleri çakışan etkinlikler takvimde birlikte bulunabilir. Çakışma bilgisi eklemeyi durdurmadan gösterilir.

## Kayıtlı etkinlik tipleri

- Etkinlik tipleri oluşturulabilir, düzenlenebilir ve silinebilir. Her tipin adı, rengi, varsayılan başlangıç saati, süresi ve bildirim tercihleri vardır.
- Örneğin **Nöbet** tipi 09.30 başlangıç ve 24 saat süreyle kaydedilir. 12 Mayıs için seçildiğinde etkinlik 12 Mayıs 09.30'da başlar, 13 Mayıs 09.30'da biter ve iki tarihte de görünür.
- Bir tip düzenlendiğinde yeni ayarlar sonraki eklemelerde kullanılır. Tip silindiğinde, o tipten daha önce oluşturulan etkinlikler takvimde kalır.

## Resmi tatil ve Önemli Gün

- Her iki kayıt türü de kullanıcı tarafından elle eklenir. Uygulama hazır bir resmî tatil listesi yüklemez.
- Bir güne dokunarak **Resmi tatil** veya **Önemli Gün** eklenebilir. Bir etkinliğin ayrıntılarından da o tarihe ayrı bir **Resmi tatil** veya **Önemli Gün** kaydı eklenebilir.
- Kayıtta ad, tarih ve isteğe bağlı **Her yıl tekrarla** ayarı bulunur. Yıllık tekrar aynı gün ve ayda görünür. Tarihi değişen tatiller ilgili yıla elle eklenebilir.
- Bu kayıtlar takvimde ve seçilen günün listesinde türlerine göre ayırt edilir. O gün saatli bir etkinlik olmasa da görünürler. Kayıt açılarak düzenlenebilir veya silinebilir.

## Bildirimler

- Bildirimler yalnızca Android telefona gelir. Etkinliğin başlamasından önceki hatırlatma ve bitiş bildirimi ayrı ayrı ayarlanabilir. **Önemli Gün** için isteğe bağlı hatırlatma eklenebilir.
- Etkinlik düzenlendiğinde telefon bildirimleri yeniden planlar. Etkinlik silindiğinde ilgili bildirimler iptal edilir. Bildirim izninin durumu ayarlarda gösterilir.

## Yerel kayıt, JSON yedeği ve eşitleme

- Etkinlikler, etkinlik tipleri, resmî tatiller, önemli günler ve bildirim tercihleri cihazda yerel dosyalarda saklanır. Kullanım için internet, hesap, merkezi sunucu veya veritabanı gerekmez.
- Kullanıcı JSON yedeği alabilir ve bu dosyayı yeni telefonda içe aktarabilir. İçe aktarmadan önce özet gösterilir. Varsayılan işlem birleştirmedir. Aynı yedeği tekrar içe aktarmak kayıtları çoğaltmaz. Mevcut verileri yedekle değiştirme işlemi ayrıca onay ister.
- Android ve Windows uygulamaları aynı yerel ağda ve açıkken, eşleştirilen cihazlar arasında değişiklikler iki yönde aktarılır. **Şimdi eşitle** seçeneği ve son başarılı eşitleme zamanı gösterilir. JSON yedeği almak veya geri yüklemek için diğer cihazın açık olması gerekmez.
- Silinen kayıtlar diğer cihaza da yansır. Aynı kayıt iki cihazda farklı biçimde değiştirilirse, kullanıcı hangi sürümün kalacağını seçer. İçe aktarma veya eşitleme sonrası Android, gelecekteki bildirimleri günceller.

## İlk sürümün kabul senaryoları

1. Kayıtlı **Nöbet** tipini seçince iki güne yayılan etkinlik tek seçimde eklenir. Etkinlik açılarak düzenlenebilir ve silinebilir.
2. Elle eklenen yıllık bir **Resmi tatil** ve bir **Önemli Gün**, sonraki yıl aynı tarihlerde ve saatli etkinlik bulunmasa da görünür.
3. Android'de başlangıç ve bitiş bildirimleri ayrı çalışır. Bir etkinliği taşımak veya silmek eski bildirimleri kaldırır.
4. JSON yedeği yeni telefona aktarılabilir. Aynı yedeği tekrar aktarmak kayıt sayısını artırmaz.
5. Aynı ağda açık olan Android ve Windows uygulamaları eklemeleri, düzenlemeleri ve silmeleri iki yönde eşitler. İki cihazda farklı düzenlenen aynı kayıt için sürüm seçimi gösterilir.

## Tasarım aşaması

Android ve Windows yerleşimleri birlikte seçilecek. İlk taslaklar gün seçme, kayıtlı bir nöbeti ekleme, ayrı bir gün kaydı oluşturma ve etkinliği açıp düzenleme akışlarını gösterecek.
