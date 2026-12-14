// Yalnızca 1900 ve sonrası: yılı bilinen sistemde yıla, bilinmeyende açıklamadaki tarihlere bakılır.
module.exports = function isOld(s) {
  if (s.year) return Number(s.year) < 1900;
  const text = String(s.about || "");
  // Metinde önce geçen tarih esas alınır; "1500 km" gibi ölçüler yıl sayılmaz.
  const first = re => { const m = text.match(re); return m ? m.index : Infinity; };
  const before = first(/\b1[4-8]\d\d\b(?!\s*(km|kg|m\b|mm|ton|adet|hp|shp|kW|mil|feet|ft|lb))|\b1[4-9]th[- ]century|\b1[4-9]\. yüzyıl/i);
  return before < first(/\b(19\d\d|20\d\d)\b|\b(20th|21st)[- ]century|\b(20|21)\. yüzyıl/i);
};
