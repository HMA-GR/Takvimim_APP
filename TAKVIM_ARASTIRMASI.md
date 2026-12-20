# Takvimim — Benzer uygulamalar ve tasarım önerileri

Tasarım için seçilen **A yaklaşımı** ay görünümünü ana ekran yapar. Google Calendar ve Fossify, ay görünümünün yerleşimi için iyi örnekler sunuyor. Nöbet ekleme akışına en yakın örnekler Business Calendar 2 ve Supershift. Takvimim için önerim, bu iki kullanım biçimini birleştirmek: ayı bir bakışta taramak ve seçilen güne bir kayıtlı etkinliği tek seçimle eklemek.

Bu rapor [ilk sürüm planına](PLAN.md) eşlik eder. Android ve Windows kapsamı, elle girilen resmî tatiller, yalnızca Android bildirimleri ve yerel ağda eşitleme önceki ürün kararlarıdır. Aşağıdaki ek özellikler değerlendirme önerileridir.

## Araştırma kapsamı

Google Play ve Apple App Store’un ABD İngilizcesi listelerindeki geliştirici açıklamaları, mağazalardaki tanıtım ekran görüntüleri ve GitHub’daki proje belgeleri, görseller ve kullanım kılavuzları karşılaştırıldı. Supershift ve Business Calendar 2 gibi nöbet ve hızlı planlama odaklı örnekler, genel amaçlı takvimlerle birlikte seçildi. LocalSend, cihazlar arası yerel bağlantı deneyimi için ayrıca incelendi. Bulgular yayımlanmış belgelere ve erişilebilen görsellere dayanıyor. Uygulamalar kurulmadığı için hız, çevrimdışı davranış, bildirim zamanlaması ve eşitleme sonuçları cihaz üzerinde ölçülmedi.

## Karşılaştırma

