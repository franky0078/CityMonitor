import { useValue, type ValueBinding } from "cs2/api";
import { infoview, type IndicatorValue } from "cs2/bindings";
import { ServiceKind, Translate } from "./monitor-types";
import { DetailedServiceValues, hasDetailedValues, useCompanyProfitability } from "./service-tooltip";
import { STATUS_INACTIVE, STATUS_INFO, StatusThresholds, availabilityStatusColor, fireHazardStatusColor, homelessStatusColor, homelessnessPercent, indicatorPercent, riskStatusColor, trafficFlowPercent, trafficStatusColor } from "./status";
import { StatusIcon, StatusIconProps } from "./status-icon";

interface ServiceStatusIconProps
    extends Omit<
        StatusIconProps,
        "details" | "ringColor" | "ringPercent"
    > {
    compactValues: boolean;
    detailedTooltips: boolean;
    t: Translate;
    thresholds: StatusThresholds;
}

const availabilityBindings: Partial<Record<ServiceKind, ValueBinding<IndicatorValue>>> = {
    healthcare: infoview.healthcareAvailability$,
    cemetery: infoview.cemeteryAvailability$,
    crematorium: infoview.deathcareAvailability$,
    landfill: infoview.landfillAvailability$,
    electricity: infoview.electricityAvailability$,
    parkingCar: infoview.parkingAvailability$,
    parkingBike: infoview.bikeParkingAvailability$,
    post: infoview.postServiceAvailability$,
};

// Das Binding ist pro Symbol fest (Schlüssel = Symbol-ID), daher bleibt die Hook-Reihenfolge stabil.
const AvailabilityStatusIcon = ({ binding, ...props }: ServiceStatusIconProps & {
    binding: ValueBinding<IndicatorValue>;
}) => {
    const percent = indicatorPercent(useValue(binding));
    return <StatusIcon
        {...props}
        details={[{
            label: props.compactValues ? undefined : props.t("CityMonitor.Availability", "Verfügbarkeit"),
            value: percent.toFixed(0) + " %",
        }]}
        ringColor={availabilityStatusColor(percent, props.thresholds)}
        ringPercent={percent}
    />;
};

const HomelessStatusIcon = (props: ServiceStatusIconProps) => {
    const homelessCount = Math.max(0, Math.round(Number(useValue(infoview.homeless$)) || 0));
    const percent = homelessnessPercent(useValue(infoview.homelessness$));
    const rate = percent.toFixed(1) + " %";

    return <StatusIcon
        {...props}
        details={props.compactValues
            ? [{ value: rate }]
            : [
                { label: props.t("CityMonitor.HomelessRate", "Quote"), value: rate },
                { label: props.t("CityMonitor.HomelessPeople", "Obdachlose"), value: String(homelessCount) },
            ]}
        ringColor={homelessStatusColor(percent, props.thresholds)}
        ringPercent={percent}
    />;
};

const FireStatusIcon = (props: ServiceStatusIconProps) => {
    const percent = indicatorPercent(useValue(infoview.averageFireHazard$));
    return <StatusIcon
        {...props}
        details={[{
            label: props.compactValues ? undefined : props.t("CityMonitor.FireHazard", "Brandgefahr"),
            value: percent.toFixed(0) + " %",
        }]}
        ringColor={fireHazardStatusColor(percent, props.thresholds)}
        ringPercent={percent}
    />;
};

const GarbageProcessingStatusIcon = (props: ServiceStatusIconProps) => {
    const percent = indicatorPercent(useValue(infoview.processingAvailability$));
    return <StatusIcon
        {...props}
        details={[{ label: props.t("CityMonitor.Status", "Status"), value: percent.toFixed(0) + " %" }]}
        ringColor={availabilityStatusColor(percent, props.thresholds)}
        ringPercent={percent}
    />;
};

