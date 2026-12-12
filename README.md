# Military Intelligence Database

## Yeni sistem ekleme
Yalnızca `systems.js` dosyasını düzenle. İlgili kategorinin listesine bir satır ekle:

    {id:"ornek-1", name:"Örnek", country:"Türkiye", maker:"...", year:2020, role:"...",
     range:"...", specs:{"Mürettebat":"3"}, users:["Türkiye"], wiki:"Wikipedia_sayfa_adi",
     about:"Kısa tanıtım.", sources:["https://..."]},

`year` sayı olmalı. Bilmediğin alanı yazma. Kaydet (Commit); Cloudflare siteyi yeniler.

## Dosyalar
- `systems.js` tüm veriler
- `core.js`, `views.js`, `router.js` ana sayfa
- `features.js` favori ve paylaş, `images.js` görseller
- `style.css` tasarım
- `build.js`, `wrangler.jsonc` sayfaları üretir ve yayınlar
