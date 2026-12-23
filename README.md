# Takvimim

Takvimim, Android ve Windows için çevrimdışı çalışabilen kişisel takvim ve ajandadır. Aylık takvimden bir gün seçerek saatli gün görünümüne geçebilir, üst menüden Ay, Hafta veya Gün görünümünü açabilirsin. Geçmiş tarihler ve biten etkinlikler daha soluk görünür.

## Kurulum

Paketleri GitHub Releases sayfasından indir. [Takvimim 1.4.0](https://github.com/HMA-GR/Takvimim_APP/releases/tag/v1.4.0)

| Cihaz | Dosya | Açılış |
| --- | --- | --- |
| Android 8 ve sonrası | `Takvimim-1.4.0-android.apk` | İndirdiğin APK’yı cihazda aç ve Android’in kurulum adımlarını tamamla. Telefon bildirimlerini çan simgesinden yönetebilirsin. |
| Windows x64 | `Takvimim-1.4.0-windows-x64.zip` | ZIP’in tamamını bir klasöre çıkar ve içindeki **Takvimim.exe** dosyasını aç. Bu dağıtım taşınabilir bir pakettir. |

## Kullanım

- **Şimdi**, bugünün gün görünümünü açar ve geçerli saat çizgisini ortalar.
- Gün görünümünde boş bir saat dilimine tıklayınca yeni etkinlik formu seçili tarih ve başlangıç saatiyle açılır. Çizelge yarım saatlik dilimlere ayrılmıştır.
- **Ekle → Etkinlik** altında tek seferlik bir etkinlik oluşturabilir veya kayıtlı bir etkinlik tipini doğrudan seçebilirsin. Etkinliklerde yer, süre, not ve bildirim tercihleri düzenlenebilir.
- **Etkinlik öncesi bildirim ver** seçeneğini işaretleyip bildirimin tarihini ve saatini seç. Önceki sürümlerde kaydettiğin hatırlatmalar korunur.
- **Rutin Oluştur** başlangıç günü dahil olmak üzere belirlediğin gün sayısı kadar her gün bir etkinlik gösterir. **Rutinlerini gör** menüsü mevcut rutinleri ve kalan gün sayısını listeler.
- **Resmi tatil** ve **Önemli Gün** elle eklenir. Her kayıt için yıllık tekrar ayrı seçilir.
- **JSON yedeği** ile takvimi bir dosyaya aktarabilirsin. İçe aktarırken birleştirme ya da takvimi tümüyle değiştirme seçeneği vardır. Yedek, yer ve not gibi alanları da içerir.
- Android’de etkinlik ve rutin bildirimleri ayrı bildirim kanallarıdır. **Tam zamanında bildirim** izni kapalıysa Android bildirimi geciktirebilir. Windows yalnızca takvim verisini gösterir.

### Android ve Windows arasında eşitleme

1. İki cihazı aynı yerel ağa bağla ve Takvimim’i ikisinde de açık tut.
2. Windows’ta **Cihaz eşitleme → Windows eşitlemesini başlat** seçeneğini aç. Windows izin isterse uygulamaya özel ağ erişimi ver. Gösterilen eşleştirme kodunu kopyala.
3. Android’de **Cihaz eşitleme** bölümüne kodu yapıştır ve **Eşleştir** seçeneğine dokun. Ardından **Şimdi eşitle** seçeneğini kullan.
4. Aynı kayıt iki cihazda da eşitleme öncesinde farklı düzenlendiyse, tutulacak sürümü seç. Silinen kayıtlar da eşitlenir.

Windows’ta eşitleme oturumunu durdurabilir veya uygulamayı kapatabilirsin. Sonraki kullanımda Windows eşitlemesini yeniden başlat. Windows’un yerel IP adresi değişirse telefondaki eşleşmeyi kaldırıp yeni kodla eşleştir. Bağlantı eşleştirilen Windows sertifikası üzerinden TLS kullanır. Eşleştirme kodunu yalnızca eşleştireceğin telefonla paylaş.

Tarihi ve saati özel olarak seçilen bildirimleri eşitlemek için her iki cihazı da 1.4.0 veya üzeri bir sürüme güncelle. Eski JSON yedekleri yeni sürümde açılabilir.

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

GitHub’da her sürüm etiketi, o sürümün kaynak kodunu ve bağımlılık kilidini sabitler. Örneğin 1.4.0 için depoyu etiketten klonlayıp aşağıdaki platforma özel derleme adımlarını kullan.

```sh
git clone --branch v1.4.0 https://github.com/HMA-GR/Takvimim_APP.git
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
