import { useValue } from "cs2/api";
import type { IndicatorValue } from "cs2/bindings";
import { availabilityGreenMin$, availabilityYellowMin$, crimeRiskGreenMax$, crimeRiskYellowMax$, fireHazardGreenMax$, fireHazardYellowMax$, homelessGreenMax$, homelessYellowMax$, openJobsGreenMin$, openJobsYellowMin$, schoolGreenMin$, schoolYellowMin$, trafficGreenMin$, trafficYellowMin$, unemploymentGreenMax$, unemploymentYellowMax$ } from "./monitor-bindings";

export const clamp = (v: number, min: number, max: number) =>
    Math.max(min, Math.min(max, v));

export const STATUS_GREEN = "#7CFC00";
export const STATUS_YELLOW = "#FFD84D";
export const STATUS_RED = "#FF5A5A";
export const STATUS_INACTIVE = "#8A929A";
export const STATUS_INFO = "#4DA3FF";

export interface StatusThresholds {
    unemploymentGreenMax: number;
    unemploymentYellowMax: number;
    homelessGreenMax: number;
    homelessYellowMax: number;
    openJobsYellowMin: number;
    openJobsGreenMin: number;
    schoolYellowMin: number;
    schoolGreenMin: number;
    availabilityYellowMin: number;
    availabilityGreenMin: number;
    trafficYellowMin: number;
    trafficGreenMin: number;
    fireHazardGreenMax: number;
    fireHazardYellowMax: number;
    crimeRiskGreenMax: number;
    crimeRiskYellowMax: number;
}

const normalizeThresholdPair = (first: number, second: number) => {
    const low = clamp(Math.min(Number(first) || 0, Number(second) || 0), 0, 100);
    const high = clamp(Math.max(Number(first) || 0, Number(second) || 0), 0, 100);
    return [low, high] as const;
};

const normalizeStatusThresholds = (raw: StatusThresholds): StatusThresholds => {
    const unemployment = normalizeThresholdPair(
        raw.unemploymentGreenMax,
        raw.unemploymentYellowMax
    );
    const homeless = normalizeThresholdPair(
        raw.homelessGreenMax,
        raw.homelessYellowMax
    );
    const openJobs = normalizeThresholdPair(
        raw.openJobsYellowMin,
        raw.openJobsGreenMin
    );
    const school = normalizeThresholdPair(
        raw.schoolYellowMin,
        raw.schoolGreenMin
    );
    const availability = normalizeThresholdPair(
        raw.availabilityYellowMin,
        raw.availabilityGreenMin
    );
    const traffic = normalizeThresholdPair(
        raw.trafficYellowMin,
        raw.trafficGreenMin
    );
    const fireHazard = normalizeThresholdPair(
        raw.fireHazardGreenMax,
        raw.fireHazardYellowMax
    );
    const crimeRisk = normalizeThresholdPair(
        raw.crimeRiskGreenMax,
        raw.crimeRiskYellowMax
    );

    return {
        unemploymentGreenMax: unemployment[0],
        unemploymentYellowMax: unemployment[1],
        homelessGreenMax: homeless[0],
        homelessYellowMax: homeless[1],
        openJobsYellowMin: openJobs[0],
        openJobsGreenMin: openJobs[1],
        schoolYellowMin: school[0],
        schoolGreenMin: school[1],
        availabilityYellowMin: availability[0],
        availabilityGreenMin: availability[1],
        trafficYellowMin: traffic[0],
        trafficGreenMin: traffic[1],
        fireHazardGreenMax: fireHazard[0],
        fireHazardYellowMax: fireHazard[1],
        crimeRiskGreenMax: crimeRisk[0],
        crimeRiskYellowMax: crimeRisk[1],
    };
};

export const indicatorPercent = (value: IndicatorValue | null | undefined) => {
    if (!value) return 0;

    const min = Number(value.min);
    const max = Number(value.max);
    const current = Number(value.current);

    if (
        !Number.isFinite(min) ||
        !Number.isFinite(max) ||
        !Number.isFinite(current) ||
        max <= min
    ) {
        return 0;
    }

    return clamp(((current - min) / (max - min)) * 100, 0, 100);
};

// infoview.homelessness$ liefert bereits Prozentpunkte (z. B. 0,194 für 0,194 %).
export const homelessnessPercent = (value: number | null | undefined) => {
    const current = Number(value);
    if (!Number.isFinite(current)) {
        return 0;
    }

    return clamp(current, 0, 100);
};

export const availabilityStatusColor = (percent: number, thresholds: StatusThresholds) => {
    if (percent >= thresholds.availabilityGreenMin) return STATUS_GREEN;
    if (percent >= thresholds.availabilityYellowMin) return STATUS_YELLOW;
    return STATUS_RED;
};

export const fireHazardStatusColor = (percent: number, thresholds: StatusThresholds) => {
    if (percent <= thresholds.fireHazardGreenMax) return STATUS_GREEN;
    if (percent <= thresholds.fireHazardYellowMax) return STATUS_YELLOW;
    return STATUS_RED;
};

export const trafficStatusColor = (percent: number, thresholds: StatusThresholds) => {
    if (percent >= thresholds.trafficGreenMin) return STATUS_GREEN;
    if (percent >= thresholds.trafficYellowMin) return STATUS_YELLOW;
    return STATUS_RED;
};

export const riskStatusColor = (percent: number, thresholds: StatusThresholds) => {
    if (percent <= thresholds.crimeRiskGreenMax) return STATUS_GREEN;
    if (percent <= thresholds.crimeRiskYellowMax) return STATUS_YELLOW;
    return STATUS_RED;
};

