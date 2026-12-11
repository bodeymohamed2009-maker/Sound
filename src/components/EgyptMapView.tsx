import { PointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  ArrowRight,
  Bus,
  Compass,
  Crosshair,
  Languages,
  Layers,
  LocateFixed,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Route,
  Search,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  EGYPT_BOUNDS,
  EGYPT_MAINLAND_POLYGON,
  EGYPT_PLACES,
  EgyptPlace,
  EgyptPlaceCategory,
  haversineDistanceKm,
  MAJOR_HIGHWAYS,
  NILE_DELTA_DAMIETTA,
  NILE_DELTA_ROSETTA,
  NILE_MAIN_PATH,
  projectEgyptCoords,
  SINAI_POLYGON,
  SUEZ_CANAL_PATH,
} from '../constants/egyptLocations';
import {
  EGYPT_TRANSIT_HUBS,
  TransitAdviceResult,
  TransitHub,
} from '../constants/egyptTransitData';
import { LanguageOption } from '../types/interpreter';
import { speakWithBrowserTTS } from '../utils/browserSpeech';
import { TransitChatDrawer } from './TransitChatDrawer';

interface EgyptMapViewProps {
  onBackHome: () => void;
  onSwitchToTranslator: () => void;
  onTranslatePlacePhrase: (phrase: string) => void;
  guestLanguage: LanguageOption;
  isOnline: boolean;
}

type MapLayerMode = 'street' | 'satellite' | 'dark' | 'offline_vector';
type UnifiedCategory = 'all' | 'hub' | EgyptPlaceCategory;

type SelectedItem =
  | { kind: 'place'; data: EgyptPlace }
  | { kind: 'hub'; data: TransitHub };

const CATEGORY_LABELS: Record<UnifiedCategory, string> = {
  all: 'الكل',
  hub: 'مواقف ومشاريع',
  city: 'مدن',
  landmark: 'معالم',
  coastal: 'سواحل',
  airport: 'مطارات',
};

const TILE_CONFIGS: Record<
  Exclude<MapLayerMode, 'offline_vector'>,
  { url: string; attribution: string; maxZoom: number }
> = {
  street: {
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    maxZoom: 19,
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri World Imagery',
    maxZoom: 18,
  },
  dark: {
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    maxZoom: 19,
  },
};

function toSvgPolygonPoints(coords: Array<[number, number]>): string {
  return coords
    .map(([lat, lng]) => {
      const { x, y } = projectEgyptCoords(lat, lng);
      return `${x},${y}`;
    })
    .join(' ');
}