const PoliceStatusIcon = (props: ServiceStatusIconProps) => {
    const crimePercent = indicatorPercent(useValue(infoview.averageCrimeProbability$));
    const jailPercent = indicatorPercent(useValue(infoview.jailAvailability$));
    const crimePerMonth = useValue(infoview.crimePerMonth$);
    const crime = crimePercent.toFixed(0) + " %";

    return <StatusIcon
        {...props}
        details={props.compactValues
            ? [{ value: crime }]
            : [
                { label: props.t("CityMonitor.CrimeProbability", "Kriminalitätsrisiko"), value: crime },
                { label: props.t("CityMonitor.JailAvailability", "Gefängnis frei"), value: jailPercent.toFixed(0) + " %" },
                // Mit ausführlichen Tooltips stehen die Straftaten bereits in den Detailwerten.
                ...(!props.detailedTooltips ? [{
                    label: props.t("CityMonitor.CrimePerMonth", "Straftaten / Monat"),
                    value: String(Math.max(0, Math.round(Number(crimePerMonth) || 0))),
                }] : []),
            ]}
        ringColor={riskStatusColor(crimePercent, props.thresholds)}
        ringPercent={crimePercent}
    />;
};

const TrafficStatusIcon = (props: ServiceStatusIconProps) => {
    const percent = trafficFlowPercent(useValue(infoview.trafficFlow$));
    return <StatusIcon
        {...props}
        details={[{ value: percent.toFixed(0) + " %" }]}
        ringColor={trafficStatusColor(percent, props.thresholds)}
        ringPercent={percent}
    />;
};

const WaterStatusIcon = (props: ServiceStatusIconProps) => {
    const waterPercent = indicatorPercent(useValue(infoview.waterAvailability$));
    const sewagePercent = indicatorPercent(useValue(infoview.sewageAvailability$));
    const overallPercent = Math.min(waterPercent, sewagePercent);

    return <StatusIcon
        {...props}
        details={props.compactValues
            ? [{ value: overallPercent.toFixed(0) + " %" }]
            : [
                { label: props.t("CityMonitor.Water", "Wasser"), value: waterPercent.toFixed(0) + " %" },
                { label: props.t("CityMonitor.Sewage", "Abwasser"), value: sewagePercent.toFixed(0) + " %" },
            ]}
        ringColor={availabilityStatusColor(overallPercent, props.thresholds)}
        ringPercent={overallPercent}
    />;
};

const TourismStatusIcon = (props: ServiceStatusIconProps) => {
    const touristCount = Math.max(0, Math.round(Number(useValue(infoview.tourismRate$)) || 0));
    return <StatusIcon
        {...props}
        details={[{
            label: props.compactValues ? undefined : props.t("CityMonitor.Tourists", "Touristen"),
            value: String(touristCount),
        }]}
        ringColor={STATUS_INFO}
        trendValue={touristCount}
    />;
};

const AttractivenessStatusIcon = (props: ServiceStatusIconProps) => {
    const percent = indicatorPercent(useValue(infoview.attractiveness$));
    return <StatusIcon
        {...props}
        details={[{ value: percent.toFixed(0) + " %" }]}
        ringColor={availabilityStatusColor(percent, props.thresholds)}
        ringPercent={percent}
    />;
};

const ProfitabilityStatusIcon = (props: ServiceStatusIconProps) => {
    const { lowest, details } = useCompanyProfitability(props.t);
    return <StatusIcon
        {...props}
        details={details}
        ringColor={lowest === undefined ? STATUS_INACTIVE : availabilityStatusColor(lowest, props.thresholds)}
        ringPercent={lowest}
    />;
};

export const ServiceStatusIcon = ({
    service,
    ...options
}: ServiceStatusIconProps & {
    service: ServiceKind;
}) => {
    const props = {
        ...options,
        extraDetails: (options.detailedTooltips || service === "garbageProcessing") && hasDetailedValues(service)
            ? <DetailedServiceValues id={service} t={options.t} detailed={options.detailedTooltips} />
            : undefined,
    };

    const availability = availabilityBindings[service];
    if (availability) {
        return <AvailabilityStatusIcon {...props} binding={availability} />;
    }

    switch (service) {
        case "profitability": return <ProfitabilityStatusIcon {...props} />;
        case "homeless": return <HomelessStatusIcon {...props} />;
        case "fire": return <FireStatusIcon {...props} />;
        case "garbageProcessing": return <GarbageProcessingStatusIcon {...props} />;
        case "police": return <PoliceStatusIcon {...props} />;
        case "traffic": return <TrafficStatusIcon {...props} />;
        case "water": return <WaterStatusIcon {...props} />;
        case "tourism": return <TourismStatusIcon {...props} />;
        case "attractiveness": return <AttractivenessStatusIcon {...props} />;
        default: return null;
    }
};
