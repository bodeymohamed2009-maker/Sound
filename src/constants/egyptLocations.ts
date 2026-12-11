export type EgyptPlaceCategory = 'city' | 'landmark' | 'airport' | 'coastal';

export interface EgyptPlace {
  id: string;
  nameAr: string;
  nameEn: string;
  governorateAr: string;
  category: EgyptPlaceCategory;
  lat: number;
  lng: number;
  summaryAr: string;
  summaryEn: string;
  highlightAr: string;
}

// Geographic bounding box for Egypt SVG projection
export const EGYPT_BOUNDS = {
  minLng: 24.4,
  maxLng: 37.3,
  minLat: 21.6,
  maxLat: 32.1,
  width: 900,
  height: 820,
};

// Accurate cosine-corrected projection for Egypt (center ~27°N)
export function projectEgyptCoords(lat: number, lng: number): { x: number; y: number } {
  const { minLng, maxLng, minLat, maxLat, width, height } = EGYPT_BOUNDS;
  const xRatio = (lng - minLng) / (maxLng - minLng);
  const yRatio = (maxLat - lat) / (maxLat - minLat);
  return {
    x: Number((xRatio * width).toFixed(1)),
    y: Number((yRatio * height).toFixed(1)),
  };
}

export function haversineDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const h =
    s1 * s1 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * s2 * s2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

// Mainland Egypt & Sinai outline polygon points in [lat, lng]
export const EGYPT_MAINLAND_POLYGON: Array<[number, number]> = [
  [31.51, 25.15], // Sallum NW
  [31.36, 27.24], // Marsa Matrouh
  [30.92, 28.94], // El Alamein
  [31.2, 29.92], // Alexandria
  [31.46, 30.36], // Rosetta
  [31.58, 31.1], // Burullus
  [31.42, 31.81], // Damietta
  [31.27, 32.3], // Port Said
  [31.12, 33.8], // El Arish
  [31.32, 34.22], // Rafah
  [29.5, 34.9], // Taba / Gulf of Aqaba
  [28.5, 34.52], // Dahab
  [27.85, 34.3], // Sharm El Sheikh / Ras Mohamed
  [29.96, 32.55], // Suez Gulf tip
  [27.25, 33.81], // Hurghada
  [26.1, 34.28], // Quseir
  [25.07, 34.9], // Marsa Alam
  [23.95, 35.48], // Berenice
  [22.0, 36.88], // Halayeb SE
  [22.0, 31.35], // Lake Nasser / Sudan border
  [22.0, 25.0], // Gilf Kebir SW
  [25.5, 25.0], // Western border
  [29.2, 25.0], // Siwa West
  [31.51, 25.15],
];

// Sinai Peninsula highlight polygon in [lat, lng]
export const SINAI_POLYGON: Array<[number, number]> = [
  [31.27, 32.3],
  [31.12, 33.8],
  [31.32, 34.22],
  [29.5, 34.9],
  [28.5, 34.52],
  [27.85, 34.3],
  [29.96, 32.55],
  [30.58, 32.32],
  [31.27, 32.3],
];

// Nile River & Delta branches in [lat, lng]
export const NILE_MAIN_PATH: Array<[number, number]> = [
  [22.0, 31.32],
  [22.4, 31.65],
  [23.1, 32.45],
  [23.97, 32.89], // Aswan
  [24.45, 32.94],
  [24.98, 32.87], // Edfu
  [25.69, 32.64], // Luxor
  [26.16, 32.72], // Qena bend
  [26.18, 32.02],
  [26.56, 31.69], // Sohag
  [27.18, 31.18], // Assiut
  [28.11, 30.75], // Minya
  [29.07, 31.1], // Beni Suef
  [30.04, 31.23], // Cairo
  [30.18, 31.13], // Delta Barrage
];

export const NILE_DELTA_DAMIETTA: Array<[number, number]> = [
  [30.18, 31.13],
  [30.46, 31.18], // Banha
  [31.04, 31.38], // Mansoura
  [31.42, 31.81], // Damietta
];

