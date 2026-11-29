import { useContext } from "react";
import { useValue } from "cs2/api";
import { infoview } from "cs2/bindings";
import styles from "./city-monitor.module.scss";
import { useHoverTooltip } from "./hover-tooltip";
import { ICON_ATTRACTIVENESS, ICON_BICYCLE, ICON_CEMETERY, ICON_ELECTRICITY, ICON_FIRE, ICON_GARBAGE, ICON_HEALTHCARE, ICON_PARKING, ICON_POST, ICON_TOURISM, ICON_TRAFFIC, ICON_WATER, crematoriumIcon, homelessIcon, landfillIcon, policeIcon } from "./monitor-assets";
import { Icon } from "./monitor-icon";
import { ALL_NORMAL_STAT_IDS, Translate } from "./monitor-types";
import { NormalRowContext, NormalRowLayout } from "./normal-row-layout";
import { useCompanyProfitability } from "./service-tooltip";
import { STATUS_INACTIVE, STATUS_INFO, StatusThresholds, availabilityStatusColor, fireHazardStatusColor, homelessStatusColor, homelessnessPercent, indicatorPercent, riskStatusColor, schoolStatusColor, trafficFlowPercent, trafficStatusColor } from "./status";
import { useTrendReport } from "./trend";

export const Row = ({
    icon,
    iconSrc,
    label,
    value,
    color,
    showText,
    emphasizeCash,
}: {
    icon?: string;
    iconSrc?: string;
    label: string;
    value: string;
    color?: string;
    showText: boolean;
    emphasizeCash?: boolean;
}) => (
    <div
        style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "8rem",
            padding: "3rem 0",
        }}
    >
        <span style={{ display: "flex", alignItems: "center", minWidth: 0 }}>
            <Icon path={icon} src={iconSrc} white={false} size={20} emphasizeCash={emphasizeCash} />

            {showText && (
                <span style={{ whiteSpace: "normal", overflowWrap: "anywhere", marginLeft: "8rem" }}>
                    {label}
                </span>
            )}
        </span>

        <span
            style={{
                color: color ?? "#eee",
                fontWeight: "bold",
                flexShrink: 0,
                whiteSpace: "nowrap",
            }}
        >
            {value}
        </span>
    </div>
);

export const EditableNormalStat = ({
    id,
    hidden,
    editMode,
    onToggleVisibility,
    title,
    tooltip,
    trendValue,
    children,
}: {
    id: string;
    hidden: boolean;
    editMode: boolean;
    onToggleVisibility: (id: string) => void;
    title: string;
    tooltip?: React.ReactNode;
    trendValue?: number;
    children: React.ReactNode;
}) => {
    const rowOrder = useContext(NormalRowContext);
    const showTooltip = !!tooltip && !editMode && !rowOrder.enabled;
    const { position: tooltipPosition, ...tooltipEvents } = useHoverTooltip(showTooltip, "side");
    useTrendReport(id, trendValue, !hidden || editMode);
    if (hidden && !editMode) {
        return null;
    }

    return (
        <div
            data-normal-stat={id}
            title={rowOrder.enabled ? rowOrder.hint : editMode ? title : undefined}
            {...tooltipEvents}
            onMouseEnter={event => {
                rowOrder.move(id);
                tooltipEvents.onMouseEnter(event);
            }}
            onMouseDown={(event) => {
                if (rowOrder.enabled && event.button === 0) {
                    event.preventDefault(); event.stopPropagation(); rowOrder.start(id); return;
                }
                if (!editMode || event.button !== 2) {
                    return;
                }

                event.preventDefault();
                event.stopPropagation();
                onToggleVisibility(id);
            }}
            onContextMenu={(event) => {
                event.preventDefault();
                event.stopPropagation();
            }}
            style={{
                position: showTooltip ? "relative" : undefined,
                zIndex: showTooltip && tooltipPosition ? 2 : undefined,
                outline: rowOrder.dragging === id ? "1rem solid #80d5ff" : undefined,
                transform: rowOrder.dragging === id ? "translateX(3rem)" : undefined,
                opacity: editMode && hidden ? 0.45 : 1,
                cursor: rowOrder.enabled ? "move" : editMode ? "context-menu" : undefined,
                borderRadius: "3rem",
                backgroundColor:
                    editMode && hidden
                        ? "rgba(255,255,255,0.05)"
                        : "transparent",
                transition: "opacity 120ms ease, background-color 120ms ease",
            }}
        >
            {children}
            {showTooltip && tooltipPosition && (
                <div role="tooltip" className={`${styles.statTooltipSurface} ${styles.normalDetailTooltip}`} style={tooltipPosition}>{tooltip}</div>
            )}
        </div>
    );
};

