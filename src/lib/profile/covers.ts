import { BACKGROUNDS } from "@/lib/progress/backgrounds";
import greenFields from "@/assets/profile/green-fields.jpg.asset.json";
import greenFieldsThumb from "@/assets/profile/green-fields-thumb.jpg.asset.json";
import mountainLake from "@/assets/profile/mountain-lake.jpg.asset.json";
import mountainLakeThumb from "@/assets/profile/mountain-lake-thumb.jpg.asset.json";
import sunRays from "@/assets/profile/sun-rays.jpg.asset.json";
import sunRaysThumb from "@/assets/profile/sun-rays-thumb.jpg.asset.json";
import summitTrail from "@/assets/profile/summit-trail.jpg.asset.json";

export interface ProfileCover {
  id: string;
  src: string;
  thumb: string;
  titleRu: string;
  titleEn: string;
}

/** Landscapes the user can pick as the profile cover. The id is what is stored on the profile. */
export const PROFILE_COVERS: ProfileCover[] = [
  ...BACKGROUNDS.filter((b) => b.id === "mountains-sunrise"),
  { id: "mountain-lake", src: mountainLake.url, thumb: mountainLakeThumb.url, titleRu: "Озеро среди гор", titleEn: "Mountain lake" },
  { id: "sun-rays", src: sunRays.url, thumb: sunRaysThumb.url, titleRu: "Лучи сквозь облака", titleEn: "Sun rays" },
  { id: "green-fields", src: greenFields.url, thumb: greenFieldsThumb.url, titleRu: "Зелёные поля", titleEn: "Green fields" },
  ...BACKGROUNDS.filter((b) => b.id !== "mountains-sunrise"),
];

export const DEFAULT_COVER_ID = "mountains-sunrise";

export const getCover = (id: string | null | undefined): ProfileCover =>
  PROFILE_COVERS.find((c) => c.id === id) ?? PROFILE_COVERS.find((c) => c.id === DEFAULT_COVER_ID)!;

/** Trail to a summit, used by the "My path" block. */
export const PATH_IMAGE = summitTrail.url;