export const NILE_DELTA_ROSETTA: Array<[number, number]> = [
  [30.18, 31.13],
  [30.55, 30.85],
  [31.13, 30.65],
  [31.44, 30.39], // Rosetta
];

export const SUEZ_CANAL_PATH: Array<[number, number]> = [
  [29.96, 32.55], // Suez
  [30.35, 32.35], // Great Bitter Lake
  [30.6, 32.27], // Ismailia
  [31.27, 32.3], // Port Said
];

export const MAJOR_HIGHWAYS: Array<Array<[number, number]>> = [
  // Cairo - Alexandria Desert Road
  [
    [30.04, 31.23],
    [30.5, 30.42],
    [31.2, 29.92],
  ],
  // Alexandria - Marsa Matrouh Coastal
  [
    [31.2, 29.92],
    [30.92, 28.94],
    [31.36, 27.24],
  ],
  // Cairo - Suez - Sharm El Sheikh
  [
    [30.04, 31.23],
    [29.97, 32.55],
    [29.0, 33.12],
    [28.24, 33.62],
    [27.91, 34.33],
  ],
  // Cairo - Hurghada - Marsa Alam Red Sea
  [
    [30.04, 31.23],
    [29.58, 32.36],
    [27.26, 33.81],
    [25.07, 34.9],
  ],
  // Upper Egypt Nile Corridor
  [
    [30.04, 31.23],
    [29.31, 30.84],
    [28.11, 30.75],
    [27.18, 31.18],
    [26.56, 31.69],
    [25.69, 32.64],
    [24.09, 32.9],
  ],
];

