import {
    ICON_ATTRACTIVENESS, ICON_BICYCLE, ICON_CEMETERY, ICON_ELECTRICITY, ICON_FIRE, ICON_GARBAGE, ICON_HEALTHCARE,
    ICON_PARKING, ICON_POST, ICON_TOURISM, ICON_TRAFFIC, ICON_WATER,
    crematoriumIcon, edu1, edu2, edu3, edu4, homelessIcon, landfillIcon, policeIcon, stat, work,
} from "./monitor-assets";
import type { CityMonitorData } from "./monitor-bindings";
import type { ServiceKind, TooltipDetail, Translate } from "./monitor-types";
import { StatusThresholds, openJobsStatusColor, schoolStatusColor, sharePercent, unemploymentStatusColor } from "./status";

export type IconItem = {
    id: string;
    iconSrc: string;
    label: string;
    details?: TooltipDetail[];
    ringColor?: string;
    ringPercent?: number;
    service?: ServiceKind;
};

export const buildIconItems = ({ data, t, compactTooltipValues, thresholds, profitabilityIcon }: {
    data: CityMonitorData | null | undefined;
    t: Translate;
    compactTooltipValues: boolean;
    thresholds: StatusThresholds;
    profitabilityIcon: string;
}): IconItem[] => {
    const getSchoolTooltipDetails = (
        students: number,
        free: number
    ): TooltipDetail[] => {
        const details: TooltipDetail[] = [
            {
                label: t("CityMonitor.Total", "Gesamt"),
                value: String(students + free),
            },
            {
                label: t("CityMonitor.Occupied", "Belegt"),
                value: String(students),
            },
        ];

        if (!compactTooltipValues) {
            details.push({
                label: t("CityMonitor.Free", "Frei"),
                value: String(free),
            });
        }

        return details;
    };

    return data
        ? [
            {
                id: "unemployment",
                iconSrc: stat,
                label: t(
                    "CityMonitor.Unemployment",
                    "Arbeitslosigkeit"
                ),
                details: compactTooltipValues
                    ? [
                        {
                            value:
                                data.unemploymentRate.toFixed(1) + " %",
                        },
                    ]
                    : [
                        {
                            label: t(
                                "CityMonitor.UnemploymentRate",
                                "Quote"
                            ),
                            value:
                                data.unemploymentRate.toFixed(1) + " %",
                        },
                        {
                            label: t(
                                "CityMonitor.Unemployed",
                                "Arbeitslose"
                            ),
                            value: String(data.unemployedCount),
                        },
                    ],
                ringPercent: data.unemploymentRate,
                ringColor: unemploymentStatusColor(
                    data.unemploymentRate,
                    thresholds
                ),
            },
            {
                id: "homeless",
                service: "homeless",
                iconSrc: homelessIcon,
                label: t(
                    "CityMonitor.Homeless",
                    "Obdachlosigkeit"
                ),
            },
            {
                id: "jobs",
                iconSrc: work,
                label: t(
                    "CityMonitor.Jobs",
                    "Arbeitsplätze"
                ),
                details: compactTooltipValues
                    ? [
                        { value: String(data.openJobs) },
                        { value: sharePercent(data.openJobs, data.totalJobSlots).toFixed(1) + " %" },
                    ]
                    : [
                        {
                            label: t(
                                "CityMonitor.Total",
                                "Gesamt"
                            ),
                            value: String(data.totalJobSlots),
                        },
                        {
                            label: t(
                                "CityMonitor.Open",
                                "Offen"
                            ),
                            value: String(data.openJobs),
                        },
                        {
                            label: t("CityMonitor.OpenJobsShare", "Anteil offen"),
                            value: sharePercent(data.openJobs, data.totalJobSlots).toFixed(1) + " %",
                        },
                    ],
                ringPercent: sharePercent(data.openJobs, data.totalJobSlots),
                ringColor: openJobsStatusColor(
                    data.openJobs,
                    data.totalJobSlots,
                    thresholds
                ),
            },
            {
                id: "elementary",
                iconSrc: edu1,
                label: t(
                    "CityMonitor.ElementarySchool",
                    "Grundschule"
                ),
                details: getSchoolTooltipDetails(
                    data.elementaryStudents,
                    data.elementaryFreeSlots
                ),
                ringPercent: sharePercent(data.elementaryFreeSlots,
                    data.elementaryStudents + data.elementaryFreeSlots),
                ringColor: schoolStatusColor(
                    data.elementaryFreeSlots,
                    data.elementaryStudents,
                    thresholds
                ),
            },
            {
                id: "highschool",
                iconSrc: edu2,
                label: t(
                    "CityMonitor.HighSchool",
                    "Oberschule"
                ),
                details: getSchoolTooltipDetails(
                    data.highStudents,
                    data.highFreeSlots
                ),
                ringPercent: sharePercent(data.highFreeSlots,
                    data.highStudents + data.highFreeSlots),
                ringColor: schoolStatusColor(
                    data.highFreeSlots,
                    data.highStudents,
                    thresholds
                ),
            },
            {
                id: "college",
                iconSrc: edu3,
                label: t(
                    "CityMonitor.College",
                    "College"
                ),
                details: getSchoolTooltipDetails(
                    data.collegeStudents,
                    data.collegeFreeSlots
                ),
                ringPercent: sharePercent(data.collegeFreeSlots,
                    data.collegeStudents + data.collegeFreeSlots),
                ringColor: schoolStatusColor(
                    data.collegeFreeSlots,
                    data.collegeStudents,
                    thresholds
                ),
            },
            {
                id: "university",
                iconSrc: edu4,
                label: t(
                    "CityMonitor.University",
                    "Universität"
                ),
                details: getSchoolTooltipDetails(
                    data.uniStudents,
                    data.uniFreeSlots
                ),
                ringPercent: sharePercent(data.uniFreeSlots,
                    data.uniStudents + data.uniFreeSlots),
                ringColor: schoolStatusColor(
                    data.uniFreeSlots,
                    data.uniStudents,
                    thresholds
                ),
            },

            {
                id: "fire",
                service: "fire",
                iconSrc: ICON_FIRE,
                label: t(
                    "CityMonitor.Fire",
                    "Feuerwehr"
                ),
            },
            {
                id: "healthcare",
                service: "healthcare",
                iconSrc: ICON_HEALTHCARE,
                label: t(
                    "CityMonitor.Healthcare",
                    "Krankenhaus"
                ),
            },
            {
                id: "cemetery",
                service: "cemetery",
                iconSrc: ICON_CEMETERY,
                label: t(
                    "CityMonitor.Cemetery",
                    "Friedhof"
                ),
            },
            {
                id: "crematorium",
                service: "crematorium",
                iconSrc: crematoriumIcon,
                label: t(
                    "CityMonitor.Crematorium",
                    "Krematorium"
                ),
            },
            {
                id: "garbageProcessing",
                service: "garbageProcessing",
                iconSrc: ICON_GARBAGE,
                label: t(
                    "CityMonitor.GarbageProcessing",
                    "Müllverarbeitung"
                ),
            },
            {
                id: "landfill",
                service: "landfill",
                iconSrc: landfillIcon,
                label: t(
                    "CityMonitor.Landfill",
                    "Deponie"
                ),
            },
            {
                id: "police",
                service: "police",
                iconSrc: policeIcon,
                label: t(
                    "CityMonitor.Police",
                    "Polizei"
                ),
            },
            {
                id: "traffic",
                service: "traffic",
                iconSrc: ICON_TRAFFIC,
                label: t(
                    "CityMonitor.TrafficFlow",
                    "Verkehrsfluss"
                ),
            },
            {
                id: "electricity",
                service: "electricity",
                iconSrc: ICON_ELECTRICITY,
                label: t(
                    "CityMonitor.Electricity",
                    "Strom"
                ),
            },
            {
                id: "water",
                service: "water",
                iconSrc: ICON_WATER,
                label: t(
                    "CityMonitor.WaterSewage",
                    "Wasser / Abwasser"
                ),
            },
            {
                id: "parkingCar",
                service: "parkingCar",
                iconSrc: ICON_PARKING,
                label: t(
                    "CityMonitor.CarParking",
                    "Parkplätze Auto"
                ),
            },
            {
                id: "parkingBike",
                service: "parkingBike",
                iconSrc: ICON_BICYCLE,
                label: t(
                    "CityMonitor.BikeParking",
                    "Parkplätze Fahrrad"
                ),
            },
            {
                id: "post",
                service: "post",
                iconSrc: ICON_POST,
                label: t(
                    "CityMonitor.Post",
                    "Post"
                ),
            },
            {
                id: "tourism",
                service: "tourism",
                iconSrc: ICON_TOURISM,
                label: t(
                    "CityMonitor.Tourism",
                    "Tourismus"
                ),
            },
            {
                id: "attractiveness",
                service: "attractiveness",
                iconSrc: ICON_ATTRACTIVENESS,
                label: t(
                    "CityMonitor.Attractiveness",
                    "Stadtattraktivität"
                ),
            },
            {
                id: "profitability",
                service: "profitability",
                iconSrc: profitabilityIcon,
                label: t("CityMonitor.CompanyProfitability", "Unternehmensrentabilität"),
            },
        ]
        : [];
};
