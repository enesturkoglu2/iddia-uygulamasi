# Loser Pays

Arkadaşlar arasındaki iddiaları kayda geçiren telefon uygulaması. İddiayı yaz, ikiniz de imzalayın, günü gelince uygulama hatırlatsın. Kalabalıksanız grup iddiası açın: herkes linkten "olur" ya da "olmaz" tarafını seçip imzalar.

## iPhone'da denemek (Windows bilgisayarla)

Bir kez yapılacaklar:

1. iPhone'da App Store'dan **Expo Go** uygulamasını kur. iOS 16.4 ya da üstü gerekir.
2. Bilgisayara [Node.js](https://nodejs.org) sitesinden **LTS** sürümünü kur. Bütün ekranlarda "Next" demen yeterli.
3. Bu sayfada yeşil **Code** düğmesine, sonra **Download ZIP**'e bas. İnen dosyaya sağ tıklayıp "Tümünü ayıkla" de.
4. Ayıklanan klasörü VS Code'da aç (File > Open Folder). `package.json` dosyasını doğrudan içinde gördüğün klasörü seç.
5. VS Code'da Terminal > New Terminal de, şunu yazıp Enter'a bas ve bitmesini bekle:

   ```
   npm.cmd install
   ```
6. [expo.dev/signup](https://expo.dev/signup) sayfasında ücretsiz bir Expo hesabı aç. Aynı terminalde `npx.cmd expo login` yaz ve açılan tarayıcı sayfasında giriş yap.
7. iPhone'da Expo Go'yu aç, sağ üstteki hesap simgesine dokun ve **aynı hesapla** giriş yap. iPhone'da bu iki giriş yapılmadan proje açılmaz.

Her denemede:

1. Telefon ve bilgisayar aynı Wi-Fi'a bağlı olsun.
2. Terminale şunu yaz:

   ```
   npx.cmd expo start
   ```

3. Windows güvenlik duvarı sorarsa **İzin ver** de.
4. iPhone'un kamerasını terminaldeki karekoda tut ve çıkan bağlantıya dokun.

Telefon bağlanamazsa terminalde `Ctrl + C` ile durdurup `npx.cmd expo start --tunnel` dene.

"Project is incompatible with this version of Expo Go" yazarsa Expo Go yenilenmiş demektir, projenin de yeni sürüme geçirilmesi gerekir. Bu proje Expo SDK 58 kullanıyor.

## Davet linkini açmak (Firebase)

Bu kurulum yapılmadan iddialar yalnızca tek telefonda durur, arkadaşın aynı telefonda imzalar. İki telefon arasında paylaşım için:

1. [Firebase konsolunda](https://console.firebase.google.com) ücretsiz bir proje aç.
2. Authentication > Sign-in method bölümünde **Anonymous** ve **Email/Password** seçeneklerini aç.
3. Firestore Database bölümünde veritabanı oluştur (production mode).
4. Project settings bölümünde bir **Web app** ekle.
5. `.env.example` dosyasını `.env.local` adıyla kopyala, Firebase'in gösterdiği değerleri yaz.
6. `firebase.json` içindeki `site` adlarını kendi Hosting adreslerinle değiştir, sonra kuralları ve davet sayfasını yayınla:

   ```
   npm.cmd run build:web
   npx.cmd firebase-tools login
   npx.cmd firebase-tools deploy --only firestore:rules,hosting --project PROJE_KIMLIGI
   ```

7. Yayınlanan adresi `.env.local` içindeki `EXPO_PUBLIC_WEB_URL` satırına yaz ve `npx.cmd expo start` komutunu yeniden çalıştır.

Hesap açmak isteğe bağlıdır. Hesap açmayan kişinin kimliği yalnızca telefonunda durur, uygulamayı silerse iddialarına ulaşamaz. Hesap açan kişinin iddiaları, tek telefonda imzalananlar dahil, giriş yaptığı telefona geri gelir.

Uygulama iki adreste yayında: yeni davetler `loserpays.web.app` ile gider, `sozum-soz-c654a.web.app` eski davetler için açık kalır. Eski adresi yenisine yönlendirme. Tarayıcıda imzalayan kişinin kimliği adrese bağlıdır, yönlendirilirse kendi iddialarını göremez.

Bilinen sınır: Hatırlatmalar telefonun kendi bildirimleridir, tarayıcıdan imzalayan kişiye gitmez.

## Geliştirme

| Klasör | İçinde ne var |
| --- | --- |
| `app/` | Ekranlar |
| `src/domain.ts` | İddianın kuralları |
| `src/group.ts` | Grup iddiasının kuralları |
| `src/store.tsx` | Telefondaki kayıt ve paylaşımla eşitleme |
| `src/remote.ts`, `firestore.rules` | Paylaşım ve kimin neyi değiştirebileceği |
| `src/notifications.ts` | Hatırlatmalar |

`npm run typecheck`, `npm test` ve `npm run test:rules` (Java 25 ister) ile denetlenir.
