export interface TransitHub {
  id: string;
  nameAr: string;
  cityAr: string;
  lat: number;
  lng: number;
  type: 'microbus' | 'metro' | 'intercity';
  routesSummaryAr: string;
  fareRangeAr: string;
  keywords: string[];
}

export interface TransitAdviceResult {
  replyAr: string;
  hubNameAr: string;
  vehicleTypesAr: string;
  estimatedFareAr: string;
  estimatedTimeAr: string;
  stepsAr: string[];
  originPoint?: { lat: number; lng: number; labelAr: string };
  destinationPoint?: { lat: number; lng: number; labelAr: string };
  fromOffline?: boolean;
}

export const EGYPT_TRANSIT_HUBS: TransitHub[] = [
  {
    id: 'ramses',
    nameAr: 'موقف رمسيس وميدان الشهداء',
    cityAr: 'القاهرة',
    lat: 30.0626,
    lng: 31.2468,
    type: 'microbus',
    routesSummaryAr:
      'مشاريع وميكروباصات إلى مدينة نصر، التجمع الخامس، مصر الجديدة، شبرا، الجيزة، الهرم، المعادي، والمحافظات.',
    fareRangeAr: '١٠ – ٢٠ جنيه داخل القاهرة · مترو الشهداء ٨ – ٢٠ جنيه',
    keywords: ['رمسيس', 'الشهداء', 'محطة مصر', 'التجمع', 'مدينة نصر', 'مصر الجديدة', 'وسط البلد'],
  },
  {
    id: 'abdel_moneim_riad',
    nameAr: 'موقف عبد المنعم رياض (التحرير)',
    cityAr: 'القاهرة',
    lat: 30.0496,
    lng: 31.2323,
    type: 'microbus',
    routesSummaryAr:
      'ميكروباصات وأتوبيسات نقل عام إلى ٦ أكتوبر، الشيخ زايد، المهندسين، الهرم، فيصل، والغردقة/الإسكندرية (جو باص).',
    fareRangeAr: '١٢ – ٢٥ جنيه داخل القاهرة الكبرى · مترو السادات بجوار الموقف',
    keywords: ['التحرير', 'عبد المنعم رياض', 'السادات', 'أكتوبر', 'زايد', 'المهندسين', 'الزمالك'],
  },
  {
    id: 'giza_square',
    nameAr: 'موقف ميدان الجيزة والمنيب',
    cityAr: 'الجيزة',
    lat: 30.0114,
    lng: 31.2094,
    type: 'microbus',
    routesSummaryAr:
      'مشاريع إلى الهرم، فيصل، الدائري، ٦ أكتوبر، المعادي، حلوان، والفيوم وبني سويف.',
    fareRangeAr: '٨ – ١٨ جنيه داخل الجيزة · مترو الجيزة',
    keywords: ['الجيزة', 'الهرم', 'فيصل', 'الأهرامات', 'المنيب', 'الدقي', 'الدائري'],
  },
  {
    id: 'el_salam',
    nameAr: 'موقف السلام النموذجي (الدائري)',
    cityAr: 'القاهرة',
    lat: 30.1583,
    lng: 31.4177,
    type: 'intercity',
    routesSummaryAr:
      'الموقف الرئيسي لشرق القاهرة: مشاريع للعاشر، الشروق، مدينتي، التجمع، مطار القاهرة، الإسماعيلية، بورسعيد، والشرقية.',
    fareRangeAr: '١٢ – ٢٥ جنيه شرق القاهرة · ٤٥ – ١١٠ جنيه للأقاليم',
    keywords: ['السلام', 'الدائري', 'العبور', 'الشروق', 'مدينتي', 'العاشر', 'المطار', 'عدلي منصور'],
  },
  {
    id: 'abboud',
    nameAr: 'موقف عبود',
    cityAr: 'القاهرة',
    lat: 30.1072,
    lng: 31.2597,
    type: 'intercity',
    routesSummaryAr:
      'الموقف الرئيسي للوجه البحري والدلتا: الإسكندرية، طنطا، المنصورة، بنها، دمنهور، والمنوفية.',
    fareRangeAr: '٤٠ – ١٣٠ جنيه حسب المحافظة',
    keywords: ['عبود', 'شبرا', 'طنطا', 'المنصورة', 'بنها', 'إسكندرية', 'الدلتا', 'المنوفية'],
  },
  {
    id: 'maadi_corniche',
    nameAr: 'موقف زهراء وصقر قريش (المعادي)',
    cityAr: 'القاهرة',
    lat: 29.9602,
    lng: 31.2669,
    type: 'microbus',
    routesSummaryAr:
      'ميكروباصات الدائري للتجمع الخامس، مدينة نصر، الهرم، الجيزة، وحلوان، بجانب مترو المعادي.',
    fareRangeAr: '١٠ – ١٨ جنيه',
    keywords: ['المعادي', 'صقر قريش', 'حلوان', 'التجمع', 'زهراء المعادي'],
  },
  {
    id: 'alex_mahattet_masr',
    nameAr: 'موقف محطة مصر وموقف محرم بك',
    cityAr: 'الإسكندرية',
    lat: 31.193,
    lng: 29.9061,
    type: 'microbus',
    routesSummaryAr:
      'مشاريع الإسكندرية الداخلية إلى المنتزه، المندرة، سيدي بشر، ميامي، سموحة، العجمي، وموقف محرم بك للمحافظات.',
    fareRangeAr: '٦ – ١٤ جنيه للمشاريع داخل الإسكندرية · ٤ جنيه للترام',
    keywords: ['محطة مصر', 'الإسكندرية', 'اسكندرية', 'محرم بك', 'المنتزه', 'المندرة', 'سيدي بشر', 'سموحة', 'العجمي'],
  },
  {
    id: 'alex_sidi_gaber',
    nameAr: 'محطة وميدان سيدي جابر',
    cityAr: 'الإسكندرية',
    lat: 31.2194,
    lng: 29.9426,
    type: 'microbus',
    routesSummaryAr:
      'محطة القطار والمشاريع على الكورنيش وأبو قير إلى بحري، المنشية، لوران، فيكتوريا، والعصافرة.',
    fareRangeAr: '٦ – ١٢ جنيه للمشروع',
    keywords: ['سيدي جابر', 'المنشية', 'بحري', 'فيكتوريا', 'العصافرة', 'لوران', 'الكورنيش'],
  },
];