export const SchoolRow = ({
    iconSrc,
    label,
    students,
    free,
    showText,
    compactValues,
    thresholds,
}: {
    iconSrc: string;
    label: string;
    students: number;
    free: number;
    showText: boolean;
    compactValues: boolean;
    thresholds: StatusThresholds;
}) => (
    <div
        style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "8rem",
            padding: "3rem 0",
        }}
    >
        <span style={{ display: "flex", alignItems: "center", minWidth: 0 }}>
            <Icon src={iconSrc} white={false} size={20} />

            {showText && (
                <span style={{ whiteSpace: "normal", overflowWrap: "anywhere", marginLeft: "8rem" }}>
                    {label}
                </span>
            )}
        </span>

        <span style={{ whiteSpace: "nowrap", flexShrink: 0 }}>
            {compactValues ? (
                <span style={{ color: schoolStatusColor(free, students, thresholds) }}>
                    {free}
                </span>
            ) : (
                <>
                    {students}{"\u00A0/\u00A0"}
                    <span style={{ color: schoolStatusColor(free, students, thresholds) }}>
                        {students + free}
                    </span>
                </>
            )}
        </span>
    </div>
);


export const HomelessRow = ({
    showText,
    compactValues,
    t,
    thresholds,
}: {
    showText: boolean;
    compactValues: boolean;
    t: Translate;
    thresholds: StatusThresholds;
}) => {
    const homeless = useValue(infoview.homeless$);
    const homelessness = useValue(infoview.homelessness$);
    const homelessCount = Math.max(0, Math.round(Number(homeless) || 0));
    const percent = homelessnessPercent(homelessness);
    useTrendReport("homeless", percent);

    return (
        <Row
            iconSrc={homelessIcon}
            label={t("CityMonitor.Homeless", "Obdachlosigkeit")}
            value={
                compactValues
                    ? percent.toFixed(1) + " %"
                    : percent.toFixed(1) + " % / " + String(homelessCount)
            }
            color={homelessStatusColor(percent, thresholds)}
            showText={showText}
        />
    );
};

interface NormalServiceRowsProps {
    profitabilityIcon: string;
    compactValues: boolean;
    renderTooltip: (id: string) => React.ReactNode;
    showText: boolean;
    t: Translate;
    thresholds: StatusThresholds;
    hiddenStatIds: Set<string>;
    editMode: boolean;
    showSeparator: boolean;
    children: React.ReactNode;
    reorderEnabled: boolean;
    onToggleVisibility: (id: string) => void;
}