export const homelessStatusColor = (percent: number, thresholds: StatusThresholds) => {
    if (percent <= thresholds.homelessGreenMax) return STATUS_GREEN;
    if (percent <= thresholds.homelessYellowMax) return STATUS_YELLOW;
    return STATUS_RED;
};

export const unemploymentStatusColor = (rate: number, thresholds: StatusThresholds) => {
    if (rate <= thresholds.unemploymentGreenMax) return STATUS_GREEN;
    if (rate <= thresholds.unemploymentYellowMax) return STATUS_YELLOW;
    return STATUS_RED;
};

export const openJobsStatusColor = (
    open: number,
    total: number,
    thresholds: StatusThresholds
) => {
    if (total <= 0) return STATUS_RED;

    const percent = open / total * 100;

    if (percent >= thresholds.openJobsGreenMin) return STATUS_GREEN;
    if (percent >= thresholds.openJobsYellowMin) return STATUS_YELLOW;
    return STATUS_RED;
};

export const schoolStatusColor = (
    free: number,
    students: number,
    thresholds: StatusThresholds
) => {
    if (free <= 0) return STATUS_RED;

    const capacity = free + students;
    if (capacity <= 0) return STATUS_RED;

    const percent = free / capacity * 100;

    if (percent >= thresholds.schoolGreenMin) return STATUS_GREEN;
    if (percent >= thresholds.schoolYellowMin) return STATUS_YELLOW;
    return STATUS_RED;
};

export const sharePercent = (part: number, total: number) =>
    Number.isFinite(part) && Number.isFinite(total) && total > 0
        ? clamp(part / total * 100, 0, 100)
        : 0;

// Verkehrsfluss: Mittel der ersten vier Werte; 0–1-Werte werden in Prozent umgerechnet.
export const trafficFlowPercent = (trafficFlow: readonly number[] | null | undefined) => {
    const values = Array.isArray(trafficFlow)
        ? trafficFlow
            .slice(0, 4)
            .map((value) => Number(value))
            .filter((value) => Number.isFinite(value))
        : [];

    let percent =
        values.length > 0
            ? values.reduce((sum, value) => sum + value, 0) / values.length
            : 0;

    if (values.length > 0 && values.every((value) => value >= 0 && value <= 1)) {
        percent *= 100;
    }

    return clamp(percent, 0, 100);
};

const SCHOOL_IDS = ["elementary", "highschool", "college", "university"];

export const thresholdGaugeProgress = (thresholds: StatusThresholds, id: string, percent: number) => {
    let green = thresholds.availabilityGreenMin;
    let yellow = thresholds.availabilityYellowMin;
    let increasing = false;
    if (id === "unemployment") { green = thresholds.unemploymentGreenMax; yellow = thresholds.unemploymentYellowMax; increasing = true; }
    else if (id === "homeless") { green = thresholds.homelessGreenMax; yellow = thresholds.homelessYellowMax; increasing = true; }
    else if (id === "fire") { green = thresholds.fireHazardGreenMax; yellow = thresholds.fireHazardYellowMax; increasing = true; }
    else if (id === "police") { green = thresholds.crimeRiskGreenMax; yellow = thresholds.crimeRiskYellowMax; increasing = true; }
    else if (id === "traffic") { green = thresholds.trafficGreenMin; yellow = thresholds.trafficYellowMin; }
    else if (id === "jobs") { green = thresholds.openJobsGreenMin; yellow = thresholds.openJobsYellowMin; }
    else if (SCHOOL_IDS.includes(id)) { green = thresholds.schoolGreenMin; yellow = thresholds.schoolYellowMin; }
    const risk = increasing ? percent : 100 - percent;
    const greenEnd = increasing ? green : 100 - green;
    const yellowEnd = increasing ? yellow : 100 - yellow;
    if (risk <= greenEnd) return greenEnd > 0 ? clamp(risk / greenEnd, 0, 1) * 100 / 3 : 0;
    if (risk <= yellowEnd) return 100 / 3 + (risk - greenEnd) / Math.max(0.001, yellowEnd - greenEnd) * 100 / 3;
    return 200 / 3 + clamp((risk - yellowEnd) / Math.max(0.001, 100 - yellowEnd), 0, 1) * 100 / 3;
};

export const useStatusThresholds = (): StatusThresholds => normalizeStatusThresholds({
    unemploymentGreenMax: useValue(unemploymentGreenMax$),
    unemploymentYellowMax: useValue(unemploymentYellowMax$),
    homelessGreenMax: useValue(homelessGreenMax$),
    homelessYellowMax: useValue(homelessYellowMax$),
    openJobsYellowMin: useValue(openJobsYellowMin$),
    openJobsGreenMin: useValue(openJobsGreenMin$),
    schoolYellowMin: useValue(schoolYellowMin$),
    schoolGreenMin: useValue(schoolGreenMin$),
    availabilityYellowMin: useValue(availabilityYellowMin$),
    availabilityGreenMin: useValue(availabilityGreenMin$),
    trafficYellowMin: useValue(trafficYellowMin$),
    trafficGreenMin: useValue(trafficGreenMin$),
    fireHazardGreenMax: useValue(fireHazardGreenMax$),
    fireHazardYellowMax: useValue(fireHazardYellowMax$),
    crimeRiskGreenMax: useValue(crimeRiskGreenMax$),
    crimeRiskYellowMax: useValue(crimeRiskYellowMax$),
});
