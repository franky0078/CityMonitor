import { createContext, useContext, useState } from "react";
import styles from "./city-monitor.module.scss";
import { type SurfaceAppearance, backdropBlurClass, defaultAppearance } from "./appearance-editor";
import { Icon } from "./monitor-icon";
import { HorizontalTooltipAnchor, IconOrientationMode, TooltipDetail, TooltipPlacement } from "./monitor-types";
import { TooltipDivider, TooltipValueRow } from "./service-tooltip";
import { STATUS_GREEN, STATUS_INACTIVE, STATUS_INFO, STATUS_RED, STATUS_YELLOW, clamp } from "./status";
import { TrendTooltipSection, useTrendReport } from "./trend";

const StatusRing = ({ percent, color, opacity = 1, segmented = false, gaugePercent = percent, critical = false }: { percent: number; color: string; opacity?: number; segmented?: boolean; gaugePercent?: number; critical?: boolean }) => {
    // Use one-percent steps and keep positive values visible; tooltip values stay exact.
    const fill = Number.isFinite(percent)
        ? (percent > 0 ? Math.max(1, Math.round(clamp(percent, 0, 100))) : 0)
        : 0;
    const angle = fill / 100 * Math.PI * 2;
    const x = 20 + 18 * Math.sin(angle);
    const y = 20 - 18 * Math.cos(angle);
    const arc = fill >= 100
        ? "M20 2 A18 18 0 1 1 20 38 A18 18 0 1 1 20 2"
        : `M20 2 A18 18 0 ${fill > 50 ? 1 : 0} 1 ${x.toFixed(4)} ${y.toFixed(4)}`;
    return (
        <svg viewBox="0 0 40 40" aria-hidden="true"
            style={{
                position: "absolute", top: 0, left: 0,
                width: "100%", height: "100%", zIndex: 1, opacity, pointerEvents: "none"
            }}>
            {segmented ? Array.from({ length: 12 }, (_, i) => {
                const start = (i * 30 + 5) * Math.PI / 180;
                const end = (i * 30 + 25) * Math.PI / 180;
                const path = (a: number, b: number) => `M${20 + 18 * Math.sin(a)} ${20 - 18 * Math.cos(a)} A18 18 0 0 1 ${20 + 18 * Math.sin(b)} ${20 - 18 * Math.cos(b)}`;
                const amount = critical ? 1 : clamp(gaugePercent / 100 * 12 - i, 0, 1);
                const segmentColor = critical ? STATUS_RED : color === STATUS_INFO || color === STATUS_INACTIVE ? color
                    : i < 4 ? STATUS_GREEN : i < 8 ? STATUS_YELLOW : STATUS_RED;
                return <g key={i}>
                    <path d={path(start, end)} fill="none" stroke="rgba(12,16,19,0.8)" strokeWidth="3" strokeLinecap="round" />
                    {amount > 0 && <path d={path(start, start + (end - start) * amount)} fill="none" stroke={segmentColor} strokeWidth="3" strokeLinecap="round" />}
                </g>;
            }) : <><circle cx="20" cy="20" r="18" fill="none"
                stroke="rgba(12,16,19,0.8)" strokeWidth="2.5" />
            {fill > 0 && <path d={arc} fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" />}</>}
        </svg>
    );
};

export const ICON_VALUE_WIDTH = 44;
export const ICON_VALUE_GAP = 4;
export const ICON_VALUE_HEIGHT = 18;

export const IconDisplayContext = createContext({
    showRing: true, segmented: false, showValues: false, valuePosition: 0,
    warningOpaque: false, criticalEnlargement: false,
    gaugeProgress: (_id: string, _percent: number): number => 0,
});

export interface StatusIconProps {
    monitorId?: string;
    tooltipOnly?: boolean;
    iconSrc: string;
    label: string;
    details: TooltipDetail[];
    extraDetails?: React.ReactNode;
    ringColor: string;
    ringPercent?: number;
    trendValue?: number;
    iconOpacity: number;
    opaqueOnHover?: boolean;
    foregroundOpacity?: number;
    backgroundDarkening?: number;
    backgroundAppearance?: SurfaceAppearance;
    size: number;
    gapAfter: number;
    barSlot?: { left: number; top: number; width: number; height: number };
    orientation: IconOrientationMode;
    canToggleVisibility?: boolean;
    onToggleVisibility?: () => void;
    visibilityHint?: string;
    canReorder?: boolean;
    reorderActive?: boolean;
    isReordering?: boolean;
    onReorderStart?: () => void;
    onReorderEnter?: () => void;
    onActivate?: () => void;
}

const StatusTooltipContent = ({ monitorId, label, details, extraDetails, ringColor }: Pick<StatusIconProps, "monitorId" | "label" | "details" | "extraDetails" | "ringColor">) => {
    const trendId = ringColor === STATUS_INACTIVE ? undefined : monitorId;
    return <>
        <div style={{
            color: "rgba(255,255,255,0.72)", fontSize: "11rem",
            lineHeight: "14rem", whiteSpace: "nowrap",
        }}>{label}</div>
        <TooltipDivider />

        {details.map((detail, index) => (
            <TooltipValueRow key={index} label={detail.label} summary={!extraDetails}>{detail.value}</TooltipValueRow>
        ))}
        {trendId && <>
            {details.length > 0 && <TooltipDivider />}
            <TrendTooltipSection id={trendId} />
        </>}
        {extraDetails && <>
            {(details.length > 0 || !!trendId) && <TooltipDivider />}
            {extraDetails}
        </>}
    </>;
};

export const StatusIcon = (props: StatusIconProps) =>
    props.tooltipOnly ? <StatusTooltipContent {...props} /> : <StatusIconVisual {...props} />;

// Statussymbol mit Tooltip und Bearbeitungsfunktionen
const StatusIconVisual = ({
    monitorId = "",
    iconSrc,
    label,
    details,
    extraDetails,
    ringColor,
    ringPercent = 0,
    trendValue,
    iconOpacity,
    opaqueOnHover = false,
    foregroundOpacity = 1,
    backgroundDarkening = 15,
    backgroundAppearance = defaultAppearance.window,
    size,
    gapAfter,
    barSlot,
    orientation,
    canToggleVisibility = false,
    onToggleVisibility,
    visibilityHint,
    canReorder = false,
    reorderActive = false,
    isReordering = false,
    onReorderStart,
    onReorderEnter,
    onActivate,
}: StatusIconProps) => {
    const display = useContext(IconDisplayContext);
    // Sichtbare Symbole melden ihren Wert an den C#-Verlauf (eigene C#-Werte ausgenommen).
    useTrendReport(monitorId, trendValue ?? (ringColor === STATUS_INACTIVE ? undefined : ringPercent));
    const [hovered, setHovered] = useState(false);
    const [pointerOver, setPointerOver] = useState(false);
    const [tooltipSide, setTooltipSide] =
        useState<TooltipPlacement>(
            orientation === "horizontal" ? "bottom" : "right"
        );
    const [horizontalTooltipAnchor, setHorizontalTooltipAnchor] =
        useState<HorizontalTooltipAnchor>("center");

    // Fade each visual layer once; keep the shared container fully opaque.
    const tintOpacity = 1 - clamp(backgroundAppearance.transparency, 0, 100) / 100;
    const alertOpaque = display.warningOpaque && (ringColor === STATUS_RED ||
        (ringColor === STATUS_YELLOW && display.gaugeProgress(monitorId, ringPercent) >= 50));
    const layerOpacity = alertOpaque || (opaqueOnHover && pointerOver) ? 1 : clamp(iconOpacity, 0, 1);
    const symbolOpacity = layerOpacity * clamp(foregroundOpacity, 0, 1);
    const warning = ringColor === STATUS_RED;
    const criticalScale = display.criticalEnlargement && ringColor === STATUS_RED ? 1.25 : 1;
    const reservedSize = Math.ceil(size * criticalScale);
    // Keep vertical columns aligned; along the bar only enlarged icons need extra space.
    const reservedWidth = orientation === "vertical" && display.criticalEnlargement ? Math.ceil(size * 1.25) : reservedSize;
    const cellWidth = barSlot?.width ?? (display.showValues ? (display.valuePosition === 0 ? Math.max(reservedWidth, ICON_VALUE_WIDTH)
        : reservedWidth + ICON_VALUE_WIDTH + ICON_VALUE_GAP) : reservedWidth);
    const cellHeight = barSlot?.height ?? (reservedSize + (display.showValues && display.valuePosition === 0 ? ICON_VALUE_HEIGHT : 0));
    const visibleValue = monitorId === "tourism" ? (details[0]?.value ?? "–")
        : ringColor === STATUS_INACTIVE ? "–" : `${ringPercent.toFixed(1).replace(/\.0$/, "")} %`;
    const contentSize = Math.max(14, size);
    const glyphSize = Math.max(12, Math.min(size - 8, Math.round(size * 0.76)));
    const tooltipOffset = (orientation === "horizontal" ? cellHeight : cellWidth) + 6;

    // Mindestens so breit wie die Verlaufskurve (150rem + Innenabstand).
    const tooltipMinWidth = extraDetails ? 190 : monitorId && ringColor !== STATUS_INACTIVE ? 170 : details.length > 1 ? 160 : 118;

    const horizontalAnchorStyle: React.CSSProperties =
        horizontalTooltipAnchor === "left"
            ? { left: 0 }
            : horizontalTooltipAnchor === "right"
                ? { right: 0 }
                : {
                    left: "50%",
                    transform: "translateX(-50%)",
                };

    const tooltipPositionStyle: React.CSSProperties =
        tooltipSide === "right"
            ? {
                top: "50%",
                left: tooltipOffset + "rem",
                transform: "translateY(-50%)",
            }
            : tooltipSide === "left"
                ? {
                    top: "50%",
                    right: tooltipOffset + "rem",
                    transform: "translateY(-50%)",
                }
                : tooltipSide === "bottom"
                    ? {
                        top: tooltipOffset + "rem",
                        ...horizontalAnchorStyle,
                    }
                    : {
                        bottom: tooltipOffset + "rem",
                        ...horizontalAnchorStyle,
                    };

    return (
        <div
            style={{
                position: barSlot ? "absolute" : "relative",
                left: barSlot ? barSlot.left + "rem" : undefined,
                top: barSlot ? barSlot.top + "rem" : undefined,
                width: cellWidth + "rem",
                height: cellHeight + "rem",
                flexDirection: display.valuePosition === 0 ? "column" : "row",
                marginBottom:
                    orientation === "vertical"
                        ? gapAfter + "rem"
                        : 0,
                marginRight:
                    orientation === "horizontal"
                        ? gapAfter + "rem"
                        : 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                cursor: canReorder
                    ? "move"
                    : onActivate
                        ? "pointer"
                        : undefined,
            }}
            onClick={(e) => {
                if (!onActivate || reorderActive || isReordering) {
                    return;
                }

                e.preventDefault();
                e.stopPropagation();
                setHovered(false);
                onActivate();
            }}
            onMouseEnter={(e) => {
                setPointerOver(true);
                if (reorderActive) {
                    setHovered(false);
                    if (!isReordering && onReorderEnter) {
                        onReorderEnter();
                    }
                    return;
                }
                const rect = e.currentTarget.getBoundingClientRect();
                const viewportWidth =
                    document.documentElement?.clientWidth ||
                    window.innerWidth ||
                    0;
                const viewportHeight =
                    document.documentElement?.clientHeight ||
                    window.innerHeight ||
                    0;

                if (orientation === "horizontal") {
                    if (viewportHeight > 0) {
                        const spaceTop = rect.top;
                        const spaceBottom =
                            viewportHeight - rect.bottom;

                        setTooltipSide(
                            spaceTop > spaceBottom
                                ? "top"
                                : "bottom"
                        );
                    }

                    if (viewportWidth > 0) {
                        const centerX =
                            rect.left + rect.width / 2;

                        if (centerX < viewportWidth * 0.25) {
                            setHorizontalTooltipAnchor("left");
                        } else if (
                            centerX > viewportWidth * 0.75
                        ) {
                            setHorizontalTooltipAnchor("right");
                        } else {
                            setHorizontalTooltipAnchor("center");
                        }
                    }
                } else if (viewportWidth > 0) {
                    const spaceLeft = rect.left;
                    const spaceRight =
                        viewportWidth - rect.right;

                    setTooltipSide(
                        spaceLeft > spaceRight
                            ? "left"
                            : "right"
                    );
                }

                setHovered(true);
            }}
            onMouseLeave={() => {
                setPointerOver(false);
                setHovered(false);
            }}
            onMouseDown={(e) => {
                if (e.button === 0 && canReorder && onReorderStart) {
                    e.preventDefault();
                    e.stopPropagation();
                    setHovered(false);
                    onReorderStart();
                    return;
                }

                if (e.button === 2) {
                    e.preventDefault();
                    e.stopPropagation();

                    if (
                        canToggleVisibility &&
                        onToggleVisibility
                    ) {
                        onToggleVisibility();
                    }
                }
            }}
            onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
            }}
        >
            {display.showValues && display.valuePosition === 1 && <span style={{ width: `${ICON_VALUE_WIDTH}rem`, marginRight: `${ICON_VALUE_GAP}rem`,
                display: "flex", justifyContent: "flex-end", alignItems: "center",
                textAlign: "right", fontSize: "13rem", fontWeight: "bold", lineHeight: "18rem", whiteSpace: "nowrap",
                color: ringColor === STATUS_INACTIVE ? "#eee" : ringColor, opacity: foregroundOpacity,
                flexShrink: 0, position: "relative", zIndex: 2, pointerEvents: "none" }}>{visibleValue}</span>}
            <div
                style={{
                    width: contentSize + "rem",
                    height: contentSize + "rem",
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    position: "relative",
                    transform: isReordering
                        ? "scale(1.10)"
                        : `scale(${criticalScale})`,
                    flexShrink: 0,
                    margin: `${(reservedSize - size) / 2}rem ${(reservedWidth - size) / 2}rem`,
                    transition: "transform 100ms ease",
                }}
            >
                <div aria-hidden="true"
                    className={`${styles.iconSurface} ${backdropBlurClass(backgroundAppearance.blur)}`}
                    style={{
                        position: "absolute",
                        width: "100%",
                        height: "100%",
                        opacity: layerOpacity,
                        backgroundColor: `rgba(${backgroundAppearance.red},${backgroundAppearance.green},${backgroundAppearance.blue},${0.93 * tintOpacity})`,
                        boxShadow: "0 2rem 6rem rgba(0,0,0,0.3)",
                        pointerEvents: "none",
                    }}>
                    <div aria-hidden="true"
                        className={styles.iconBackdrop}
                        style={{
                            backgroundColor: hovered
                                ? `rgba(58,92,115,${0.25 * tintOpacity})`
                                : "transparent"
                        }}>
                        <div className={styles.iconShade}
                            style={{ backgroundColor: `rgba(0,0,0,${clamp(backgroundDarkening, 0, 100) / 100})` }} />
                        {warning && <div className={styles.iconShade}
                            style={{ backgroundColor: "rgba(110,20,20,0.8)" }} />}
                    </div>
                </div>
                {display.showRing && <StatusRing percent={ringPercent} color={ringColor} opacity={symbolOpacity} segmented={display.segmented || warning} critical={warning} gaugePercent={display.gaugeProgress(monitorId, ringPercent)} />}
                <div
                    style={{
                        position: "relative",
                        zIndex: 2,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                    }}
                >
                    <Icon src={iconSrc} size={glyphSize} opacity={symbolOpacity} emphasizeCash={monitorId === "profitability"} />
                </div>
            </div>

            {display.showValues && display.valuePosition !== 1 && <span style={{
                width: display.valuePosition === 0 ? undefined : `${ICON_VALUE_WIDTH}rem`, marginLeft: display.valuePosition === 0 ? 0 : `${ICON_VALUE_GAP}rem`,
                display: "flex", justifyContent: display.valuePosition === 0 ? "center" : "flex-start", alignItems: "center",
                textAlign: display.valuePosition === 0 ? "center" : "left", fontSize: "13rem", fontWeight: "bold",
                lineHeight: "18rem", whiteSpace: "nowrap", color: ringColor === STATUS_INACTIVE ? "#eee" : ringColor,
                opacity: foregroundOpacity, flexShrink: 0, position: "relative", zIndex: 2, pointerEvents: "none" }}>{visibleValue}</span>}


            {isReordering && (
                <div
                    style={{
                        position: "absolute",
                        inset: "1rem",
                        borderRadius: "50%",
                        border:
                            "2rem solid rgba(235,248,255,0.96)",
                        backgroundColor:
                            "rgba(70, 175, 255, 0.14)",
                        boxShadow:
                            "0 0 5rem rgba(255,255,255,0.85), " +
                            "0 0 11rem rgba(70,175,255,0.95), " +
                            "inset 0 0 7rem rgba(180,225,255,0.22)",
                        pointerEvents: "none",
                        zIndex: 5,
                    }}
                />
            )}

            {hovered && !reorderActive && (
                <div
                    className={styles.statTooltipSurface}
                    style={{
                        position: "absolute",
                        ...tooltipPositionStyle,
                        minWidth: tooltipMinWidth + "rem",
                        maxWidth: extraDetails ? "340rem" : undefined,
                        padding: "6rem 9rem",
                        borderRadius: "6rem",
                        border: "1rem solid rgba(255,255,255,0.12)",
                        color: "#fff",
                        pointerEvents: "none",
                        boxShadow: "0 4rem 12rem rgba(0,0,0,0.40)",
                        zIndex: 20,
                    }}
                >
                    <StatusTooltipContent monitorId={monitorId} label={label} details={details} extraDetails={extraDetails} ringColor={ringColor} />

                    {canToggleVisibility && visibilityHint && (
                        <div
                            style={{
                                marginTop: "5rem",
                                paddingTop: "4rem",
                                borderTop:
                                    "1rem solid rgba(255,255,255,0.10)",
                                color: "rgba(255,255,255,0.50)",
                                fontSize: "10rem",
                                whiteSpace: "nowrap",
                            }}
                        >
                            {visibilityHint}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
