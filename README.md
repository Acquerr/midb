# Military Intelligence Database

Kurulum ve build gerektirmeyen statik site (HTML, CSS, JavaScript).

## Dosyalar
- `index.html`: sayfa iskeleti
- `style-*.css`: tasarım
- `data-*.js`: kategoriler ve sistem kayıtları
- `view-*.js`: her ekran ayrı dosya
- `build.js`: sistem-*.html sayfalarını üretir (`node build.js`)
- `router.js`, `utils.js`, `images.js`: yönlendirme, ortak araçlar, görseller

## iPhone'dan yayınlama
1. Dosyalar uygulamasında zip'e dokunup aç.
2. Safari'de github.com > yeni repo oluştur.
3. "uploading an existing file" bağlantısı > tüm dosyaları seç > Commit.
4. dash.cloudflare.com > Workers & Pages > Pages > GitHub reposunu bağla.
5. Framework: None, build komutu: boş, çıktı klasörü: `/` > Deploy.

## Yayından önce
- `view-about.js` içine iletişim e-postanı yaz.
- Kayıtları kaynaklarından kontrol et.
