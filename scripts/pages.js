const ADS_ON = /^ca-pub-\d+$/.test(JSON.parse(require("fs").readFileSync("data/ads.json", "utf8")).client || "");
// Sabit sayfalar: [dosya adı, başlık, açıklama, içerik].
const MAIL = '<a href="mailto:miltechencyclopedia@gmail.com">miltechencyclopedia@gmail.com</a>';

module.exports = [
  ["hakkinda", "Hakkında", "MilTech Encyclopedia nedir, bilgiler nereden gelir.", `
<p>MilTech Encyclopedia, askeri teknolojileri tanıtan Türkçe bir ansiklopedidir. Eğitim ve genel bilgi amaçlıdır. Silah veya parça satmaz, satışa yönlendirmez, kullanım talimatı vermez.</p>
<h2>Bilgiler nereden gelir</h2>
<p>Metinler ve teknik değerler Wikipedia (CC BY-SA 4.0) ile Wikidata'dan (CC0), fotoğraflar Wikimedia Commons'tan alınır. Her sistem sayfasında kaynak bağlantıları bulunur.</p>
<h2>Doğruluk</h2>
<p>Bilgiler otomatik derlenir ve eksik ya da hatalı olabilir. Yanlış bir şey görürsen sistem sayfasındaki "Hata bildir" düğmesini kullan.</p>`],
  ["gizlilik", "Gizlilik politikası", "Sitenin hangi verileri işlediği.", `
<p>Üyelik isteğe bağlıdır; üye olmadan da her şey çalışır. ${ADS_ON ? "Sitede Google AdSense reklamları gösterilir." : "Şu anda reklam ya da izleme çerezi kullanılmaz."}</p>
<h2>Cihazında saklananlar</h2>
<p>Favoriler, son baktığın sistemler ve tema seçimi yalnızca tarayıcında tutulur. Tarayıcı verilerini silince kaybolur.</p>
<h2>Üyelik</h2>
<p>Üye olursan yalnızca kullanıcı adın, parolanın tuzlanmış özeti ve eşitlediğin veriler (favoriler, notlar, karşılaştırma sepeti, ayarlar) sunucuda saklanır. E-posta, ad, telefon ya da IP adresi kaydedilmez; parola düz metin olarak saklanmaz. Giriş için tek bir oturum çerezi kullanılır. Hesabını Hesap sayfasından istediğin an silebilirsin; silince sunucudaki verilerin kaldırılır. E-posta alınmadığı için unutulan parola sıfırlanamaz.</p>
<h2>Sunucuda sayılanlar</h2>
<p>Sayfa adresi ile günlük görüntülenme ve ziyaret adedi sayılır. Ziyaretler ayrıca cihaz türü, işletim sistemi, tarayıcı, gelinen sitenin adı, ülke ve kıtaya göre toplu olarak sayılır; bu sayılar tek tek ziyaretçilerle eşleştirilmez. "Hata bildir" kullanırsan sistem, neden, adet ve gün kaydedilir. Bu kayıtlarda ad, IP adresi veya kimlik tutulmaz.</p>
<h2>Üçüncü taraflar</h2>
<p>Site Cloudflare üzerinde yayınlanır. Görseller ve ayrıntılı bilgiler tarayıcın tarafından Wikipedia, Wikidata ve Wikimedia Commons'tan yüklenir. Cloudflare ve Wikimedia bu sırada IP adresin gibi bağlantı bilgilerini kendi politikalarına göre işler.</p>
<h2>Değişiklikler</h2>
${ADS_ON ? "<h2>Reklamlar</h2><p>Reklamlar Google tarafından sunulur. Google ve ortakları reklam göstermek için çerez ve cihaz tanımlayıcıları kullanabilir. İlk ziyarette sorulan çerez bildiriminde kişiselleştirilmiş reklamlara izin verebilir ya da yalnızca genel reklam seçebilirsin. Seçimin tarayıcında saklanır. Google'ın reklam ayarlarından kişiselleştirmeyi ayrıca kapatabilirsin.</p>" : ""}<p>Reklam eklenmeden önce bu metin güncellenecektir. Sorular için: ${MAIL}</p>
<p class="src">Son güncelleme: 18 Aralık 2026</p>`],
  ["iletisim", "İletişim", "MilTech Encyclopedia ile iletişim.", `
<p>Soru, düzeltme, görsel veya telif bildirimi için e-posta gönder:</p>
<p>${MAIL}</p>`]
];
