// İkinci kaynaklardan tamamlanan bilgiler. Her düzeltmenin kaynağı yanındadır.
[
 ["fn-mag",{year:1958,range:"800 m (çatal ayak), 1.800 m (üçayak)"},{"Ağırlık":"11,8 kg","Uzunluk":"1.263 mm"},"https://military-history.fandom.com/wiki/FN_MAG"],
 ["glock-17",{},{"Ağırlık":"625 g (şarjörsüz)","Uzunluk":"204 mm","Şarjör":"17 mermi"},"https://eu.glock.com/en/products/pistols/g17"],
 ["m9",{range:"50 m"},{"Ağırlık":"1,16 kg (dolu)","Uzunluk":"217 mm"},"https://man.fas.org/dod-101/sys/land/m9.htm"],
 ["f16",{range:"3.220 km üzeri (intikal menzili)"},{"Mürettebat":"1 (F-16C), 1–2 (F-16D)","Azami hız":"Yaklaşık 2.400 km/s"},"https://www.shaw.af.mil/About-Us/Fact-Sheets/Display/Article/663884"],
 ["typhoon",{},{"Azami hız":"Yaklaşık Mach 2"},"https://eurofighter.com/the-aircraft/performance"],
 ["b52",{},{"Mürettebat":"5","Azami hız":"1.046 km/s (Mach 0,86)"},"https://www.minot.af.mil/About-Us/Fact-Sheets/Display/Article/264269/b-52h-stratofortress/"],
 ["s400",{range:"250–400 km (füzeye göre, hava hedefleri)"},{},"https://missilethreat.csis.org/defsys/s-400/"],
 ["t155",{year:2004,range:"Yaklaşık 40 km atış (mühimmata göre)"},{"Sürüş menzili":"360 km"},"https://wikiwand.com/en/articles/T-155_Firtina"],
 ["type212",{},{"Deplasman":"1.524 t (yüzeyde), 1.830 t (dalışta)","Boy":"56 m","Hız":"20 knot (dalışta)"},"https://seaforces.org/marint/German-Navy/Submarine/Type-212A-class.htm"]
].forEach(([id, fields, specs, src]) => {
  const s = DB.systems.find(x => x.id === id);
  Object.assign(s, fields);
  Object.assign(s.specs, specs);
  s.extra = [src];
});