export const EGYPT_PLACES: EgyptPlace[] = [
  {
    id: 'cairo',
    nameAr: 'القاهرة',
    nameEn: 'Cairo',
    governorateAr: 'محافظة القاهرة',
    category: 'city',
    lat: 30.0444,
    lng: 31.2357,
    summaryAr: 'العاصمة السياسية والثقافية لمصر وقلب الحركة التجارية على ضفاف النيل.',
    summaryEn: 'The capital of Egypt and cultural heart along the Nile River.',
    highlightAr: 'المتحف المصري · خان الخليلي · برج القاهرة',
  },
  {
    id: 'new_capital',
    nameAr: 'العاصمة الإدارية الجديدة',
    nameEn: 'New Administrative Capital',
    governorateAr: 'شرق القاهرة',
    category: 'city',
    lat: 30.0176,
    lng: 31.7376,
    summaryAr: 'المركز الإداري والمالي الحديث شرق القاهرة ويضم الحي الحكومي والبرج الأيقوني.',
    summaryEn: 'Egypt’s modern administrative and financial district east of Cairo.',
    highlightAr: 'البرج الأيقوني · النهر الأخضر · مدينة الفنون',
  },
  {
    id: 'giza_pyramids',
    nameAr: 'أهرامات الجيزة والمتحف الكبير',
    nameEn: 'Giza Pyramids & Grand Museum',
    governorateAr: 'محافظة الجيزة',
    category: 'landmark',
    lat: 29.9792,
    lng: 31.1342,
    summaryAr: 'أشهر معلم أثري في العالم، يضم الأهرامات الثلاثة وأبو الهول والمتحف المصري الكبير.',
    summaryEn: 'Home to the Great Pyramids, the Sphinx, and the Grand Egyptian Museum.',
    highlightAr: 'هرم خوفو · أبو الهول · المتحف المصري الكبير',
  },
  {
    id: 'cairo_airport',
    nameAr: 'مطار القاهرة الدولي',
    nameEn: 'Cairo International Airport (CAI)',
    governorateAr: 'محافظة القاهرة',
    category: 'airport',
    lat: 30.1219,
    lng: 31.4056,
    summaryAr: 'البوابة الجوية الرئيسية لمصر وأكبر مطار في شرق القاهرة.',
    summaryEn: 'Egypt’s primary international aviation hub in northeast Cairo.',
    highlightAr: 'صالة ١ · صالة ٢ · صالة ٣',
  },
  {
    id: 'alexandria',
    nameAr: 'الإسكندرية',
    nameEn: 'Alexandria',
    governorateAr: 'محافظة الإسكندرية',
    category: 'coastal',
    lat: 31.2001,
    lng: 29.9187,
    summaryAr: 'عروس البحر الأبيض المتوسط وأهم ميناء ومقصد ثقافي وتاريخي شمال مصر.',
    summaryEn: 'Egypt’s Mediterranean jewel, major seaport, and historic coastal metropolis.',
    highlightAr: 'مكتبة الإسكندرية · قلعة قايتباي · الكورنيش',
  },
  {
    id: 'el_alamein',
    nameAr: 'العلمين الجديدة',
    nameEn: 'New Alamein',
    governorateAr: 'محافظة مطروح',
    category: 'coastal',
    lat: 30.8311,
    lng: 28.9539,
    summaryAr: 'مدينة ساحلية وسياحية حديثة على الساحل الشمالي الغربي.',
    summaryEn: 'Modern Mediterranean resort and urban center on the North Coast.',
    highlightAr: 'أبراج العلمين · الممشى السياحي · الساحل الشمالي',
  },
  {
    id: 'marsa_matrouh',
    nameAr: 'مرسى مطروح',
    nameEn: 'Marsa Matrouh',
    governorateAr: 'محافظة مطروح',
    category: 'coastal',
    lat: 31.3543,
    lng: 27.2373,
    summaryAr: 'مدينة شاطئية خلابة تشتهر بمياهها الفيروزية الهادئة وشواطئها الرملية.',
    summaryEn: 'Famous coastal city known for turquoise lagoons and white-sand beaches.',
    highlightAr: 'شاطئ عجيبة · شاطئ كليوباترا · روميل',
  },
  {
    id: 'siwa',
    nameAr: 'واحة سيوة',
    nameEn: 'Siwa Oasis',
    governorateAr: 'محافظة مطروح',
    category: 'landmark',
    lat: 29.2032,
    lng: 25.5195,
    summaryAr: 'واحة صحراوية ساحرة في الصحراء الغربية غنية ببحيرات الملح والعيون الكبريتية.',
    summaryEn: 'Serene desert oasis famed for salt lakes, palm groves, and ancient Oracle Temple.',
    highlightAr: 'قلعة شالي · بحيرات الملح · معبد آمون',
  },
  {
    id: 'port_said',
    nameAr: 'بورسعيد',
    nameEn: 'Port Said',
    governorateAr: 'محافظة بورسعيد',
    category: 'coastal',
    lat: 31.2653,
    lng: 32.3019,
    summaryAr: 'مدينة الباسلة عند المدخل الشمالي لقناة السويس وتجمع بين البحر والميناء.',
    summaryEn: 'Historic port city at the northern entrance of the Suez Canal.',
    highlightAr: 'ممشى ديليسبس · المعدية · جبل الملح',
  },
  {
    id: 'ismailia',
    nameAr: 'الإسماعيلية',
    nameEn: 'Ismailia',
    governorateAr: 'محافظة الإسماعيلية',
    category: 'city',
    lat: 30.5965,
    lng: 32.2715,
    summaryAr: 'مدينة هادئة خضراء في قلب إقليم قناة السويس على بحيرة التمساح.',
    summaryEn: 'Garden city on Lake Timsah along the midpoint of the Suez Canal.',
    highlightAr: 'بحيرة التمساح · قناة السويس الجديدة',
  },
  {
    id: 'suez',
    nameAr: 'السويس',
    nameEn: 'Suez',
    governorateAr: 'محافظة السويس',
    category: 'city',
    lat: 29.9668,
    lng: 32.5498,
    summaryAr: 'مدينة الميناء الاستراتيجية عند المدخل الجنوبي لقناة السويس وخليج السويس.',
    summaryEn: 'Strategic port city at the southern gateway of the Suez Canal.',
    highlightAr: 'كورنيش السويس · بورتوفيق · قناة السويس',
  },
  {
    id: 'mansoura',
    nameAr: 'المنصورة',
    nameEn: 'Mansoura',
    governorateAr: 'محافظة الدقهلية',
    category: 'city',
    lat: 31.0409,
    lng: 31.3785,
    summaryAr: 'أبرز مدن دلتا النيل ومركز طبي وتعليمي وتجاري رئيسي بشمال مصر.',
    summaryEn: 'Major Nile Delta city renowned for its university and medical centers.',
    highlightAr: 'دار ابن لقمان · كورنيش النيل · جامعة المنصورة',
  },
  {
    id: 'tanta',
    nameAr: 'طنطا',
    nameEn: 'Tanta',
    governorateAr: 'محافظة الغربية',
    category: 'city',
    lat: 30.7865,
    lng: 31.0004,
    summaryAr: 'عقدة المواصلات والتجارة في قلب دلتا النيل بين القاهرة والإسكندرية.',
    summaryEn: 'Central Nile Delta commercial and railway crossroads.',
    highlightAr: 'المسجد الأحمدي · وسط الدلتا',
  },
  {
    id: 'fayoum',
    nameAr: 'الفيوم ووادي الريان',
    nameEn: 'Fayoum & Wadi El Rayan',
    governorateAr: 'محافظة الفيوم',
    category: 'landmark',
    lat: 29.3084,
    lng: 30.8428,
    summaryAr: 'أقرب واحة طبيعية للقاهرة، تشتهر بشلالات وادي الريان وبحيرة قارون.',
    summaryEn: 'Lush oasis southwest of Cairo with waterfalls, desert lakes, and pottery.',
    highlightAr: 'شلالات وادي الريان · قرية تونس · وادي الحيتان',
  },
  {
    id: 'minya',
    nameAr: 'المنيا',
    nameEn: 'Minya',
    governorateAr: 'محافظة المنيا',
    category: 'city',
    lat: 28.1099,
    lng: 30.7503,
    summaryAr: 'عروس الصعيد وتضم آثار تل العمارنة ومقابر بني حسن على النيل.',
    summaryEn: 'Middle Egypt hub near Tell el-Amarna and Beni Hasan tombs.',
    highlightAr: 'تل العمارنة · بني حسن · كورنيش المنيا',
  },
  {
    id: 'assiut',
    nameAr: 'أسيوط',
    nameEn: 'Assiut',
    governorateAr: 'محافظة أسيوط',
    category: 'city',
    lat: 27.1809,
    lng: 31.1837,
    summaryAr: 'العاصمة التجارية والتعليمية الكبرى لوسط صعيد مصر.',
    summaryEn: 'Largest commercial and educational hub of central Upper Egypt.',
    highlightAr: 'قناطر أسيوط · جامعة أسيوط',
  },
  {
    id: 'sohag',
    nameAr: 'سوهاج وأبيدوس',
    nameEn: 'Sohag & Abydos',
    governorateAr: 'محافظة سوهاج',
    category: 'landmark',
    lat: 26.5569,
    lng: 31.6948,
    summaryAr: 'مدينة عريقة بصعيد مصر وتحتضن معبد أبيدوس التاريخي الشهير.',
    summaryEn: 'Upper Egypt city home to the sacred ancient Temple of Abydos.',
    highlightAr: 'معبد أبيدوس · الدير الأبيض',
  },
  {
    id: 'luxor',
    nameAr: 'الأقصر',
    nameEn: 'Luxor',
    governorateAr: 'محافظة الأقصر',
    category: 'landmark',
    lat: 25.6872,
    lng: 32.6396,
    summaryAr: 'أكبر متحف مفتوح في العالم، يضم معابد الكرنك ووادي الملوك ومعبد الأقصر.',
    summaryEn: 'The world’s greatest open-air museum: Karnak, Valley of the Kings, and Luxor Temple.',
    highlightAr: 'معبد الكرنك · وادي الملوك · معبد حتشبسوت',
  },
  {
    id: 'aswan',
    nameAr: 'أسوان',
    nameEn: 'Aswan',
    governorateAr: 'محافظة أسوان',
    category: 'landmark',
    lat: 24.0889,
    lng: 32.8998,
    summaryAr: 'جوهرة الجنوب النوبية حيث السد العالي ومعبد فيلة وجزر النيل الصخرية.',
    summaryEn: 'Nubian Nile city featuring Philae Temple, Elephantine Island, and the High Dam.',
    highlightAr: 'معبد فيلة · السد العالي · القرية النوبية',
  },
  {
    id: 'abu_simbel',
    nameAr: 'أبو سمبل',
    nameEn: 'Abu Simbel',
    governorateAr: 'محافظة أسوان',
    category: 'landmark',
    lat: 22.3372,
    lng: 31.6258,
    summaryAr: 'معبدا رمسيس الثاني ونفرتاري المنحوتان في الصخر على ضفاف بحيرة ناصر.',
    summaryEn: 'Monumental rock-cut temples of Ramesses II overlooking Lake Nasser.',
    highlightAr: 'معبد رمسيس الثاني · ظاهرة تعامد الشمس',
  },
  {
    id: 'sharm_el_sheikh',
    nameAr: 'شرم الشيخ',
    nameEn: 'Sharm El Sheikh',
    governorateAr: 'محافظة جنوب سيناء',
    category: 'coastal',
    lat: 27.9158,
    lng: 34.3299,
    summaryAr: 'مدينة السلام العالمية وأبرز منتجع للغوص والشعاب المرجانية بجنوب سيناء.',
    summaryEn: 'World-class Red Sea diving resort and conference city in South Sinai.',
    highlightAr: 'محمية رأس محمد · خليج نعمة · سوهو سكوير',
  },
  {
    id: 'saint_catherine',
    nameAr: 'سانت كاترين وجبل موسى',
    nameEn: 'Saint Catherine',
    governorateAr: 'محافظة جنوب سيناء',
    category: 'landmark',
    lat: 28.5559,
    lng: 33.976,
    summaryAr: 'أعلى منطقة جبلية في مصر وتضم دير سانت كاترين التاريخي وجبل موسى.',
    summaryEn: 'High Sinai mountain sanctuary home to Saint Catherine’s Monastery and Mount Sinai.',
    highlightAr: 'دير سانت كاترين · جبل موسى · قمة كاترين',
  },
  {
    id: 'hurghada',
    nameAr: 'الغردقة',
    nameEn: 'Hurghada',
    governorateAr: 'محافظة البحر الأحمر',
    category: 'coastal',
    lat: 27.2579,
    lng: 33.8116,
    summaryAr: 'وجهة البحر الأحمر الرئيسية للسياحة الشاطئية والجزر المرجانية والجونة.',
    summaryEn: 'Vibrant Red Sea coast destination known for Giftun Islands and El Gouna.',
    highlightAr: 'جزيرة الجفتون · المارينا · الجونة',
  },
  {
    id: 'marsa_alam',
    nameAr: 'مرسى علم',
    nameEn: 'Marsa Alam',
    governorateAr: 'محافظة البحر الأحمر',
    category: 'coastal',
    lat: 25.0676,
    lng: 34.879,
    summaryAr: 'منتجع بيئي هادئ جنوب البحر الأحمر يشتهر بالشعاب البكر ومحمية وادي الجمال.',
    summaryEn: 'Pristine southern Red Sea haven famous for sea turtles, reefs, and Wadi El Gemal.',
    highlightAr: 'شاطئ أبو دباب · وادي الجمال · مرسى شونة',
  },
  {
    id: 'sharm_airport',
    nameAr: 'مطار شرم الشيخ الدولي',
    nameEn: 'Sharm El Sheikh Airport (SSH)',
    governorateAr: 'محافظة جنوب سيناء',
    category: 'airport',
    lat: 27.9773,
    lng: 34.395,
    summaryAr: 'المطار الدولي الرئيسي لخدمة جنوب سيناء والرحلات السياحية الدولية.',
    summaryEn: 'International gateway serving Sharm El Sheikh and South Sinai resorts.',
    highlightAr: 'صالة ١ · صالة ٢ · رحلات دولية وداخلية',
  },
];
