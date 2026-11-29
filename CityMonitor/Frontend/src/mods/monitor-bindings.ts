import { bindValue } from "cs2/api";

export interface CityMonitorData {
    unemployedCount: number;
    unemploymentRate: number;
    openJobs: number;
    totalJobSlots: number;
    elementaryStudents: number;
    elementaryFreeSlots: number;
    highStudents: number;
    highFreeSlots: number;
    collegeStudents: number;
    collegeFreeSlots: number;
    uniStudents: number;
    uniFreeSlots: number;
}

export const data$ = bindValue<CityMonitorData>("cityMonitor", "data");
export const uiState$ = bindValue<string>("cityMonitor", "uiState");
export const showPanel$ = bindValue<boolean>("cityMonitor", "showPanel");
export const compactValues$ = bindValue<boolean>("cityMonitor", "compactValues");
export const detailedTooltips$ = bindValue<boolean>("cityMonitor", "detailedTooltips", false);
export const showLabels$ = bindValue<boolean>("cityMonitor", "showLabels");
export const iconOnlyMode$ = bindValue<boolean>("cityMonitor", "iconOnlyMode");
// The backend acknowledges a fresh settings snapshot for each UI mount.
export const layoutRevision$ = bindValue<number>("cityMonitor", "layoutRevision", 0);
export const iconOrientation$ = bindValue<number>("cityMonitor", "iconOrientation");
export const iconBarLines$ = bindValue<number>("cityMonitor", "iconBarLines", 1);
export const iconPositionLocked$ = bindValue<boolean>(
    "cityMonitor",
    "iconPositionLocked"
);
export const iconVisibilityEditMode$ = bindValue<boolean>(
    "cityMonitor",
    "iconVisibilityEditMode"
);
export const iconBackgroundTransparency$ = bindValue<number>(
    "cityMonitor",
    "iconBackgroundTransparency"
);
export const iconOpaqueOnHover$ = bindValue<boolean>("cityMonitor", "iconOpaqueOnHover", true);
export const allIconsOpaqueOnHover$ = bindValue<boolean>("cityMonitor", "allIconsOpaqueOnHover", false);
export const iconBackgroundDarkening$ = bindValue<number>("cityMonitor", "iconBackgroundDarkening", 15);
export const iconSize$ = bindValue<number>("cityMonitor", "iconSize");
export const iconGap$ = bindValue<number>("cityMonitor", "iconGap");
export const hiddenIcons$ = bindValue<string>("cityMonitor", "hiddenIcons");
export const hiddenNormalStats$ = bindValue<string>(
    "cityMonitor",
    "hiddenNormalStats"
);
export const showStatusRing$ = bindValue<boolean>("cityMonitor", "showStatusRing");
export const segmentedStatusRing$ = bindValue<boolean>("cityMonitor", "segmentedStatusRing");
export const showIconValues$ = bindValue<boolean>("cityMonitor", "showIconValues");
export const iconValuePosition$ = bindValue<number>("cityMonitor", "iconValuePosition");
export const iconBarBackground$ = bindValue<boolean>("cityMonitor", "iconBarBackground");
export const iconBarBlurStrength$ = bindValue<number>("cityMonitor", "iconBarBlurStrength");
export const iconBarBlur$ = bindValue<boolean>("cityMonitor", "iconBarBlur");
export const iconBarRed$ = bindValue<number>("cityMonitor", "iconBarRed");
export const iconBarGreen$ = bindValue<number>("cityMonitor", "iconBarGreen");
export const iconBarBlue$ = bindValue<number>("cityMonitor", "iconBarBlue");
export const iconBarTransparency$ = bindValue<number>("cityMonitor", "iconBarTransparency");
export const warningOpaque$ = bindValue<boolean>("cityMonitor", "warningOpaque");
export const criticalEnlargement$ = bindValue<boolean>("cityMonitor", "criticalEnlargement");
export const normalRowReorder$ = bindValue<boolean>("cityMonitor", "normalRowReorder");

export const iconOrder$ = bindValue<string>("cityMonitor", "iconOrder");
export const unemploymentGreenMax$ = bindValue<number>("cityMonitor", "unemploymentGreenMax");
export const unemploymentYellowMax$ = bindValue<number>("cityMonitor", "unemploymentYellowMax");
export const homelessGreenMax$ = bindValue<number>("cityMonitor", "homelessGreenMax");
export const homelessYellowMax$ = bindValue<number>("cityMonitor", "homelessYellowMax");
export const openJobsYellowMin$ = bindValue<number>("cityMonitor", "openJobsYellowMin");
export const openJobsGreenMin$ = bindValue<number>("cityMonitor", "openJobsGreenMin");
export const schoolYellowMin$ = bindValue<number>("cityMonitor", "schoolYellowMin");
export const schoolGreenMin$ = bindValue<number>("cityMonitor", "schoolGreenMin");
export const availabilityYellowMin$ = bindValue<number>("cityMonitor", "availabilityYellowMin");
export const availabilityGreenMin$ = bindValue<number>("cityMonitor", "availabilityGreenMin");
export const trafficYellowMin$ = bindValue<number>("cityMonitor", "trafficYellowMin");
export const trafficGreenMin$ = bindValue<number>("cityMonitor", "trafficGreenMin");
export const fireHazardGreenMax$ = bindValue<number>("cityMonitor", "fireHazardGreenMax");
export const fireHazardYellowMax$ = bindValue<number>("cityMonitor", "fireHazardYellowMax");
export const crimeRiskGreenMax$ = bindValue<number>("cityMonitor", "crimeRiskGreenMax");
export const crimeRiskYellowMax$ = bindValue<number>("cityMonitor", "crimeRiskYellowMax");