export const QUICK_TRANSIT_QUESTIONS = [
  'أنا في رمسيس وعايز أروح التجمع الخامس، أركب إيه وبكام؟',
  'أنا في الجيزة وعايز أروح الحسين أو وسط البلد، فين المشاريع والأجرة كام؟',
  'أنا في محطة مصر بالإسكندرية ورايح المنتزه، أركب مشروع إيه؟',
  'أزاي أروح مطار القاهرة من التحرير وبكام؟',
];

export function findOfflineTransitAdvice(query: string): TransitAdviceResult {
  const q = query.trim();

  // Score hubs by keyword match
  let bestHub = EGYPT_TRANSIT_HUBS[0];
  let bestScore = -1;
  let secondHub: TransitHub | null = null;

  for (const hub of EGYPT_TRANSIT_HUBS) {
    let score = 0;
    for (const kw of hub.keywords) {
      if (q.includes(kw)) {
        score += 2;
      }
    }
    if (q.includes(hub.cityAr)) score += 1;
    if (score > bestScore) {
      secondHub = bestHub;
      bestScore = score;
      bestHub = hub;
    }
  }

  if (bestScore <= 0) {
    return {
      replyAr:
        'في وضع عدم الاتصال: تقدر تتجه لأقرب موقف رئيسي أو محطة مترو جنبك، وهتلاقي في الشات أهم مواقف المشاريع في القاهرة والجيزة والإسكندرية وأسعار الأجرة التقديرية.',
      hubNameAr: 'موقف رمسيس / التحرير / الجيزة / محطة مصر',
      vehicleTypesAr: 'ميكروباص (مشروع) + مترو الأنفاق + أتوبيس نقل عام',
      estimatedFareAr: '٨ – ٢٥ جنيه داخل المدينة (مترو ٨ – ٢٠ جنيه · مشروع ٦ – ٢٢ جنيه)',
      estimatedTimeAr: '٢٥ – ٥٠ دقيقة حسب الزحام',
      stepsAr: [
        'لو في القاهرة: أقرب نقطة تجميع مشاريع هي رمسيس أو عبد المنعم رياض أو الدائري.',
        'لو في الإسكندرية: اسأل على مشروع الكورنيش أو محطة مصر أو فيكتوريا (الأجرة غالباً ٦ – ١٤ جنيه).',
        'اسأل السائق أو المنادي في الموقف على الخط المباشر قبل الركوب، أو استخدم المترو لتفادي الزحام.',
      ],
      originPoint: { lat: bestHub.lat, lng: bestHub.lng, labelAr: bestHub.nameAr },
      fromOffline: true,
    };
  }

  const destHub = secondHub && secondHub.id !== bestHub.id ? secondHub : undefined;

  return {
    replyAr: `تقدر تروح "${bestHub.nameAr}" (${bestHub.cityAr})؛ الموقف ده بيخدم خطوط مباشرة للمنطقة دي ومناطق قريبة منها.`,
    hubNameAr: bestHub.nameAr,
    vehicleTypesAr:
      bestHub.cityAr === 'الإسكندرية'
        ? 'مشروع (ميكروباص) · ترام · أتوبيس'
        : 'ميكروباص (مشروع) · مترو الأنفاق · أتوبيس نقل عام',
    estimatedFareAr: bestHub.fareRangeAr,
    estimatedTimeAr: '٢٠ – ٤٥ دقيقة تقريباً',
    stepsAr: [
      `توجه إلى ${bestHub.nameAr}.`,
      bestHub.routesSummaryAr,
      `متوسط الأجرة المتوقع: ${bestHub.fareRangeAr}.`,
    ],
    originPoint: { lat: bestHub.lat, lng: bestHub.lng, labelAr: bestHub.nameAr },
    destinationPoint: destHub
      ? { lat: destHub.lat, lng: destHub.lng, labelAr: destHub.nameAr }
      : undefined,
    fromOffline: true,
  };
}
