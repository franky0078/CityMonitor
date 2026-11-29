import { bindValue, trigger, useValue } from "cs2/api";
import { useLocalization } from "cs2/l10n";
import { useEffect } from "react";
import { TooltipValueRow } from "./service-tooltip";

// Der Verlauf liegt im C#-Ringpuffer; das Frontend liest ihn nur im geöffneten Tooltip.
interface TrendSeries {
    id: string;
    values: number[];
}

interface TrendHistory {
    capacity: number;
    series: TrendSeries[];
}

const trendHistory$ = bindValue<TrendHistory>("cityMonitor", "trendHistory");
const trendEpoch$ = bindValue<number>("cityMonitor", "trendEpoch", 0);

const DEFAULT_CAPACITY = 30;

// Diese Werte zeichnet das C#-System selbst auf.
const BACKEND_IDS = new Set(["unemployment", "unemployed", "jobs", "elementary", "highschool", "college", "university"]);

// Bei diesen Kennzahlen ist ein steigender Wert schlecht.
const LOWER_IS_BETTER = new Set(["unemployment", "homeless", "fire", "police"]);
// Reine Information ohne gut/schlecht.
const NEUTRAL_IDS = new Set(["tourism"]);
// Zählwerte statt Prozentwerte.
const COUNT_IDS = new Set(["tourism"]);

const COLOR_BETTER = "#7CFC00";
const COLOR_WORSE = "#FF5A5A";
const COLOR_STABLE = "#b8b8b8";
const COLOR_NEUTRAL = "#4DA3FF";
const LINE_COLOR = "#80d5ff";
const reporterCounts = new Map<string, number>();

export function useTrendReport(id: string | undefined, value: number | undefined, enabled = true) {
    const epoch = useValue(trendEpoch$);
    const active = enabled && !!id && !BACKEND_IDS.has(id) &&
        typeof value === "number" && Number.isFinite(value);
    // Gerundet, damit kleine Schwankungen keine Trigger-Flut auslösen.
    const rounded = active ? Math.round((value as number) * 10) / 10 : 0;

    useEffect(() => {
        if (!active || !id) return;
        reporterCounts.set(id, (reporterCounts.get(id) ?? 0) + 1);
        return () => {
            const remaining = (reporterCounts.get(id) ?? 1) - 1;
            if (remaining > 0) {
                reporterCounts.set(id, remaining);
                return;
            }
            reporterCounts.delete(id);
            trigger("cityMonitor", "trendStop", id);
        };
    }, [active, id]);

    useEffect(() => {
        if (active && id) trigger("cityMonitor", "trendSample", id, rounded);
    }, [active, id, rounded, epoch]);
}

type TrendDirection = "up" | "down" | "flat";

interface TrendInfo {
    direction: TrendDirection;
    change: number;
    min: number;
    max: number;
}

const analyzeTrend = (values: number[]): TrendInfo | undefined => {
    const n = values.length;
    if (n < 2) return undefined;

    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    let min = values[0], max = values[0];
    values.forEach((y, x) => {
        sumX += x; sumY += y; sumXY += x * y; sumXX += x * x;
        min = Math.min(min, y);
        max = Math.max(max, y);
    });

    const denominator = n * sumXX - sumX * sumX;
    const slope = denominator !== 0 ? (n * sumXY - sumX * sumY) / denominator : 0;
    const change = slope * (n - 1);
    const mean = sumY / n;
    // Totzone: mindestens 0,1 Punkte bzw. 2 % des Mittelwerts.
    const threshold = Math.max(0.1, Math.abs(mean) * 0.02);
    const direction: TrendDirection = change > threshold ? "up" : change < -threshold ? "down" : "flat";

    return { direction, change, min, max };
};

const trendColor = (id: string, direction: TrendDirection) => {
    if (direction === "flat") return COLOR_STABLE;
    if (NEUTRAL_IDS.has(id)) return COLOR_NEUTRAL;
    const rising = direction === "up";
    return rising !== LOWER_IS_BETTER.has(id) ? COLOR_BETTER : COLOR_WORSE;
};

const formatValue = (id: string, value: number, signed = false) => {
    const count = COUNT_IDS.has(id);
    const text = count ? String(Math.round(value)) : value.toFixed(1);
    const prefix = signed && value > 0 && text !== "0" && text !== "0.0" ? "+" : "";
    return prefix + text + (count ? "" : " %");
};

