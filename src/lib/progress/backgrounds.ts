import mountainsSunrise from "@/assets/backgrounds/mountains-sunrise.jpg";
import mistyForest from "@/assets/backgrounds/misty-forest.jpg";
import nightCity from "@/assets/backgrounds/night-city.jpg";
import oceanHorizon from "@/assets/backgrounds/ocean-horizon.jpg";
import mountainRoad from "@/assets/backgrounds/mountain-road.jpg";
import rainyCity from "@/assets/backgrounds/rainy-city-lights.jpg";
import starrySky from "@/assets/backgrounds/starry-sky.jpg";
import goldenHour from "@/assets/backgrounds/golden-hour.jpg";
import mountainsSunriseThumb from "@/assets/backgrounds/thumbs/mountains-sunrise.jpg";
import mistyForestThumb from "@/assets/backgrounds/thumbs/misty-forest.jpg";
import nightCityThumb from "@/assets/backgrounds/thumbs/night-city.jpg";
import oceanHorizonThumb from "@/assets/backgrounds/thumbs/ocean-horizon.jpg";
import mountainRoadThumb from "@/assets/backgrounds/thumbs/mountain-road.jpg";
import rainyCityThumb from "@/assets/backgrounds/thumbs/rainy-city-lights.jpg";
import starrySkyThumb from "@/assets/backgrounds/thumbs/starry-sky.jpg";
import goldenHourThumb from "@/assets/backgrounds/thumbs/golden-hour.jpg";

export interface ProgressBackground {
  id: string;
  src: string;
  thumb: string;
  titleRu: string;
  titleEn: string;
}

export const BACKGROUNDS: ProgressBackground[] = [
  { id: "mountains-sunrise", src: mountainsSunrise, thumb: mountainsSunriseThumb, titleRu: "Горы на рассвете", titleEn: "Mountain sunrise" },
  { id: "misty-forest", src: mistyForest, thumb: mistyForestThumb, titleRu: "Туманный лес", titleEn: "Misty forest" },
  { id: "night-city", src: nightCity, thumb: nightCityThumb, titleRu: "Ночной мегаполис", titleEn: "Night city" },
  { id: "ocean-horizon", src: oceanHorizon, thumb: oceanHorizonThumb, titleRu: "Океан и горизонт", titleEn: "Ocean horizon" },
  { id: "mountain-road", src: mountainRoad, thumb: mountainRoadThumb, titleRu: "Дорога через горы", titleEn: "Mountain road" },
  { id: "rainy-city", src: rainyCity, thumb: rainyCityThumb, titleRu: "Огни после дождя", titleEn: "City lights after rain" },
  { id: "starry-sky", src: starrySky, thumb: starrySkyThumb, titleRu: "Звёздное небо", titleEn: "Starry sky" },
  { id: "golden-hour", src: goldenHour, thumb: goldenHourThumb, titleRu: "Золотой час", titleEn: "Golden hour" },
];

export const BACKGROUND_IDS = BACKGROUNDS.map((b) => b.id);
export const getBackground = (id: string | null | undefined) => BACKGROUNDS.find((b) => b.id === id) ?? null;

export type BgMode = "random" | "favorites" | "fixed";

export interface BgPrefs {
  mode: BgMode;
  fixedId: string | null;
  favorites: string[];
  displayName: string | null;
}

export const DEFAULT_BG_PREFS: BgPrefs = { mode: "random", fixedId: null, favorites: [], displayName: null };

/**
 * Background to show for a new opening of the profile.
 * - fixed: the chosen background
 * - favorites: random among favorites (falls back to the whole collection)
 * - random: random from the whole collection
 * Avoids repeating the previous background when there is a choice.
 */
export function pickBackground(prefs: BgPrefs, lastId: string | null, rand: () => number = Math.random): string {
  if (prefs.mode === "fixed" && prefs.fixedId && BACKGROUND_IDS.includes(prefs.fixedId)) return prefs.fixedId;
  const favs = prefs.favorites.filter((id) => BACKGROUND_IDS.includes(id));
  let pool = prefs.mode === "favorites" && favs.length ? favs : BACKGROUND_IDS;
  if (pool.length > 1 && lastId) pool = pool.filter((id) => id !== lastId);
  return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))];
}
