// Gemeinsame IDs und Typen des City Monitors

export const ALL_ICON_IDS = [
    "unemployment",
    "homeless",
    "jobs",
    "elementary",
    "highschool",
    "college",
    "university",
    "fire",
    "healthcare",
    "cemetery",
    "crematorium",
    "garbageProcessing",
    "landfill",
    "police",
    "traffic",
    "electricity",
    "water",
    "parkingCar",
    "parkingBike",
    "post",
    "tourism",
    "attractiveness",
    "profitability",
] as const;

export const NORMAL_SERVICE_IDS = [
    "fire",
    "healthcare",
    "cemetery",
    "crematorium",
    "garbageProcessing",
    "landfill",
    "police",
    "traffic",
    "electricity",
    "water",
    "parkingCar",
    "parkingBike",
    "post",
    "tourism",
    "attractiveness",
    "profitability",
] as const;

export const ALL_NORMAL_STAT_IDS = [
    "unemployed",
    "unemployment",
    "homeless",
    "jobs",
    "elementary",
    "highschool",
    "college",
    "university",
    ...NORMAL_SERVICE_IDS,
] as const;

export interface TooltipDetail {
    label?: string;
    value: string;
}

export type IconOrientationMode = "vertical" | "horizontal";
export type TooltipPlacement = "left" | "right" | "top" | "bottom";
export type HorizontalTooltipAnchor = "left" | "center" | "right";
export type Translate = (id: string, fallback: string) => string;
export type ServiceKind =
    | "homeless"
    | "fire"
    | "healthcare"
    | "cemetery"
    | "crematorium"
    | "garbageProcessing"
    | "landfill"
    | "police"
    | "traffic"
    | "electricity"
    | "water"
    | "parkingCar"
    | "parkingBike"
    | "post"
    | "tourism"
    | "attractiveness"
    | "profitability";
