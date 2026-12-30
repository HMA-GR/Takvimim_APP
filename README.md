# Takvimim

Takvimim, Android ve Windows için çevrimdışı çalışabilen kişisel takvim ve ajandadır. Aylık takvimden bir gün seçerek saatli gün görünümüne geçebilir, üst menüden Ay, Hafta veya Gün görünümünü açabilirsin. Geçmiş tarihler ve biten etkinlikler daha soluk görünür.

## Kurulum

Paketleri GitHub Releases sayfasından indir. [Takvimim 1.9.3](https://github.com/HMA-GR/Takvimim_APP/releases/tag/v1.9.3)

| Cihaz | Dosya | Açılış |
| --- | --- | --- |
| Android 8 ve sonrası | `Takvimim-1.9.3-android.apk` | İndirdiğin APK’yı cihazda aç ve Android’in kurulum adımlarını tamamla. |
| Windows x64 | `Takvimim-1.9.3-windows-x64.zip` | ZIP’in tamamını bir klasöre çıkar ve içindeki **Takvimim.exe** dosyasını aç. Bu dağıtım taşınabilir bir pakettir. |

## Kullanım

- **Şimdi** düğmesi bugünün gün görünümünü açar ve geçerli saat çizgisini ortalar.
- Android’in geri tuşu veya hareketi önceki menüyü ya da takvim görünümünü açar. Uygulamadan çıkmak için açık menü yokken Ay görünümünde geri git.
- Takvim alanında sola kaydırarak sonraki güne, haftaya veya aya geçebilirsin. Sağa kaydırmak önceki dönemi açar. Fareyle de takvim alanını sağa veya sola sürükleyebilirsin.
- Haftadaki **GMT** düğmesi Ay, Hafta ve Gün görünümlerinin saat dilimini değiştirir. Etkinlik formundaki **GMT** ise yalnızca o etkinliğin başlangıç tarih ve saatini yorumlar. İki ayar da başlangıçta GMT+3’tür. Örneğin GMT+0’da 20.00’ye kaydedilen etkinlik GMT+3 takviminde 23.00’te görünür. Saat dilimleri sabit GMT farklarıdır.
- Gün veya Hafta görünümünde boş bir saat dilimine tıklayınca etkinlik formu o gün ve başlangıç saatiyle açılır. Çizelgeler yarım saatlik dilimlere ayrılmıştır.
- Gün ve Hafta görünümlerinde etkinliğe tıklayarak saat ve yer bilgilerini açabilirsin.
- **Ekle → Etkinlik** altında tek seferlik bir etkinlik oluşturabilir veya kayıtlı bir etkinlik tipini doğrudan seçebilirsin. Etkinliklerde yer, süre, not ve bildirim tercihleri düzenlenebilir.
- Android’de Takvimim simgesine uzun basıp **Sesli etkinlik** seç. “Takvime yarın 14.30’da nöbet yaz, yarım saat kala bana haber ver” dediğinde etkinlik adı **nöbet**, hatırlatma saati **14.00** olur. “15 dakika önce ve 30 dakika önce hatırlat” komutu iki bildirim ekler. **Bildirim istemiyorum** komutu bildirimleri kapatır. Yıl söylenmezse tarihin bir sonraki tekrarını kullanır. Saat söylenmezse eşleşen kayıtlı tipin saati veya 09.00 önerilir.
- Sesli etkinlik formu eksiksizse 6 saniye sonra kaydedilir. Bir alanı düzenlemeye başlarsan veya bildirim zamanı anlaşılamazsa otomatik kayıt durur. Eksik alanları doldurup **Kaydet**’e dokunabilirsin. Konuşmayı yazıya çevirmek için cihazdaki Android konuşma hizmeti kullanılır. Çevrimdışı çalışma, bu hizmetin Türkçe desteğine bağlıdır.
- “Yarın 14.30’da nöbeti kur, bildirimi yarım saat önceye ayarla” dediğinde iki komut ayrı yorumlanır. Android bildirimleri veya etkinlik kategorisi kapalıysa formdan ayarlara gidebilirsin. Hatırlatma saati geçtiyse uygulama kaydetmeden önce saati kontrol etmeni ister.
- **Ekle → Etkinlik → Birden çok güne ekle** yolundan bir etkinlik tipi seç. Aylar arasında gezerek istediğin günleri işaretle ve **Seçili günlere ekle** seçeneğine dokun.
- **Etkinlik öncesi bildirim ver** seçeneğini işaretleyip bildirimin tarihini ve saatini seç. **Bildirim ekle** ile başka zamanlar ekleyebilirsin. Bitiş bildirimi ayrı kalır ve önceki hatırlatmalar korunur.
- Alt menüdeki zincir simgesinden **Rutinlerini gör → Rutin Oluştur** yolunu izleyebilirsin. Rutin, başlangıç günü dahil belirlediğin gün sayısı kadar her gün bir etkinlik gösterir.
- Türkiye resmî tatilleri takvimde turkuaz renkte otomatik görünür. Yarım günler başlangıç saatiyle gösterilir.
- **Önemli Gün** için sabit tarih veya **Detaylı Ekle** ile her yıl yeniden hesaplanan bir gün seçebilirsin. Örneğin Mayıs’ın ikinci pazarı ya da Şubat’ın son günü. Her hatırlatmanın tarihini ve saatini seçebilir, **Bildirim ekle** ile başka hatırlatmalar ekleyebilirsin. Yıllık tekrarda her hatırlatma, önemli günden seçtiğin kadar gün önce ve aynı saatte verilir.
- Yeni etkinliklerin varsayılan rengi kırmızıdır. Kayıt sırasında renk seçebilirsin. Android’de bitiş bildiriminden **Tamamlandı** seçilen etkinlik takvimde soluk yeşil görünür.
- **JSON yedeği** ile takvimi bir dosyaya aktarabilirsin. İçe aktarırken birleştirme ya da takvimi tümüyle değiştirme seçeneği vardır. Yedek, yer ve not gibi alanları da içerir.
- Android’de etkinlik ve rutin bildirimleri ayrı bildirim kanallarıdır. Bildirim izinlerini Android’in Takvimim için sunduğu uygulama ayarlarından yönetebilirsin. **Tam zamanında bildirim** izni kapalıysa Android bildirimi geciktirebilir. Windows yalnızca takvim verisini gösterir.

### Android ve Windows arasında eşitleme

1. İki cihazı aynı yerel ağa bağla ve Takvimim’i ikisinde de açık tut.
2. Windows’ta **Cihaz eşitleme → Windows eşitlemesini başlat** seçeneğini aç. Windows izin isterse uygulamaya özel ağ erişimi ver. Gösterilen eşleştirme kodunu kopyala.
3. Android’de **Cihaz eşitleme** bölümüne kodu yapıştır ve **Eşleştir** seçeneğine dokun. Ardından **Şimdi eşitle** seçeneğini kullan.
4. Aynı kayıt iki cihazda da eşitleme öncesinde farklı düzenlendiyse, tutulacak sürümü seç. Silinen kayıtlar da eşitlenir.

Windows’ta eşitleme oturumunu durdurabilir veya uygulamayı kapatabilirsin. Sonraki kullanımda Windows eşitlemesini yeniden başlat. Windows’un yerel IP adresi değişirse telefondaki eşleşmeyi kaldırıp yeni kodla eşleştir. Bağlantı eşleştirilen Windows sertifikası üzerinden TLS kullanır. Eşleştirme kodunu yalnızca eşleştireceğin telefonla paylaş.

Saat dilimi kaydedilmiş etkinlikleri eşitlemek için her iki cihazı da 1.7.0 veya üzeri bir sürüme güncelle. Eski JSON yedekleri yeni sürümde açılabilir.
Detaylı tarih veya tarihli hatırlatma içeren önemli günleri eşitlemek için iki cihazda da 1.8.0 veya üzeri gerekir.
Birden çok hatırlatma içeren önemli günleri eşitlemek için iki cihazda da 1.8.1 veya üzeri gerekir.

### Türkiye resmî tatil verisi

Uygulama, [Python holidays](https://github.com/vacanza/holidays/tree/v0.111) projesinin Türkiye takviminden üretilen 2000–2032 tarih tablosunu içerir. Kaynak, 2429 sayılı Kanun ve Diyanet takvimine referans verir. Liste tam günleri, arefeleri ve 28 Ekim yarım gününü içerir. Uygulama tarihe göre kayıtları gösterir ve çevrimdışı çalışır. Canlı bir internet bağlantısından değişiklik gelmez. Veriyi yeniden üretmek için `holidays==0.111` paketini kurup `python scripts/generate-tr-holidays.py` komutunu çalıştır. Kaynak yeni yılları doğruladığında paket sürümünü ve tarih aralığını güncelle.

## Kaynak kod

| Dizin | İçerik |
| --- | --- |
| [tasarim](tasarim/) | Paylaşılan takvim arayüzü, JSON veri biçimi, yedek birleştirme ve eşitleme kuralları |
| [android](android/) | Android WebView uygulaması, cihaz içi dosyalar, Android bildirimleri ve yerel ağ istemcisi |
| [desktop](desktop/) | Windows Electron uygulaması, cihaz içi dosyalar ve yerel ağ eşitleme sunucusu |
| [scripts](scripts/) | APK ve Windows paketleme komutları |
| [test](test/) | Yedek birleştirme, çakışma, yerel dosya ve TLS eşitleme sınamaları |

Proje kararları için [ilk sürüm planına](PLAN.md), tasarım araştırması için [karşılaştırma raporuna](TAKVIM_ARASTIRMASI.md) bakabilirsin.

### Bir sürümü yeniden kullanma

GitHub’da her sürüm etiketi, o sürümün kaynak kodunu ve bağımlılık kilidini sabitler. Örneğin 1.7.2 için depoyu etiketten klonlayıp aşağıdaki platforma özel derleme adımlarını kullan.

```sh
git clone --branch v1.7.2 https://github.com/HMA-GR/Takvimim_APP.git
cd Takvimim_APP
npm ci
npm test
```

Hazır APK, Windows ZIP ve bunların SHA-256 değerlerini içeren `SHA256SUMS.txt` dosyası aynı etiketin GitHub sürüm sayfasındadır. Kurulum dosyaları sürümün arayüzünü ve işlevlerini içerir. Kişisel takvim kayıtlarını taşımak için uygulamadaki **JSON yedeği** menüsünden dışa aktarım yap ve dosyayı kendi yedekleme alanında sakla.

### GitHub Actions ile paket üretme

Kod değişikliklerini GitHub'a gönderdikten sonra **Actions → Takvimim Android ve Windows paketleri → Run workflow** yolunu izle. Tamamlanan çalışmanın **Artifacts** bölümünden `Takvimim-Android` ve `Takvimim-Windows-x64` paketlerini indir. Kalıcı indirme bağlantısı için dosyaları GitHub Releases'daki ilgili sürüme ekle.

Android işi `ANDROID_KEYSTORE_BASE64` ve `ANDROID_KEYSTORE_PASSWORD` adlı depo secret'larını kullanır. Anahtar takma adı `takvimim` olmalıdır. Windows işi bu değerlere ihtiyaç duymaz. Kurulu bir Android sürümünü güncellemek için aynı imza anahtarını kullan, `android/AndroidManifest.xml` dosyasındaki `versionCode` değerini artır ve `versionName` değerini güncelle. Windows paketinin sürümü için `package.json` ve `package-lock.json` değerlerini birlikte güncellemek üzere `npm version <sürüm> --no-git-tag-version` komutunu kullanabilirsin.

### Geliştirme

Node.js 22 veya sonrası gerekir.

```sh
npm ci
npm test
npm start
```

Arayüzü tarayıcıda örnek verilerle incelemek için `python3 -m http.server 3000 --directory tasarim` komutunu çalıştır. Kurulu uygulamada takvim boş başlar ve veriler cihazdaki uygulama dosyasına yazılır.

Windows x64 paketini Linux veya macOS üzerinde üretmek için `zip` yüklüyken aşağıdaki komutu çalıştır.

```sh
npm run build:windows
```

Platform indirmesi için kurumsal bir ağ geçidi kullanılıyorsa, resmî Electron sürümünden alınan `electron-v45.8.2-win32-x64.zip` ve `SHASUMS256.txt` aynı dizine yerleştirilip `TAKVIM_ELECTRON_ZIP_DIR` bu dizine ayarlanabilir. Paketleme adımı arşivin sağlama toplamını doğrular.

Android için JDK 21, Android SDK Platform 36, Build Tools 36.0.0 ve `zip` gerekir. SDK konumu ve imza girdileriyle aşağıdaki komutu çalıştır.

```sh
export ANDROID_SDK_ROOT=/path/to/android-sdk
export TAKVIM_ANDROID_KEYSTORE=/secure/path/release.jks
export TAKVIM_ANDROID_KS_PASSWORD_FILE=/secure/path/password-file
./scripts/build-android.sh
```

Android, kurulu APK’yı güncellerken aynı yayın imzasını ve artan `versionCode` değerini ister. Yayın imzasını ve parolasını Git dışında, erişimi kısıtlı bir depoda sakla. Windows ve Android çıktıları `dist/` dizinine yazılır.

APK imzasını Android SDK’daki `apksigner verify --print-certs` komutuyla denetleyebilirsin. Yeni APK’nın sertifika SHA-256 değeri, GitHub’dan indirilen önceki APK’nın sertifika değeriyle aynı olmalı. Derleme varsayılan olarak `takvimim` anahtar takma adını kullanır. Farklı bir takma ad için `TAKVIM_ANDROID_KEY_ALIAS` ayarını seç. Build Tools dizini varsayılan konumdan farklıysa `ANDROID_BUILD_TOOLS` ayarını kullan.
