# Military Intelligence Database

| Klasör | İçerik |
|---|---|
| `data/` | Sistemler, her kategori ayrı dosyada |
| `src/` | Site kodu |
| `styles/` | Tasarım |
| `data/list/` | Toplu listeler: `ad\|ülke\|yıl\|üretici\|wiki` (kaynak `#kaynak` satırında) |
| `assets/` | Simge ve uygulama bilgisi |
| `scripts/` | Sayfaları üreten `build.js` |

## Yönetim paneli
`/admin` adresinde. Değişiklikler `data/edits.json` dosyasına yazılır.

Kendi şifrenle giriş için Cloudflare'de iki "Secret" ekle: `ADMIN_PASSWORD` (en az 10 karakter) ve `GITHUB_TOKEN` (yalnızca bu depoya Contents okuma/yazma izni). Değerleri depoya yazma.

Görseli veya açıklaması bulunamayan sistem yayınlanmaz.

`worker/` ziyaret sayacıdır (Cloudflare Durable Object).

## Yeni sistem ekleme
`data/` içindeki ilgili kategori dosyasına bir satır ekle ve kaydet:

    {id:"ornek-1", name:"Örnek", country:"Türkiye", year:2020, about:"Kısa tanıtım.", sources:["https://..."]},