| Uygulama | İncelenen kaynaklar | Özellik ve tasarım yönü | Takvimim için karşılığı |
| --- | --- | --- | --- |
| Google Calendar | [Google Play](https://play.google.com/store/apps/details?id=com.google.android.calendar&hl=en&gl=US), [App Store](https://apps.apple.com/us/app/google-calendar-get-organized/id909319292) | Ay, hafta ve gün görünümleri. Renkli etkinlikler, görevler, paylaşılan takvimler ve aynı Google hesabıyla bilgisayardan erişim. | Aylık ızgara ve renkle tarama. Hesap üzerinden eşitleme Takvimim’in yerel ağ akışından farklı. |
| Business Calendar 2 | [Google Play](https://play.google.com/store/apps/details?id=com.appgenix.bizcal&hl=en&gl=US) | Şablonla iki dokunuşta planlama, bir planı birden çok güne kopyalama, ay planlayıcısı, yerel kullanım ve bir etkinlik için beşe kadar hatırlatıcı. Mağaza metni ICS dışa ve içe aktarmayı premium özellikler arasında sayıyor. | Hazır etkinlik tipi satırında saat ve süre. İleride çoklu güne uygulama için en yakın örnek. |
| Supershift | [Google Play](https://play.google.com/store/apps/details?id=app.supershift&hl=en&gl=US), [App Store](https://apps.apple.com/us/app/supershift-shift-work-calendar/id1104165041) | Renk ve simgeyle vardiya tipleri, aynı güne birden çok vardiya, döngüler, çevrimdışı kullanım ve isteğe bağlı bulut eşitlemesi. iOS açıklamasında vardiya türüne bağlı uyanma alarmı belgelenmiş. | Nöbetleri aylık görünümde ayırt etmek ve tipi tekrar kullanmak. Vardiya alarmı, Takvimim’deki başlangıç hatırlatması ile bitiş bildiriminin ikisini birden doğrulamaz. |
| Fantastical | [App Store](https://apps.apple.com/us/app/fantastical-calendar/id718043190) | Tam ekran ay, hafta, gün, çeyrek ve yıl görünümleri. DayTicker, doğal dilde etkinlik girişi ve abonelik kapsamındaki etkinlik/görev şablonları ile şablon eşitlemesi. | Hızlı oluşturma ayrı bir ürün değeri. Takvimim’de Türkçe kayıtlı tip seçimi, bilinen bir nöbeti eklemek için daha doğrudan bir akış sunar. |
| TimeTree | [Google Play](https://play.google.com/store/apps/details?id=works.jubilee.timetree&hl=en&gl=US), [App Store](https://apps.apple.com/us/app/timetree-shared-calendar/id952578473) | Paylaşılan takvimler, etkinlik içi sohbet ve fotoğraf, bildirimler, birden çok takvim ve web erişimi. | Kayıt ayrıntıları açıldığında takvim bağlamını korumak. Eşitlenen iki cihaz, aynı kişinin takvimi için kullanılır. |
| Fossify Calendar | [Google Play](https://play.google.com/store/apps/details?id=org.fossify.calendar&hl=en&gl=US), [GitHub](https://github.com/FossifyOrg/Calendar) | Açık kaynak Android takvimi. Görsellerde renkli kısa etkinlik çubukları ve birden fazla güne uzanan kayıtlar var. Süre, hatırlatma, tekrar ve filtreler belgelenmiş. | Android hücrelerinde kısa başlık ve devam işareti. Dar ekranda kesilen uzun başlıklar, gün ayrıntısında tam okunmalı. |
| Etar Calendar | [Google Play](https://play.google.com/store/apps/details?id=ws.xsoh.etar&hl=en&gl=US), [GitHub](https://github.com/Etar-Group/Etar-Calendar) | Aylık, haftalık, günlük ve ajanda görünümleri. Android takvim deposu, yerel takvim ve ICS içe/dışa aktarma. GitHub belgesinde ICS içe aktarmayla ilgili bilinen sorunlar yer alıyor. | Çevrimdışı takvim ve taşınabilir dışa aktarımın ayrı işlevler olarak görünmesi. Dosyayı uygulanmadan önce doğrulamak ve sonucu özetlemek. |
| Nextcloud Calendar | [GitHub](https://github.com/nextcloud/calendar), [Kullanım kılavuzu](https://github.com/nextcloud/documentation/blob/master/user_manual/groupware/calendar.rst) | Nextcloud sunucusuna bağlı masaüstü web takvimi. Etkinlik düzenleme, çoğaltma, silme, yıllık tekrar, hatırlatmalar ve ICS. | Geniş takvimde tarih bağlamını koruyan ayrıntılar. Saatli ve tüm gün kayıtlarının belirgin ayrımı. |

## Uygulama incelemeleri

### Google Calendar — A seçeneğinin başlangıç noktası

Google Play’deki ay görseli ince ızgara çizgileri, seçili tarihte belirgin bir işaret ve hücre içinde kısa, renkli etkinlik çubukları gösteriyor. Gün ve etkinlik ayrıntısı da ayrı görsellerde gösteriliyor. Takvimim için önemli olan alışkanlık, ay başlığı altında yedi günlük ızgarayı taramak ve bir tarihe gidildiğinde hangi günün seçildiğini hemen anlamak. **Bugün**, ay gezinmesi ve **Ekle** görünür kalmalı. Takvimim’in tipografisi, renkleri, simgeleri ve ayrıntı paneli kendine ait olmalı. [Google Play](https://play.google.com/store/apps/details?id=com.google.android.calendar&hl=en&gl=US) · [App Store](https://apps.apple.com/us/app/google-calendar-get-organized/id909319292)

### Business Calendar 2 ve Supershift — Nöbeti hızla kaydetmek

Business Calendar 2’nin ay görsellerinde gün hücrelerine birden fazla satır sığıyor ve en altta renkli takvim filtreleri yer alıyor. Bu yoğunluk, daha seyrek bir ay ekranı ile yoğun günleri açınca gösterme yaklaşımını karşılaştırmak için iyi bir örnek. Uygulama şablonla hızlı eklemeyi ve mevcut bir kaydı birden çok güne kopyalamayı ayrı işlemler olarak sunuyor. Bu ayrım Takvimim için işe yarar: **Nöbet** tipi o günkü başlangıç ve süreyle tek kayıt üretir. Planın birçok güne uygulanması, ihtiyaç doğarsa ayrı bir işlem olabilir. Mağaza açıklamasındaki çoklu hatırlatma, Takvimim’in “başlangıçtan önce” ve “bitişte” olarak adlandırılmış iki ayarından daha geniş bir özelliktir. [Business Calendar 2 — Google Play](https://play.google.com/store/apps/details?id=com.appgenix.bizcal&hl=en&gl=US)

Supershift’in iki mağazadaki açıklamaları aynı gün birden fazla vardiya, vardiyaya özgü renk ve simge, çevrimdışı kayıt ve vardiya döngülerini doğruluyor. Her iki mağazanın ay görsellerinde kısa vardiya adları renkli yatay satırlarda gösteriliyor. Bazı hücrelerde vardiya ve kişisel plan aynı gün altında ayrı satırlarda görünüyor. Bu, ay görünümünde kayıt türünü tanımayı saatleri okumaktan önceye almanın iyi bir örneği. Takvimim’de renk isteğe bağlı bir görsel ipucu olabilir. Nöbet adı ve durum işaretleri de kalmalı. iOS sayfasındaki uyanma alarmı Android sayfasında aynı biçimde belgelenmediği için Android özelliği olarak değerlendirilmedi. [Supershift — Google Play](https://play.google.com/store/apps/details?id=app.supershift&hl=en&gl=US) · [Supershift — App Store](https://apps.apple.com/us/app/supershift-shift-work-calendar/id1104165041)

### Fantastical ve TimeTree — Ayrıntıya geçiş ve ekran kapsamı

Fantastical hızlı eklemeyi doğal dil girişi, varsayılan uyarılar ve yeniden kullanılabilir şablonlarla destekliyor. App Store görsellerinde kısa tarih şeridiyle günlere ayrılmış liste, geniş ay ızgarası ve yıllık görünüm örnekleri yer alıyor. Şerit ve liste, ay odaklı ana görünümü değiştirmeden seçili gün paneli için fikir veriyor. Takvimim taslağında önce seçili günün ve hazır tipin görünürlüğünü sınamak, doğal dil girişi gibi daha kapsamlı bir özelliğe göre nöbet akışını daha doğrudan ele alır. [Fantastical — App Store](https://apps.apple.com/us/app/fantastical-calendar/id718043190)

TimeTree’nin mağaza görsellerinde aylık çizelge, özel gün çıkartmaları ve bir etkinliğin ayrı ayrıntı sayfası görünüyor. Paylaşılan planın ayrıntısında sohbet ve fotoğraflar da yer alıyor. Özel gün işaretinin saatli kayıtlar arasında hemen fark edilmesi Takvimim için uygulanabilir bir fikir. Takvimim’de ayrıntı ekranı daha dar görevleri taşır: saat ve tarihleri okumak, notu veya bildirimi düzenlemek, silmek ve aynı tarihte ayrı bir gün kaydı oluşturmak. [TimeTree — Google Play](https://play.google.com/store/apps/details?id=works.jubilee.timetree&hl=en&gl=US) · [TimeTree — App Store](https://apps.apple.com/us/app/timetree-shared-calendar/id952578473)

### Fossify, Etar ve Nextcloud — Izgara, okunabilirlik ve dosya aktarımı

Fossify’nin Android ay görselinde etkinlik adları renkli satırlarda ve çok günlük bir kayıt bitişik hücrelere yayılarak gösteriliyor. Bazı başlıklar dar hücrede kesiliyor. Ayrı bir görsel daha küçük tarih ızgarasını nokta işaretleri ve altındaki listeyle birleştiriyor. A seçeneği için ana ızgarayı geniş tutup hücre başına bir kısa satır ve taşan kayıt sayısı göstermek, iki yaklaşımın okunabilir yönlerini birleştirir. [Fossify — Ay ekranı](https://github.com/FossifyOrg/Calendar/blob/main/fastlane/metadata/android/en-US/images/phoneScreenshots/1_en-US.png) · [Fossify — Kompakt ızgara ve liste](https://github.com/FossifyOrg/Calendar/blob/main/fastlane/metadata/android/en-US/images/phoneScreenshots/4_en-US.png)

Etar’ın depodaki animasyonunda günlük ve haftalık saat blokları, görünüm menüsü ve artı düğmesi görülebiliyor. Android takvim sağlayıcısına dayanmasına rağmen bir çevrimdışı takvim oluşturma seçeneği sunuyor. Takvimim’in kendi JSON yedeği ise cihaz değişiminde etkinlik tiplerini ve özel gün türlerini de geri yüklemek için kullanılacak. [Etar — Geliştirici animasyonu](https://github.com/Etar-Group/Etar-Calendar/blob/master/metadata/animation.gif) · [Etar — Proje belgesi](https://github.com/Etar-Group/Etar-Calendar#features)

Nextcloud’un masaüstü görseli **Today** ve **Event** denetimlerini görünür tutuyor ve tüm gün kayıtlarını saat ızgarasından ayrı gösteriyor. Görseldeki düzen haftalık. Takvimim’in Windows ay ekranında aynı ayrım, hücrede özel gün işareti ve açılan ayrıntılarda saatli etkinlik listesinin üstünde tür adı olarak kullanılabilir. [Nextcloud — Ekran görüntüsü](https://github.com/nextcloud/documentation/blob/master/user_manual/groupware/images/calendar_application.png) · [Nextcloud — Kullanım kılavuzu](https://github.com/nextcloud/documentation/blob/master/user_manual/groupware/calendar.rst)

### LocalSend — Yerel bağlantı deneyimi

LocalSend, Android ve Windows dâhil olmak üzere aynı yerel ağda, harici sunucuya ihtiyaç duymadan cihazdan cihaza aktarım yapıyor. Projenin sorun giderme bölümü, güvenlik duvarı ve misafir ağlarında cihaz yalıtımı yüzünden aynı ağa bağlı cihazların birbirini her zaman göremeyebileceğini belgeliyor. Takvimim’de cihaz adı, eşleşme durumu, **Şimdi eşitle**, son başarılı eşitleme zamanı ve bağlantı kurulamıyorsa kısa bir açıklama gösterilebilir. Dosya aktarımı örneği bağlantı deneyimine ışık tutar. İki yönlü düzenleme, silme ve çakışma çözümü Takvimim’in kendi veri akışlarıdır. [LocalSend — Proje belgesi](https://github.com/localsend/localsend#about) · [LocalSend — Windows ve ağ sorunları](https://github.com/localsend/localsend#troubleshooting)

## A seçeneği için tasarım önerisi

| Alan | Android | Windows |
| --- | --- | --- |
| Aylık görünüm | Ay adı, önceki/sonraki ay, **Bugün** ve tam genişlikte ay ızgarası. Dar hücrede kısa etkinlik başlığı, özel gün simgesi ve gerekirse `+2` gibi taşma sayısı. | Ay ızgarası pencerenin büyük bölümünü kullanır. Geniş hücrelerde birden fazla başlık görünür. |
| Güne dokunma veya tıklama | Alt panel seçili tarihin etkinliklerini açar. Kapatıldığında aynı ay korunur. | Ayrıntılar tıklamayla açılır. Aylık görünümün genişliği varsayılan olarak korunur. |
| Hızlı ekleme | **Ekle** menüsünde **Etkinlik**, **Resmi tatil**, **Önemli Gün**. Etkinlik tipinin altında `09.30 · 24 saat` bilgisi görünür. | Aynı menü ve seçili tarih. Klavyeyle gün seçme ve kaydı açma desteklenebilir. |
| Çok günlü nöbet | Her iki günde aynı renk ve bir devam işareti. Ayrıntıda `12 Mayıs 09.30 → 13 Mayıs 09.30`. | Alan yeterliyse ardışık günlerde sürekliliği gösteren çubuk. Çubuğun iki parçası da aynı kaydı açar. |
| Özel günler | Izgarada farklı simgeler. Seçili günde **Resmi tatil** ve **Önemli Gün** etiketleri saatli kayıtlardan önce yer alır. | Hücrede simge ve ad birlikte kullanılabilir. Renk, türü anlamak için tek ipucu olmaz. |
| Eşitleme ve yedek | Ayarlarda ayrı **Cihaz eşitleme** ve **JSON yedeği** işlemleri. Bildirim izin durumu bu cihazda görünür. | Aynı eşitleme ve yedek akışları. Etkinlik ayrıntılarında Android’de uygulanacak bildirim tercihi düzenlenebilir. |

Türkçe takvimde haftayı pazartesi başlatmak, 24 saat biçimi kullanmak ve **bugün** ile **seçili gün** için iki farklı işaret göstermek önerilir. Taşma sayısı, olay renkleri ve tür simgeleri klavye veya ekran okuyucuyla gezildiğinde anlamlı etiketlere sahip olmalı.

**Nöbet senaryosu.** 12 Mayıs’ı seç → **Ekle → Etkinlik → Nöbet**. Kayıt hemen 12 ve 13 Mayıs’ta görünür. Tip seçicisindeki saat ve süre, bir onay adımı eklemeden işin sonucunu açıklar. Her iki günden aynı etkinlik açılır. Etkinlik ayrıntısından **Resmi tatil** veya **Önemli Gün** eklenirse seçili tarih önceden doldurulur ve ayrı bir kayıt oluşturulur.

## Özellik öncelikleri

| Öncelik | Öneri | Neden |
| --- | --- | --- |
| İlk taslak | 24 saatlik nöbet, yoğun gün, yalnızca özel gün içeren tarih ve boş gün örnekleri | Aylık görünümün okunabilirliğini gerçek kullanım durumlarında doğrular. |
| İlk taslak | Eşitleme durumları, çakışma seçimi ve JSON geri yükleme önizlemesi | Cihazlar arası eşitleme ile dosyadan geri yükleme arasındaki farkı görünür kılar. İçe aktarma özetinde yeni, mevcut ve geçersiz kayıt adetleri gösterilebilir. |
| İlk taslak | **Başlangıçtan önce** ve **Bitişte** ayarlarının ayrı görünmesi | Ön hatırlatma saatini, etkinliğin bitişinde alınacak bildirimle karıştırmayı önler. Android’de izin kapalıysa plan kaydı yapılabilir ve bildirim durumu gösterilir. |
| Sonraki değerlendirme | **Aynı tipi birden fazla güne ekle** | Business Calendar 2’nin toplu kopyalama örneği. Düzensiz nöbetler çok sayıda güne elle giriliyorsa ilk değerlendirilecek ek özellik. |
| Sonraki değerlendirme | **Vardiya döngüsü** | Supershift’in tekrar örneği. Düzenli bir örüntü ortaya çıktığında uygulanacak günlerin önizlemesiyle değerlendirilebilir. |
| Sonraki değerlendirme | **Nöbet sayısı ve toplam süre**, tip filtresi | Supershift’in raporları ve Fossify’nin filtreleriyle benzer kullanım. Önce ay ekranında hangi bilgiye erişmenin zor kaldığı görülebilir. |
| Sonraki değerlendirme | **ICS dışa aktarma** | Etar, Nextcloud ve Business Calendar 2’de belgelenen bir taşıma seçeneği. Diğer takvimlerle paylaşım gerekirse eklenebilir. JSON, Takvimim kayıt tipleri ve tercihleri için tam yedek olarak kalır. |

İlk tasarım karşılaştırmasında Android ve Windows’ta aynı örnek ay gösterilmeli. Kullanıcı **Nöbet** türünü ve iki güne yayıldığını ilk bakışta tanıyabiliyor mu, resmî tatili saatli bir etkinlik olmadan fark edebiliyor mu ve mevcut kayda tekrar ulaşıp düzenleyebiliyor mu? Bu üç kontrol, A yerleşiminin uygunluğunu yeni ekranlar eklemeden değerlendirmeyi sağlar.