// Pfeil als SVG-Pfad statt Unicode-Zeichen, damit er unabhängig von der Schrift erscheint.
const TrendArrow = ({ direction, color }: { direction: TrendDirection; color: string }) => {
    const rotation = direction === "up" ? -45 : direction === "down" ? 45 : 0;
    return (
        <svg viewBox="0 0 12 12" aria-hidden="true"
            style={{ width: "11rem", height: "11rem", marginRight: "4rem", flexShrink: 0, transform: `rotate(${rotation}deg)` }}>
            <path d="M1.5 6 L9.5 6 M6.5 2.8 L9.8 6 L6.5 9.2" fill="none" stroke={color}
                strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
};

const SPARK_WIDTH = 150;
const SPARK_HEIGHT = 30;
const SPARK_PAD = 3;

const Sparkline = ({ id, values, capacity, info }: {
    id: string; values: number[]; capacity: number; info: TrendInfo;
}) => {
    const slots = Math.max(2, capacity);
    const offset = Math.max(0, slots - values.length);
    const minSpan = COUNT_IDS.has(id) ? Math.max(1, Math.abs(info.max) * 0.05) : 2;
    const span = Math.max(info.max - info.min, minSpan);
    const low = (info.max + info.min) / 2 - span / 2;

    const toX = (index: number) => (index + offset) / (slots - 1) * SPARK_WIDTH;
    const toY = (value: number) =>
        SPARK_PAD + (1 - (value - low) / span) * (SPARK_HEIGHT - SPARK_PAD * 2);

    const line = values
        .map((value, index) => `${index === 0 ? "M" : "L"}${toX(index).toFixed(2)} ${toY(value).toFixed(2)}`)
        .join(" ");
    const lastX = toX(values.length - 1);
    const lastY = toY(values[values.length - 1]);

    return (
        <svg viewBox={`0 0 ${SPARK_WIDTH} ${SPARK_HEIGHT}`} aria-hidden="true"
            style={{ display: "block", width: SPARK_WIDTH + "rem", height: SPARK_HEIGHT + "rem", marginTop: "3rem" }}>
            <path d={`M0 ${SPARK_HEIGHT - 0.5} L${SPARK_WIDTH} ${SPARK_HEIGHT - 0.5}`}
                fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
            <path d={line} fill="none" stroke={LINE_COLOR} strokeWidth="1.6"
                strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={lastX.toFixed(2)} cy={lastY.toFixed(2)} r="2.2" fill={LINE_COLOR} />
        </svg>
    );
};

/** Trendzeile mit Pfeil sowie Mini-Verlauf für den Tooltip einer Kennzahl. */
export const TrendTooltipSection = ({ id }: { id: string }) => {
    const { translate } = useLocalization();
    const t = (key: string, fallback: string) => translate(key, fallback) ?? fallback;
    const history = useValue(trendHistory$);

    const historyId = id === "unemployed" ? "unemployment" : id;
    const series = Array.isArray(history?.series)
        ? history.series.find(entry => entry?.id === historyId)
        : undefined;
    const values = Array.isArray(series?.values)
        ? series!.values.map(Number).filter(Number.isFinite)
        : [];
    const capacity = history?.capacity > 0 ? history.capacity : DEFAULT_CAPACITY;
    const info = analyzeTrend(values);

    if (!info) {
        return (
            <div style={{ color: "rgba(255,255,255,0.50)", fontSize: "10rem", lineHeight: "14rem", whiteSpace: "nowrap" }}>
                {t("CityMonitor.TrendCollecting", "Verlauf wird aufgezeichnet …")}
            </div>
        );
    }

    const color = trendColor(historyId, info.direction);
    const directionLabel = info.direction === "up"
        ? t("CityMonitor.TrendRising", "steigend")
        : info.direction === "down"
            ? t("CityMonitor.TrendFalling", "fallend")
            : t("CityMonitor.TrendStable", "stabil");

    return (
        <>
            <TooltipValueRow label={t("CityMonitor.Trend", "Trend")}>
                <span style={{ display: "flex", alignItems: "center", color }}>
                    <TrendArrow direction={info.direction} color={color} />
                    {directionLabel}
                    {info.direction !== "flat" && <span style={{ marginLeft: "5rem" }}>
                        ({formatValue(historyId, info.change, true)})
                    </span>}
                </span>
            </TooltipValueRow>
            <Sparkline id={historyId} values={values} capacity={capacity} info={info} />
            <div style={{
                display: "flex", justifyContent: "space-between", width: SPARK_WIDTH + "rem",
                color: "rgba(255,255,255,0.50)", fontSize: "10rem", lineHeight: "13rem", whiteSpace: "nowrap",
            }}>
                <span>{t("CityMonitor.TrendSamples", "Messungen") + ": " + values.length + " / " + capacity}</span>
                <span>{formatValue(historyId, info.min)} – {formatValue(historyId, info.max)}</span>
            </div>
        </>
    );
};