// Servicewerte für den normalen Panelmodus
export const NormalServiceRows = ({
    profitabilityIcon,
    compactValues,
    renderTooltip,
    showText,
    t,
    thresholds,
    hiddenStatIds,
    editMode,
    showSeparator,
    children,
    reorderEnabled,
    onToggleVisibility,
}: NormalServiceRowsProps) => {
    const fireHazard = useValue(infoview.averageFireHazard$);
    const healthcare = useValue(infoview.healthcareAvailability$);
    const cemetery = useValue(infoview.cemeteryAvailability$);
    const crematorium = useValue(infoview.deathcareAvailability$);
    const garbageProcessing = useValue(infoview.processingAvailability$);
    const landfill = useValue(infoview.landfillAvailability$);
    const crimeProbability = useValue(infoview.averageCrimeProbability$);
    const trafficFlow = useValue(infoview.trafficFlow$);
    const electricity = useValue(infoview.electricityAvailability$);
    const water = useValue(infoview.waterAvailability$);
    const sewage = useValue(infoview.sewageAvailability$);
    const parkingCar = useValue(infoview.parkingAvailability$);
    const parkingBike = useValue(infoview.bikeParkingAvailability$);
    const post = useValue(infoview.postServiceAvailability$);
    const tourists = useValue(infoview.tourismRate$);
    const attractiveness = useValue(infoview.attractiveness$);

    const firePercent = indicatorPercent(fireHazard);
    const healthcarePercent = indicatorPercent(healthcare);
    const cemeteryPercent = indicatorPercent(cemetery);
    const crematoriumPercent = indicatorPercent(crematorium);
    const garbageProcessingPercent = indicatorPercent(garbageProcessing);
    const landfillPercent = indicatorPercent(landfill);
    const crimePercent = indicatorPercent(crimeProbability);
    const electricityPercent = indicatorPercent(electricity);
    const waterPercent = indicatorPercent(water);
    const sewagePercent = indicatorPercent(sewage);
    const parkingCarPercent = indicatorPercent(parkingCar);
    const parkingBikePercent = indicatorPercent(parkingBike);
    const postPercent = indicatorPercent(post);
    const attractivenessPercent = indicatorPercent(attractiveness);

    const trafficPercent = trafficFlowPercent(trafficFlow);

    const waterSewagePercent = Math.min(waterPercent, sewagePercent);

    const renderStat = (id: string, row: React.ReactNode, trendValue?: number) => {
        const hidden = hiddenStatIds.has(id);
        const action = hidden
            ? t("CityMonitor.ShowStat", "Rechtsklick: Anzeige einblenden")
            : t("CityMonitor.HideStat", "Rechtsklick: Anzeige ausblenden");

        return (
            <EditableNormalStat
                key={id}
                id={id}
                hidden={hidden}
                editMode={editMode}
                onToggleVisibility={onToggleVisibility}
                title={action}
                tooltip={renderTooltip(id)}
                trendValue={trendValue}
            >
                {row}
            </EditableNormalStat>
        );
    };

    const touristCount = Math.max(0, Math.round(Number(tourists) || 0));

    return (
        <NormalRowLayout ids={ALL_NORMAL_STAT_IDS} enabled={reorderEnabled} className={styles.legacyBodyContent}>
            {children}
            {showSeparator && <div data-row-separator="services" style={{height: "1rem", background: "rgba(255,255,255,0.1)", margin: "6rem 0"}} />}

            {renderStat("fire", <Row
                iconSrc={ICON_FIRE}
                label={t("CityMonitor.Fire", "Feuerwehr")}
                value={firePercent.toFixed(0) + " %"}
                color={fireHazardStatusColor(firePercent, thresholds)}
                showText={showText}
            />, firePercent)}
            {renderStat("healthcare", <Row
                iconSrc={ICON_HEALTHCARE}
                label={t("CityMonitor.Healthcare", "Krankenhaus")}
                value={healthcarePercent.toFixed(0) + " %"}
                color={availabilityStatusColor(healthcarePercent, thresholds)}
                showText={showText}
            />, healthcarePercent)}
            {renderStat("cemetery", <Row
                iconSrc={ICON_CEMETERY}
                label={t("CityMonitor.Cemetery", "Friedhof")}
                value={cemeteryPercent.toFixed(0) + " %"}
                color={availabilityStatusColor(cemeteryPercent, thresholds)}
                showText={showText}
            />, cemeteryPercent)}
            {renderStat("crematorium", <Row
                iconSrc={crematoriumIcon}
                label={t("CityMonitor.Crematorium", "Krematorium")}
                value={crematoriumPercent.toFixed(0) + " %"}
                color={availabilityStatusColor(crematoriumPercent, thresholds)}
                showText={showText}
            />, crematoriumPercent)}
            {renderStat("garbageProcessing", <Row
                iconSrc={ICON_GARBAGE}
                label={t("CityMonitor.GarbageProcessing", "Müllverarbeitung")}
                value={garbageProcessingPercent.toFixed(0) + " %"}
                color={availabilityStatusColor(garbageProcessingPercent, thresholds)}
                showText={showText}
            />, garbageProcessingPercent)}
            {renderStat("landfill", <Row
                iconSrc={landfillIcon}
                label={t("CityMonitor.Landfill", "Deponie")}
                value={landfillPercent.toFixed(0) + " %"}
                color={availabilityStatusColor(landfillPercent, thresholds)}
                showText={showText}
            />, landfillPercent)}
            {renderStat("police", <Row
                iconSrc={policeIcon}
                label={t("CityMonitor.Police", "Polizei")}
                value={crimePercent.toFixed(0) + " %"}
                color={riskStatusColor(crimePercent, thresholds)}
                showText={showText}
            />, crimePercent)}
            {renderStat("traffic", <Row
                iconSrc={ICON_TRAFFIC}
                label={t("CityMonitor.TrafficFlow", "Verkehrsfluss")}
                value={trafficPercent.toFixed(0) + " %"}
                color={trafficStatusColor(trafficPercent, thresholds)}
                showText={showText}
            />, trafficPercent)}
            {renderStat("electricity", <Row
                iconSrc={ICON_ELECTRICITY}
                label={t("CityMonitor.Electricity", "Strom")}
                value={electricityPercent.toFixed(0) + " %"}
                color={availabilityStatusColor(electricityPercent, thresholds)}
                showText={showText}
            />, electricityPercent)}
            {renderStat("water", <Row
                iconSrc={ICON_WATER}
                label={t("CityMonitor.WaterSewage", "Wasser / Abwasser")}
                value={
                    compactValues
                        ? waterSewagePercent.toFixed(0) + " %"
                        : waterPercent.toFixed(0) + " / " +
                        sewagePercent.toFixed(0) + " %"
                }
                color={availabilityStatusColor(waterSewagePercent, thresholds)}
                showText={showText}
            />, waterSewagePercent)}
            {renderStat("parkingCar", <Row
                iconSrc={ICON_PARKING}
                label={t("CityMonitor.CarParking", "Parkplätze Auto")}
                value={parkingCarPercent.toFixed(0) + " %"}
                color={availabilityStatusColor(parkingCarPercent, thresholds)}
                showText={showText}
            />, parkingCarPercent)}
            {renderStat("parkingBike", <Row
                iconSrc={ICON_BICYCLE}
                label={t("CityMonitor.BikeParking", "Parkplätze Fahrrad")}
                value={parkingBikePercent.toFixed(0) + " %"}
                color={availabilityStatusColor(parkingBikePercent, thresholds)}
                showText={showText}
            />, parkingBikePercent)}
            {renderStat("post", <Row
                iconSrc={ICON_POST}
                label={t("CityMonitor.Post", "Post")}
                value={postPercent.toFixed(0) + " %"}
                color={availabilityStatusColor(postPercent, thresholds)}
                showText={showText}
            />, postPercent)}
            {renderStat("tourism", <Row
                iconSrc={ICON_TOURISM}
                label={t("CityMonitor.Tourism", "Tourismus")}
                value={String(touristCount)}
                color={STATUS_INFO}
                showText={showText}
            />, touristCount)}
            {renderStat("attractiveness", <Row
                iconSrc={ICON_ATTRACTIVENESS}
                label={t("CityMonitor.Attractiveness", "Stadtattraktivität")}
                value={attractivenessPercent.toFixed(0) + " %"}
                color={availabilityStatusColor(attractivenessPercent, thresholds)}
                showText={showText}
            />, attractivenessPercent)}
            {renderStat("profitability", <NormalProfitabilityRow
                iconSrc={profitabilityIcon}
                showText={showText}
                t={t}
                thresholds={thresholds}
            />)}
        </NormalRowLayout>
    );
};

const NormalProfitabilityRow = ({ iconSrc, showText, t, thresholds }: {
    iconSrc: string;
    showText: boolean;
    t: Translate;
    thresholds: StatusThresholds;
}) => {
    const { lowest } = useCompanyProfitability(t);
    useTrendReport("profitability", lowest);
    return <Row
        iconSrc={iconSrc}
        emphasizeCash
        label={t("CityMonitor.CompanyProfitability", "Unternehmensrentabilität")}
        value={lowest === undefined ? "–" : lowest.toFixed(0) + " %"}
        color={lowest === undefined ? STATUS_INACTIVE : availabilityStatusColor(lowest, thresholds)}
        showText={showText}
    />;
};