function toSvgPolylinePath(coords: Array<[number, number]>): string {
  return coords
    .map(([lat, lng], i) => {
      const { x, y } = projectEgyptCoords(lat, lng);
      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');
}

function getMarkerColor(cat: UnifiedCategory, selected: boolean): string {
  if (selected) return '#E11D48';
  switch (cat) {
    case 'hub':
      return '#059669';
    case 'city':
      return '#0F766E';
    case 'landmark':
      return '#B45309';
    case 'coastal':
      return '#0369A1';
    case 'airport':
      return '#4338CA';
    default:
      return '#0F766E';
  }
}

function createPinIcon(color: string, label: string, selected: boolean, isHub: boolean): L.DivIcon {
  const size = selected ? 34 : 26;
  const ring = selected
    ? `<span style="position:absolute;inset:-6px;border-radius:9999px;background:${color};opacity:0.25;"></span>`
    : '';
  const innerDot = isHub
    ? `<span style="width:8px;height:8px;border-radius:2px;background:#fff;display:block;"></span>`
    : `<span style="width:8px;height:8px;border-radius:9999px;background:#fff;display:block;"></span>`;

  return L.divIcon({
    className: 'egypt-custom-pin',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `
      <div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;cursor:pointer;" title="${label}">
        ${ring}
        <div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2.5px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.32);display:flex;align-items:center;justify-content:center;">
          ${innerDot}
        </div>
        <div style="position:absolute;top:${size + 3}px;white-space:nowrap;background:rgba(255,255,255,0.94);color:#0f172a;padding:1px 6px;border-radius:6px;font-size:11px;font-weight:${selected ? '700' : '600'};box-shadow:0 2px 6px rgba(15,23,42,0.16);border:1px solid rgba(148,163,184,0.35);pointer-events:none;">
          ${label}
        </div>
      </div>
    `,
  });
}

export function EgyptMapView({
  onBackHome,
  onSwitchToTranslator,
  onTranslatePlacePhrase,
  guestLanguage,
  isOnline,
}: EgyptMapViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<UnifiedCategory>('all');
  const [selectedItem, setSelectedItem] = useState<SelectedItem>({
    kind: 'place',
    data: EGYPT_PLACES[0],
  });

  const [layerMode, setLayerMode] = useState<MapLayerMode>(
    isOnline ? 'street' : 'offline_vector',
  );
  const [routeFromId, setRouteFromId] = useState<string>('cairo');
  const [routeToId, setRouteToId] = useState<string>('luxor');

  // GPS user coordinates
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  // Glowing Transit Chat state
  const [chatOpen, setChatOpen] = useState(false);
  const [pendingChatPrompt, setPendingChatPrompt] = useState<string | null>(null);
  const [activeTransitRoute, setActiveTransitRoute] = useState<TransitAdviceResult | null>(null);

  // Offline SVG zoom/pan state
  const [svgZoom, setSvgZoom] = useState(1);
  const [svgPan, setSvgPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const draggingRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  }>({ active: false, startX: 0, startY: 0, origPanX: 0, origPanY: 0 });

  // Leaflet refs
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);

  const filteredPlaces = useMemo(() => {
    if (categoryFilter === 'hub') return [];
    const q = searchQuery.trim().toLowerCase();
    return EGYPT_PLACES.filter((place) => {
      if (categoryFilter !== 'all' && place.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        place.nameAr.toLowerCase().includes(q) ||
        place.nameEn.toLowerCase().includes(q) ||
        place.governorateAr.toLowerCase().includes(q) ||
        place.highlightAr.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, categoryFilter]);

  const filteredHubs = useMemo(() => {
    if (categoryFilter !== 'all' && categoryFilter !== 'hub') return [];
    const q = searchQuery.trim().toLowerCase();
    return EGYPT_TRANSIT_HUBS.filter((hub) => {
      if (!q) return true;
      return (
        hub.nameAr.toLowerCase().includes(q) ||
        hub.cityAr.toLowerCase().includes(q) ||
        hub.routesSummaryAr.toLowerCase().includes(q) ||
        hub.keywords.some((kw) => kw.toLowerCase().includes(q))
      );
    });
  }, [searchQuery, categoryFilter]);

  const searchSuggestions = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return [];
    const hubItems: SelectedItem[] = filteredHubs.slice(0, 4).map((h) => ({ kind: 'hub', data: h }));
    const placeItems: SelectedItem[] = filteredPlaces
      .slice(0, 5)
      .map((p) => ({ kind: 'place', data: p }));
    return [...hubItems, ...placeItems];
  }, [searchQuery, filteredHubs, filteredPlaces]);

  const routeFromPlace = useMemo(
    () => EGYPT_PLACES.find((p) => p.id === routeFromId) ?? EGYPT_PLACES[0],
    [routeFromId],
  );
  const routeToPlace = useMemo(
    () => EGYPT_PLACES.find((p) => p.id === routeToId) ?? EGYPT_PLACES[1],
    [routeToId],
  );

  const routeMetrics = useMemo(() => {
    const airKm = haversineDistanceKm(routeFromPlace, routeToPlace);
    const roadKm = Math.round(airKm * 1.18);
    const driveHours = roadKm / 85;
    const h = Math.floor(driveHours);
    const m = Math.round((driveHours - h) * 60);
    return {
      airKm,
      roadKm,
      driveText: h > 0 ? `${h} س ${m} د` : `${m} دقيقة`,
    };
  }, [routeFromPlace, routeToPlace]);

  // SVG polygons
  const mainlandPoints = useMemo(() => toSvgPolygonPoints(EGYPT_MAINLAND_POLYGON), []);
  const sinaiPoints = useMemo(() => toSvgPolygonPoints(SINAI_POLYGON), []);
  const nilePath = useMemo(() => toSvgPolylinePath(NILE_MAIN_PATH), []);
  const damiettaPath = useMemo(() => toSvgPolylinePath(NILE_DELTA_DAMIETTA), []);
  const rosettaPath = useMemo(() => toSvgPolylinePath(NILE_DELTA_ROSETTA), []);
  const suezPath = useMemo(() => toSvgPolylinePath(SUEZ_CANAL_PATH), []);
  const highwayPaths = useMemo(() => MAJOR_HIGHWAYS.map((hw) => toSvgPolylinePath(hw)), []);

  // Initialize Leaflet map when not in offline_vector mode
  useEffect(() => {
    if (layerMode === 'offline_vector') {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
      return;
    }

    if (!mapContainerRef.current || leafletMapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [28.2, 31.1],
      zoom: 6,
      zoomControl: false,
      attributionControl: true,
      minZoom: 5,
      maxZoom: 18,
    });

    const markersGroup = L.layerGroup().addTo(map);
    const routeGroup = L.layerGroup().addTo(map);
    const userGroup = L.layerGroup().addTo(map);

    leafletMapRef.current = map;
    markersLayerRef.current = markersGroup;
    routeLayerRef.current = routeGroup;
    userLayerRef.current = userGroup;

    return () => {
      map.remove();
      leafletMapRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
      userLayerRef.current = null;
    };
  }, [layerMode]);

  // Update Leaflet base tile layer when layerMode changes
  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map || layerMode === 'offline_vector') return;

    if (tileLayerRef.current) {
      tileLayerRef.current.remove();
    }

    const cfg = TILE_CONFIGS[layerMode];
    const layer = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    });

    layer.on('tileerror', () => {
      if (!navigator.onLine) {
        setLayerMode('offline_vector');
      }
    });

    layer.addTo(map);
    tileLayerRef.current = layer;
  }, [layerMode]);

  // Sync Leaflet markers with filtered places & transit hubs
  useEffect(() => {
    const map = leafletMapRef.current;
    const group = markersLayerRef.current;
    if (!map || !group || layerMode === 'offline_vector') return;

    group.clearLayers();

    filteredPlaces.forEach((place) => {
      const isSelected = selectedItem.kind === 'place' && selectedItem.data.id === place.id;
      const color = getMarkerColor(place.category, isSelected);
      const marker = L.marker([place.lat, place.lng], {
        icon: createPinIcon(color, place.nameAr, isSelected, false),
        zIndexOffset: isSelected ? 600 : 100,
      });
      marker.on('click', () => {
        setSelectedItem({ kind: 'place', data: place });
        map.flyTo([place.lat, place.lng], Math.max(map.getZoom(), 9), { duration: 0.65 });
      });
      marker.addTo(group);
    });

    filteredHubs.forEach((hub) => {
      const isSelected = selectedItem.kind === 'hub' && selectedItem.data.id === hub.id;
      const color = getMarkerColor('hub', isSelected);
      const marker = L.marker([hub.lat, hub.lng], {
        icon: createPinIcon(color, hub.nameAr, isSelected, true),
        zIndexOffset: isSelected ? 700 : 250,
      });
      marker.on('click', () => {
        setSelectedItem({ kind: 'hub', data: hub });
        map.flyTo([hub.lat, hub.lng], Math.max(map.getZoom(), 13), { duration: 0.65 });
      });
      marker.addTo(group);
    });
  }, [filteredPlaces, filteredHubs, selectedItem, layerMode]);

  // Sync Leaflet active routes (either Transit Chat route or Distance Calculator route)
  useEffect(() => {
    const map = leafletMapRef.current;
    const routeGroup = routeLayerRef.current;
    if (!map || !routeGroup || layerMode === 'offline_vector') return;

    routeGroup.clearLayers();

    if (
      activeTransitRoute?.originPoint &&
      activeTransitRoute?.destinationPoint
    ) {
      const o = activeTransitRoute.originPoint;
      const d = activeTransitRoute.destinationPoint;
      L.polyline(
        [
          [o.lat, o.lng],
          [d.lat, d.lng],
        ],
        {
          color: '#0D9488',
          weight: 5,
          opacity: 0.9,
          dashArray: '8 8',
        },
      ).addTo(routeGroup);

      L.circleMarker([o.lat, o.lng], {
        radius: 8,
        color: '#ffffff',
        weight: 2.5,
        fillColor: '#0D9488',
        fillOpacity: 1,
      })
        .bindTooltip(`نقطة الركوب: ${o.labelAr}`, { permanent: true, direction: 'top' })
        .addTo(routeGroup);

      L.circleMarker([d.lat, d.lng], {
        radius: 8,
        color: '#ffffff',
        weight: 2.5,
        fillColor: '#E11D48',
        fillOpacity: 1,
      })
        .bindTooltip(`الوجهة: ${d.labelAr}`, { permanent: true, direction: 'top' })
        .addTo(routeGroup);
    } else if (routeFromPlace.id !== routeToPlace.id) {
      L.polyline(
        [
          [routeFromPlace.lat, routeFromPlace.lng],
          [routeToPlace.lat, routeToPlace.lng],
        ],
        {
          color: '#E11D48',
          weight: 3.5,
          opacity: 0.85,
          dashArray: '6 6',
        },
      ).addTo(routeGroup);
    }
  }, [activeTransitRoute, routeFromPlace, routeToPlace, layerMode]);

  // Render GPS user location dot
  useEffect(() => {
    const userGroup = userLayerRef.current;
    if (!userGroup || layerMode === 'offline_vector') return;
    userGroup.clearLayers();
    if (!userCoords) return;

    L.circle([userCoords.lat, userCoords.lng], {
      radius: 400,
      color: '#2563EB',
      fillColor: '#3B82F6',
      fillOpacity: 0.16,
      weight: 1.5,
    }).addTo(userGroup);

    L.circleMarker([userCoords.lat, userCoords.lng], {
      radius: 7,
      color: '#ffffff',
      weight: 3,
      fillColor: '#2563EB',
      fillOpacity: 1,
    })
      .bindTooltip('موقعك الحالي', { direction: 'top' })
      .addTo(userGroup);
  }, [userCoords, layerMode]);

  const focusItem = (item: SelectedItem) => {
    setSelectedItem(item);
    setSearchFocused(false);

    if (layerMode !== 'offline_vector' && leafletMapRef.current) {
      const targetZoom = item.kind === 'hub' ? 13 : 10;
      leafletMapRef.current.flyTo([item.data.lat, item.data.lng], targetZoom, {
        duration: 0.75,
      });
    } else {
      const { x, y } = projectEgyptCoords(item.data.lat, item.data.lng);
      const targetZoom = 2.1;
      setSvgZoom(targetZoom);
      setSvgPan({
        x: (EGYPT_BOUNDS.width / 2 - x) * (targetZoom - 1) * 0.55,
        y: (EGYPT_BOUNDS.height / 2 - y) * (targetZoom - 1) * 0.55,
      });
    }
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setGpsStatus('المتصفح لا يدعم تحديد الموقع الجغرافي.');
      return;
    }
    setGpsStatus('جاري تحديد موقعك...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserCoords(coords);
        setGpsStatus(null);
        if (leafletMapRef.current && layerMode !== 'offline_vector') {
          leafletMapRef.current.flyTo([coords.lat, coords.lng], 13, { duration: 0.85 });
        }
      },
      () => {
        setGpsStatus('تعذر الوصول للموقع — تأكد من السماح بإذن الموقع.');
      },
      { enableHighAccuracy: true, timeout: 7000 },
    );
  };

  const handleShowAdviceOnMap = (advice: TransitAdviceResult) => {
    setActiveTransitRoute(advice);
    if (leafletMapRef.current && layerMode !== 'offline_vector') {
      if (advice.originPoint && advice.destinationPoint) {
        const bounds = L.latLngBounds(
          [advice.originPoint.lat, advice.originPoint.lng],
          [advice.destinationPoint.lat, advice.destinationPoint.lng],
        );
        leafletMapRef.current.fitBounds(bounds, { padding: [70, 70], maxZoom: 13 });
      } else if (advice.originPoint) {
        leafletMapRef.current.flyTo([advice.originPoint.lat, advice.originPoint.lng], 13, {
          duration: 0.8,
        });
      }
    }
  };

  const handleAskHowToGoSelected = () => {
    const label = selectedItem.data.nameAr;
    setPendingChatPrompt(
      `عايز أروح "${label}"، أروح أني موقف مشاريع وأركب إيه والأجرة كام؟`,
    );
    setChatOpen(true);
  };

  const handleZoomIn = () => {
    if (layerMode !== 'offline_vector' && leafletMapRef.current) {
      leafletMapRef.current.zoomIn();
    } else {
      setSvgZoom((z) => Math.min(3.5, Number((z + 0.45).toFixed(2))));
    }
  };

  const handleZoomOut = () => {
    if (layerMode !== 'offline_vector' && leafletMapRef.current) {
      leafletMapRef.current.zoomOut();
    } else {
      setSvgZoom((z) => {
        const next = Math.max(1, Number((z - 0.45).toFixed(2)));
        if (next === 1) setSvgPan({ x: 0, y: 0 });
        return next;
      });
    }
  };

  const handleResetView = () => {
    setActiveTransitRoute(null);
    if (layerMode !== 'offline_vector' && leafletMapRef.current) {
      leafletMapRef.current.flyTo([28.2, 31.1], 6, { duration: 0.7 });
    } else {
      setSvgZoom(1);
      setSvgPan({ x: 0, y: 0 });
    }
  };

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement).closest('[data-map-pin="true"]')) return;
    draggingRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: svgPan.x,
      origPanY: svgPan.y,
    };
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current.active) return;
    const dx = e.clientX - draggingRef.current.startX;
    const dy = e.clientY - draggingRef.current.startY;
    setSvgPan({
      x: Math.max(-320, Math.min(320, draggingRef.current.origPanX + dx)),
      y: Math.max(-280, Math.min(280, draggingRef.current.origPanY + dy)),
    });
  };

  const handlePointerUp = () => {
    draggingRef.current.active = false;
  };

  const fromProj = projectEgyptCoords(routeFromPlace.lat, routeFromPlace.lng);
  const toProj = projectEgyptCoords(routeToPlace.lat, routeToPlace.lng);

  return (
    <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6 sm:py-7">
      {/* Compact Header Strip */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-teal-700 dark:text-teal-300">
            <Compass className="h-3.5 w-3.5" />
            <span>
              خريطة شوارع مصر التفاعلية · مواقف المشاريع وأسعار الأجرة · تعمل بدون إنترنت
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
            خريطة مصر الذكية ودليل المواصلات
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>تغيير الوضع</span>
          </button>
          <button
            type="button"
            onClick={onSwitchToTranslator}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            <Languages className="h-3.5 w-3.5" />
            <span>المترجم الفوري</span>
          </button>
        </div>
      </div>

      {/* Main Split Google-Maps-Style Viewport + Inspector Sidebar */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
        {/* Map Canvas Column */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          {/* Google-Maps-Style Floating Top Search + Category Filter Overlay */}
          <div className="pointer-events-none absolute top-3 right-3 left-3 z-[450] flex flex-col gap-2.5 lg:flex-row lg:items-start lg:justify-between">
            {/* Search Box with Live Autocomplete */}
            <div className="pointer-events-auto relative w-full sm:w-80">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white/95 px-3 py-2 shadow-md backdrop-blur-sm dark:border-slate-700 dark:bg-slate-900/95">
                <Search className="h-4 w-4 shrink-0 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchFocused(true);
                  }}
                  placeholder="ابحث عن مدينة، موقف مشاريع، معلم..."
                  className="w-full bg-transparent text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchFocused(false);
                    }}
                    aria-label="مسح البحث"
                    className="rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {searchFocused && searchSuggestions.length > 0 && (
                <div className="mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white/98 p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  {searchSuggestions.map((item) => (
                    <button
                      key={`${item.kind}-${item.data.id}`}
                      type="button"
                      onClick={() => focusItem(item)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-right text-xs transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <div className="flex items-center gap-2">
                        {item.kind === 'hub' ? (
                          <Bus className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        ) : (
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                        )}
                        <div>
                          <div className="font-bold text-slate-900 dark:text-slate-100">
                            {item.data.nameAr}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {item.kind === 'hub'
                              ? `موقف مشاريع · ${item.data.cityAr}`
                              : item.data.governorateAr}
                          </div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Google-Maps-style Floating Category Chips */}
            <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
              {(['all', 'hub', 'city', 'landmark', 'coastal', 'airport'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold shadow-sm backdrop-blur-sm transition-colors whitespace-nowrap ${
                    categoryFilter === cat
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-teal-500 dark:bg-teal-600'
                      : 'border-slate-200/90 bg-white/95 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          {/* Google-Maps-Style Left Navigation, GPS & Layer Stack */}
          <div className="absolute bottom-4 left-3 z-[450] flex flex-col gap-2">
            {/* GPS Locate Me Button */}
            <button
              type="button"
              onClick={handleLocateMe}
              title="موقعي الحالي (GPS)"
              aria-label="تحديد موقعي الحالي"
              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border shadow-md backdrop-blur-sm transition-colors ${
                userCoords
                  ? 'border-blue-500 bg-blue-600 text-white'
                  : 'border-slate-200 bg-white/95 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Crosshair className="h-4.5 w-4.5" />
            </button>

            {/* Zoom + / - / Reset */}
            <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white/95 shadow-md backdrop-blur-sm dark:border-slate-700 dark:bg-slate-900/95">
              <button
                type="button"
                onClick={handleZoomIn}
                aria-label="تكبير الخريطة"
                className="inline-flex h-9 w-10 items-center justify-center border-b border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleZoomOut}
                aria-label="تصغير الخريطة"
                className="inline-flex h-9 w-10 items-center justify-center border-b border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Minus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleResetView}
                title="إعادة ضبط الخريطة"
                aria-label="إعادة ضبط الخريطة"
                className="inline-flex h-9 w-10 items-center justify-center text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <LocateFixed className="h-4 w-4" />
              </button>
            </div>

            {/* Map Type Switcher */}
            <div className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white/95 p-1 shadow-md backdrop-blur-sm dark:border-slate-700 dark:bg-slate-900/95">
              <div className="flex items-center justify-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                <Layers className="h-3 w-3" />
                <span>الطبقات</span>
              </div>
              {(
                [
                  { id: 'street', label: 'شوارع' },
                  { id: 'satellite', label: 'قمر صناعي' },
                  { id: 'dark', label: 'ليلي' },
                  { id: 'offline_vector', label: 'بدون نت' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setLayerMode(m.id)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    layerMode === m.id
                      ? 'bg-slate-900 text-white dark:bg-teal-600'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {gpsStatus && (
            <div className="absolute top-16 left-3 z-[450] rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200">
              {gpsStatus}
            </div>
          )}

          {/* Active Transit Route Banner inside Map when Chat Plots Route */}
          {activeTransitRoute && (
            <div className="absolute top-20 right-3 z-[445] hidden max-w-xs rounded-xl border border-teal-500/40 bg-white/95 px-3.5 py-2.5 text-xs shadow-lg backdrop-blur-sm sm:block dark:bg-slate-900/95">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-teal-700 dark:text-teal-300">
                  مسار المواصلات المرسوم
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTransitRoute(null)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-1 font-semibold text-slate-900 dark:text-slate-100">
                {activeTransitRoute.hubNameAr}
              </div>
              <div className="mt-0.5 font-mono-tabular text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                الأجرة: {activeTransitRoute.estimatedFareAr}
              </div>
            </div>
          )}

          {/* Map Body: Real Leaflet Slippy Map OR Offline Vector SVG Map */}
          <div className="relative h-[540px] w-full sm:h-[640px]">
            {layerMode !== 'offline_vector' ? (
              <div ref={mapContainerRef} className="h-full w-full" />
            ) : (
              <svg
                viewBox={`0 0 ${EGYPT_BOUNDS.width} ${EGYPT_BOUNDS.height}`}
                className="h-full w-full cursor-grab active:cursor-grabbing select-none touch-none bg-sky-100/70 dark:bg-slate-950"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
              >
                <defs>
                  <linearGradient id="egyptLandGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#F5EFE0" />
                    <stop offset="100%" stopColor="#EADEC4" />
                  </linearGradient>
                  <linearGradient id="sinaiLandGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#EFE4CB" />
                    <stop offset="100%" stopColor="#E3D2B2" />
                  </linearGradient>
                </defs>

                <g
                  style={{
                    transform: `translate(${svgPan.x}px, ${svgPan.y}px) scale(${svgZoom})`,
                    transformOrigin: 'center center',
                    transition: draggingRef.current.active ? 'none' : 'transform 180ms ease-out',
                  }}
                >
                  <rect
                    x={-200}
                    y={-200}
                    width={EGYPT_BOUNDS.width + 400}
                    height={EGYPT_BOUNDS.height + 400}
                    className="fill-sky-100/80 dark:fill-slate-950"
                  />

                  <polygon
                    points={mainlandPoints}
                    fill="url(#egyptLandGrad)"
                    stroke="#B49B72"
                    strokeWidth={2 / svgZoom}
                    strokeLinejoin="round"
                  />
                  <polygon
                    points={sinaiPoints}
                    fill="url(#sinaiLandGrad)"
                    stroke="#B49B72"
                    strokeWidth={1.6 / svgZoom}
                    strokeLinejoin="round"
                  />
                  <polygon
                    points={`${projectEgyptCoords(30.18, 31.13).x},${projectEgyptCoords(30.18, 31.13).y} ${projectEgyptCoords(31.42, 31.81).x},${projectEgyptCoords(31.42, 31.81).y} ${projectEgyptCoords(31.44, 30.39).x},${projectEgyptCoords(31.44, 30.39).y}`}
                    fill="#86EFAC"
                    fillOpacity={0.45}
                  />

                  {highwayPaths.map((d, i) => (
                    <path
                      key={i}
                      d={d}
                      fill="none"
                      stroke="#D97706"
                      strokeOpacity={0.45}
                      strokeWidth={1.6 / svgZoom}
                      strokeDasharray="5 4"
                    />
                  ))}

                  <path
                    d={nilePath}
                    fill="none"
                    stroke="#0284C7"
                    strokeWidth={4 / svgZoom}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={damiettaPath}
                    fill="none"
                    stroke="#0284C7"
                    strokeWidth={2.4 / svgZoom}
                    strokeLinecap="round"
                  />
                  <path
                    d={rosettaPath}
                    fill="none"
                    stroke="#0284C7"
                    strokeWidth={2.4 / svgZoom}
                    strokeLinecap="round"
                  />
                  <path
                    d={suezPath}
                    fill="none"
                    stroke="#0369A1"
                    strokeWidth={2.8 / svgZoom}
                    strokeLinecap="round"
                  />

                  {routeFromPlace.id !== routeToPlace.id && (
                    <line
                      x1={fromProj.x}
                      y1={fromProj.y}
                      x2={toProj.x}
                      y2={toProj.y}
                      stroke="#E11D48"
                      strokeWidth={2.6 / svgZoom}
                      strokeDasharray={`${6 / svgZoom} ${4 / svgZoom}`}
                    />
                  )}

                  {activeTransitRoute?.originPoint &&
                    activeTransitRoute?.destinationPoint && (
                      <line
                        x1={
                          projectEgyptCoords(
                            activeTransitRoute.originPoint.lat,
                            activeTransitRoute.originPoint.lng,
                          ).x
                        }
                        y1={
                          projectEgyptCoords(
                            activeTransitRoute.originPoint.lat,
                            activeTransitRoute.originPoint.lng,
                          ).y
                        }
                        x2={
                          projectEgyptCoords(
                            activeTransitRoute.destinationPoint.lat,
                            activeTransitRoute.destinationPoint.lng,
                          ).x
                        }
                        y2={
                          projectEgyptCoords(
                            activeTransitRoute.destinationPoint.lat,
                            activeTransitRoute.destinationPoint.lng,
                          ).y
                        }
                        stroke="#0D9488"
                        strokeWidth={3.4 / svgZoom}
                        strokeDasharray={`${6 / svgZoom} ${4 / svgZoom}`}
                      />
                    )}

                  {filteredPlaces.map((place) => {
                    const { x, y } = projectEgyptCoords(place.lat, place.lng);
                    const isSelected =
                      selectedItem.kind === 'place' && selectedItem.data.id === place.id;
                    const color = getMarkerColor(place.category, isSelected);
                    const r = (isSelected ? 8.5 : 5.5) / Math.sqrt(svgZoom);
                    return (
                      <g
                        key={place.id}
                        data-map-pin="true"
                        className="cursor-pointer"
                        onClick={() => setSelectedItem({ kind: 'place', data: place })}
                      >
                        <circle
                          cx={x}
                          cy={y}
                          r={r}
                          fill={color}
                          stroke="#FFFFFF"
                          strokeWidth={2 / Math.sqrt(svgZoom)}
                        />
                        <text
                          x={x}
                          y={y - r - 4 / Math.sqrt(svgZoom)}
                          textAnchor="middle"
                          fontSize={Math.max(8, 11 / Math.sqrt(svgZoom))}
                          fontWeight={isSelected ? 700 : 600}
                          fill="#0F172A"
                          stroke="#FFFFFF"
                          strokeWidth={2.8 / Math.sqrt(svgZoom)}
                          paintOrder="stroke"
                        >
                          {place.nameAr}
                        </text>
                      </g>
                    );
                  })}

                  {filteredHubs.map((hub) => {
                    const { x, y } = projectEgyptCoords(hub.lat, hub.lng);
                    const isSelected =
                      selectedItem.kind === 'hub' && selectedItem.data.id === hub.id;
                    const color = getMarkerColor('hub', isSelected);
                    const r = (isSelected ? 8 : 5) / Math.sqrt(svgZoom);
                    return (
                      <g
                        key={hub.id}
                        data-map-pin="true"
                        className="cursor-pointer"
                        onClick={() => setSelectedItem({ kind: 'hub', data: hub })}
                      >
                        <rect
                          x={x - r}
                          y={y - r}
                          width={r * 2}
                          height={r * 2}
                          rx={3}
                          fill={color}
                          stroke="#FFFFFF"
                          strokeWidth={1.8 / Math.sqrt(svgZoom)}
                        />
                      </g>
                    );
                  })}
                </g>
              </svg>
            )}

            {/* Glowing Egyptian Transit Chat Drawer inside Map */}
            <TransitChatDrawer
              isOpen={chatOpen}
              onOpenChange={setChatOpen}
              isOnline={isOnline}
              selectedPlaceName={selectedItem.data.nameAr}
              userCoords={userCoords}
              pendingPrompt={pendingChatPrompt}
              onConsumePendingPrompt={() => setPendingChatPrompt(null)}
              onShowAdviceOnMap={handleShowAdviceOnMap}
            />
          </div>

          {/* Map Legend Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" />
                <span>مواقف ومشاريع</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-teal-700" />
                <span>مدن</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-700" />
                <span>معالم</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-700" />
                <span>سواحل</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-700" />
                <span>مطارات</span>
              </span>
            </div>
            <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
              {filteredHubs.length} موقف · {filteredPlaces.length} موقع
            </span>
          </div>
        </div>

        {/* Right Side Inspector & Distance Calculator */}
        <aside className="flex flex-col gap-5 lg:col-span-4">
          {/* Selected Location or Transit Hub Card */}
          <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {selectedItem.kind === 'hub'
                    ? `موقف مشاريع رئيسي · ${selectedItem.data.cityAr}`
                    : `${CATEGORY_LABELS[selectedItem.data.category]} · ${selectedItem.data.governorateAr}`}
                </span>
                <span className="font-mono-tabular">
                  {selectedItem.data.lat.toFixed(2)}°N, {selectedItem.data.lng.toFixed(2)}°E
                </span>
              </div>

              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                {selectedItem.data.nameAr}
              </h2>

              {selectedItem.kind === 'place' && (
                <div
                  dir="ltr"
                  className="font-latin text-left text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  {selectedItem.data.nameEn}
                </div>
              )}
            </div>

            {selectedItem.kind === 'place' ? (
              <>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {selectedItem.data.summaryAr}
                </p>
                <div className="border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    أبرز المعالم:{' '}
                  </span>
                  <span>{selectedItem.data.highlightAr}</span>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {selectedItem.data.routesSummaryAr}
                </p>
                <div className="border-t border-slate-100 pt-3 text-xs text-emerald-700 dark:border-slate-800 dark:text-emerald-300">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    متوسط الأجرة:{' '}
                  </span>
                  <span className="font-mono-tabular font-bold">
                    {selectedItem.data.fareRangeAr}
                  </span>
                </div>
              </>
            )}

            {/* Glowing Action Button to Ask Transit Chat */}
            <button
              type="button"
              onClick={handleAskHowToGoSelected}
              className="transit-glow-border rounded-xl p-[2px] text-right transition-transform hover:scale-[1.01] active:scale-[0.99]"
            >
              <div className="transit-shine-sweep flex items-center justify-center gap-2 rounded-[10px] bg-slate-900 px-4 py-2.5 text-xs font-bold text-white dark:bg-slate-950">
                <Sparkles className="h-4 w-4 text-teal-300" />
                <span>ازاي أروح هنا بالمواصلات والأجرة كام؟</span>
              </div>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => speakWithBrowserTTS(selectedItem.data.nameAr, 'ar-EG')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <Volume2 className="h-3.5 w-3.5 text-teal-600" />
                <span>نطق بالعربية</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onTranslatePlacePhrase(`كيف أصل إلى ${selectedItem.data.nameAr}؟`)
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <Navigation className="h-3.5 w-3.5 text-indigo-600" />
                <span>ترجم لـ {guestLanguage.nameAr}</span>
              </button>
            </div>

            {selectedItem.kind === 'place' && (
              <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setRouteFromId(selectedItem.data.id)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  تعيين كبداية مسار
                </button>
                <button
                  type="button"
                  onClick={() => setRouteToId(selectedItem.data.id)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  تعيين كوجهة
                </button>
              </div>
            )}
          </div>

          {/* Offline Distance & Route Estimator Card */}
          <div className="flex flex-col gap-3.5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
              <Route className="h-4 w-4 text-rose-600" />
              <span>حاسبة المسافة والرحلة في مصر</span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
              <label className="flex flex-col gap-1 text-xs">
                <span className="text-slate-500 dark:text-slate-400">من:</span>
                <select
                  value={routeFromId}
                  onChange={(e) => {
                    setActiveTransitRoute(null);
                    setRouteFromId(e.target.value);
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {EGYPT_PLACES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nameAr}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs">
                <span className="text-slate-500 dark:text-slate-400">إلى:</span>
                <select
                  value={routeToId}
                  onChange={(e) => {
                    setActiveTransitRoute(null);
                    setRouteToId(e.target.value);
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {EGYPT_PLACES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nameAr}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center dark:border-slate-800">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">مسافة الطريق</div>
                <div className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-slate-100">
                  {routeMetrics.roadKm} كم
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">زمن القيادة</div>
                <div className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-slate-100">
                  {routeMetrics.driveText}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">خط مستقيم</div>
                <div className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-slate-100">
                  {routeMetrics.airKm} كم
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Transit Hubs Quick Directory */}
      {filteredHubs.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
              <Bus className="h-4 w-4 text-emerald-600" />
              <span>أشهر مواقف المشاريع ومحطات الركوب ({filteredHubs.length})</span>
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {filteredHubs.map((hub) => {
              const active =
                selectedItem.kind === 'hub' && selectedItem.data.id === hub.id;
              return (
                <button
                  key={hub.id}
                  type="button"
                  onClick={() => focusItem({ kind: 'hub', data: hub })}
                  className={`flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-right transition-colors ${
                    active
                      ? 'border-emerald-600 bg-emerald-50/50 dark:border-emerald-500/70 dark:bg-emerald-950/30'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {hub.nameAr}
                    </span>
                    <Bus className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {hub.cityAr}
                  </span>
                  <span className="font-mono-tabular text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    {hub.fareRangeAr}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Cities & Landmarks Quick Directory */}
      {filteredPlaces.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            دليل المدن والمعالم المصرية ({filteredPlaces.length})
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {filteredPlaces.map((place) => {
              const active =
                selectedItem.kind === 'place' && selectedItem.data.id === place.id;
              return (
                <button
                  key={place.id}
                  type="button"
                  onClick={() => focusItem({ kind: 'place', data: place })}
                  className={`flex flex-col items-start gap-1 rounded-xl border p-3.5 text-right transition-colors ${
                    active
                      ? 'border-rose-500 bg-rose-50/40 dark:border-rose-500/70 dark:bg-rose-950/30'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {place.nameAr}
                    </span>
                    <MapPin
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: getMarkerColor(place.category, active) }}
                    />
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {place.governorateAr} · {CATEGORY_LABELS[place.category]}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
