import { useState, useRef, useCallback, useEffect, createContext, useContext } from "react";
import { VisualOptions, setVisualOption } from "./visual-options";
import styles from "./city-monitor.module.scss";
import { DetailedServiceValues, hasDetailedValues } from "./service-tooltip";
import { AppearanceEditor, AppearanceBackdrop, defaultAppearance, normalizeAppearance, type WindowAppearance } from "./appearance-editor";
import { trigger, useValue } from "cs2/api";
import { Portal } from "cs2/ui";
import { useLocalization } from "cs2/l10n";
import { infoview } from "cs2/bindings";
import { DRAG_HANDLE_SIZE, DragHandle } from "./drag-handle";
import { buildIconItems } from "./icon-items";
import { parseHiddenIconIds, parseHiddenNormalStatIds, parseIconOrder } from "./icon-order";
import { findInfoviewForIcon as findInfoview } from "./infoview-lookup";
import { OPTIONS_TOGGLE_EVENT, PANEL_TOGGLE_EVENT, publishPanelVisibility } from "./launcher";
import { ICON_PROFITABILITY, alos, edu1, edu2, edu3, edu4, stat, work } from "./monitor-assets";
import { ALL_ICON_IDS, IconOrientationMode, NORMAL_SERVICE_IDS } from "./monitor-types";
import { EditableNormalStat, HomelessRow, NormalServiceRows, Row, SchoolRow } from "./normal-rows";
import { ServiceStatusIcon } from "./service-icons";
import { STATUS_INACTIVE, STATUS_INFO, clamp, thresholdGaugeProgress, useStatusThresholds, openJobsStatusColor, unemploymentStatusColor } from "./status";
import { ICON_VALUE_GAP, ICON_VALUE_HEIGHT, ICON_VALUE_WIDTH, IconDisplayContext, StatusIcon, StatusIconProps } from "./status-icon";
import { allIconsOpaqueOnHover$, compactValues$, criticalEnlargement$, data$, detailedTooltips$, hiddenIcons$, hiddenNormalStats$, iconBackgroundDarkening$, iconBackgroundTransparency$, iconBarBackground$, iconBarBlue$, iconBarBlur$, iconBarBlurStrength$, iconBarGreen$, iconBarLines$, iconBarRed$, iconBarTransparency$, iconGap$, iconOnlyMode$, iconOpaqueOnHover$, iconOrder$, iconOrientation$, iconPositionLocked$, iconSize$, iconValuePosition$, iconVisibilityEditMode$, layoutRevision$, normalRowReorder$, segmentedStatusRing$, showIconValues$, showLabels$, showPanel$, showStatusRing$, uiState$, warningOpaque$ } from "./monitor-bindings";
import { IconItem } from "./icon-items";

// The same native tool-options theme used by Enhanced Graphics and Textures.
// Launcher-Button bleibt für index.tsx über dieses Modul erreichbar.
export { CityMonitorLauncher } from "./launcher";

export const CityMonitorPanelTheme = createContext("");

// Hauptkomponente und persistenter UI-Zustand
export const CityMonitorComponent = () => {
    const gamePanelClass = useContext(CityMonitorPanelTheme);
    const localization = useLocalization();
    const t = (id: string, fallback: string) =>
        localization.translate(id, fallback) ?? fallback;

    const data = useValue(data$);
    const showStatusRing = useValue(showStatusRing$);
    const segmentedStatusRing = useValue(segmentedStatusRing$);
    const showIconValues = useValue(showIconValues$);
    const iconValuePosition = useValue(iconValuePosition$);
    const iconBarBackground = useValue(iconBarBackground$);
    const iconBarBlur = useValue(iconBarBlur$);
    const iconBarBlurStrength = useValue(iconBarBlurStrength$);
    const iconBarRed = useValue(iconBarRed$);
    const iconBarGreen = useValue(iconBarGreen$);
    const iconBarBlue = useValue(iconBarBlue$);
    const iconBarTransparency = useValue(iconBarTransparency$);
    const warningOpaque = useValue(warningOpaque$);
    const criticalEnlargement = useValue(criticalEnlargement$);
    const normalRowReorder = useValue(normalRowReorder$);

    const savedRaw = useValue(uiState$);
    const layoutRevision = useValue(layoutRevision$);
    const initialLayoutRevision = useRef(layoutRevision);
    const layoutReady = layoutRevision > initialLayoutRevision.current;
    const [layoutRestored, setLayoutRestored] = useState(false);

    useEffect(() => {
        trigger("cityMonitor", "refreshUiSettings");
    }, []);

    const showPanelSetting = useValue(showPanel$);
    const compactValues = useValue(compactValues$);
    const detailedTooltips = useValue(detailedTooltips$);
    const compactTooltipValues = compactValues && !detailedTooltips;
    const showText = useValue(showLabels$);
    const iconOnlyMode = useValue(iconOnlyMode$);
    const iconOrientationSetting = useValue(iconOrientation$);
    const iconBarLines = useValue(iconBarLines$);
    const iconPositionLocked = useValue(iconPositionLocked$);
    const iconVisibilityEditMode = useValue(iconVisibilityEditMode$);
    const iconBackgroundTransparency = useValue(iconBackgroundTransparency$);
    const iconOpaqueOnHover = useValue(iconOpaqueOnHover$);
    const allIconsOpaqueOnHover = useValue(allIconsOpaqueOnHover$);
    const [iconBarHovered, setIconBarHovered] = useState(false);
    const iconBackgroundDarkening = useValue(iconBackgroundDarkening$);
    const iconSizeSetting = useValue(iconSize$);
    const iconGapSetting = useValue(iconGap$);
    const hiddenIconsRaw = useValue(hiddenIcons$);
    const hiddenNormalStatsRaw = useValue(hiddenNormalStats$);
    const iconOrderRaw = useValue(iconOrder$);
    const thresholds = useStatusThresholds();
    const availableInfoviews = useValue(infoview.infoviews$);
    const activeInfoview = useValue(infoview.activeInfoview$);

    const gaugeProgress = (id: string, percent: number) =>
        thresholdGaugeProgress(thresholds, id, percent);

    const [hiddenIconIds, setHiddenIconIds] =
        useState<Set<string>>(new Set());

    useEffect(() => {
        setHiddenIconIds(parseHiddenIconIds(hiddenIconsRaw));
    }, [hiddenIconsRaw]);

    const [hiddenNormalStatIds, setHiddenNormalStatIds] =
        useState<Set<string>>(new Set());

    useEffect(() => {
        setHiddenNormalStatIds(parseHiddenNormalStatIds(hiddenNormalStatsRaw));
    }, [hiddenNormalStatsRaw]);

    const [iconOrderIds, setIconOrderIds] =
        useState<string[]>([...ALL_ICON_IDS]);
    const iconOrderRef = useRef<string[]>([...ALL_ICON_IDS]);

    useEffect(() => {
        const next = parseIconOrder(iconOrderRaw);
        iconOrderRef.current = next;
        setIconOrderIds(next);
    }, [iconOrderRaw]);

    const [reorderingIconId, setReorderingIconId] =
        useState<string | null>(null);

    const iconSize = clamp(iconSizeSetting ?? 30, 22, 50);
    const iconGap = clamp(iconGapSetting ?? 5, 0, 20);
    const iconOrientation: IconOrientationMode =
        iconOrientationSetting === 0
            ? "vertical"
            : "horizontal";

    const displayedIconIdCount = iconVisibilityEditMode
        ? ALL_ICON_IDS.length
        : ALL_ICON_IDS.filter(
            (id) => !hiddenIconIds.has(id)
        ).length;

    const iconBarPadding = 8;
    const iconReservedSize = criticalEnlargement ? Math.ceil(iconSize * 1.25) : iconSize;
    const iconCellWidth = showIconValues ? (iconValuePosition === 0 ? Math.max(iconReservedSize, ICON_VALUE_WIDTH) : iconReservedSize + ICON_VALUE_WIDTH + ICON_VALUE_GAP) : iconReservedSize;
    const iconCellHeight = iconReservedSize + (showIconValues && iconValuePosition === 0 ? ICON_VALUE_HEIGHT : 0);
    const horizontalIconBar = iconOrientation === "horizontal";
    const iconLineCount = Math.max(1, Math.min(iconBarLines ?? 1, displayedIconIdCount));
    const multiLineIconBar = iconLineCount > 1;
    const longestIconLine = Math.ceil(displayedIconIdCount / iconLineCount);
    const iconBarLengthRem =
        longestIconLine > 0
            ? longestIconLine * (horizontalIconBar ? iconCellWidth : iconCellHeight) +
            (longestIconLine - 1) * iconGap
            : 0;
    const iconBarCrossSizeRem = iconLineCount * (horizontalIconBar ? iconCellHeight : iconCellWidth) +
        (iconLineCount - 1) * iconGap;

    // Keep the handle outside the icon layout so locking cannot move the icons.
    const dragHandleGap = 4;
    const dragHandleOffset = iconBarPadding - DRAG_HANDLE_SIZE - dragHandleGap;

    const iconOpacity =
        1 - clamp(iconBackgroundTransparency ?? 40, 0, 100) / 100;

    const [pos, setPos] = useState({ x: 50, y: 100 });
    const posRef = useRef(pos);

    useEffect(() => {
        posRef.current = pos;
    }, [pos]);

    const [appearance, setAppearance] = useState<WindowAppearance>(defaultAppearance);
    const appearanceRef = useRef(appearance);
    const [appearanceOpen, setAppearanceOpen] = useState(false);
    const [visualOptionsOpen, setVisualOptionsOpen] = useState(false);
    const appearanceTarget = iconOnlyMode ? "bar" : "normal";
    useEffect(() => {
        const toggle = () => { setVisualOptionsOpen(value => !value); setAppearanceOpen(false); };
        window.addEventListener(OPTIONS_TOGGLE_EVENT, toggle);
        return () => window.removeEventListener(OPTIONS_TOGGLE_EVENT, toggle);
    }, []);
    const barAppearance: WindowAppearance = {
        window: { red: iconBarRed, green: iconBarGreen, blue: iconBarBlue, transparency: iconBarTransparency, blur: iconBarBlur ? iconBarBlurStrength : 0 },
        header: appearance.window, editorPosition: appearance.editorPosition,
    };
    const updateBarAppearance = (next: WindowAppearance) => {
        const keys = {red: "IconBarRed", green: "IconBarGreen", blue: "IconBarBlue", transparency: "IconBarTransparency", blur: "IconBarBlurStrength"} as const;
        for (const key of Object.keys(keys) as (keyof typeof keys)[]) {
            if (next.window[key] !== barAppearance.window[key]) {
                setVisualOption(keys[key], next.window[key]);
                if (key === "blur") setVisualOption("IconBarBlur", next.window.blur > 0 ? 1 : 0);
            }
        }
        if (JSON.stringify(next.header) !== JSON.stringify(appearance.window) || JSON.stringify(next.editorPosition) !== JSON.stringify(appearance.editorPosition))
            updateAppearance({ ...appearance, window: next.header, editorPosition: next.editorPosition });
    };
    const appearanceSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const saveAppearanceRef = useRef<() => void>(() => { });
    useEffect(() => () => {
        if (appearanceSaveTimer.current !== null) {
            clearTimeout(appearanceSaveTimer.current);
            saveAppearanceRef.current();
        }
    }, []);
    const updateAppearance = (next: WindowAppearance) => {
        const normalized = normalizeAppearance(next);
        appearanceRef.current = normalized;
        setAppearance(normalized);
        if (appearanceSaveTimer.current !== null) clearTimeout(appearanceSaveTimer.current);
        appearanceSaveTimer.current = setTimeout(() => {
            appearanceSaveTimer.current = null;
            saveAppearanceRef.current();
        }, 250);
    };

    const [minimized, setMinimized] = useState(false);
    const [visible, setVisible] = useState(true);
    const [dragging, setDragging] = useState(false);

    useEffect(() => {
        setIconBarHovered(false);
    }, [iconOnlyMode, showPanelSetting, visible, minimized]);

    const panelRef = useRef<HTMLDivElement>(null);
    const dragRef = useRef({
        startMx: 0,
        startMy: 0,
        startX: 0,
        startY: 0,
        pxPerRem: 1,
    });

    const [userWidth, setUserWidth] = useState<number | null>(null);
    const [resizing, setResizing] = useState(false);
    const [resizeHover, setResizeHover] = useState<"l" | "r" | null>(null);

    const resizeRef = useRef<{
        startMx: number;
        startWidth: number;
        startX: number;
        pxPerRem: number;
        side: "l" | "r";
    }>({
        startMx: 0,
        startWidth: 0,
        startX: 0,
        pxPerRem: 1,
        side: "r",
    });

    const DEFAULT_W = showText
        ? 240
        : compactValues
            ? 76
            : 102;

    const MIN_W = showText
        ? 228
        : compactValues
            ? 72
            : 96;

    const widthRem = iconOnlyMode
        ? iconBarPadding * 2 + (horizontalIconBar
            ? Math.max(iconCellWidth, iconBarLengthRem)
            : iconBarCrossSizeRem)
        : minimized
            ? 80
            : clamp(userWidth ?? DEFAULT_W, MIN_W, 400);
    const iconBarHeightRem = iconBarPadding * 2 + (horizontalIconBar
        ? iconBarCrossSizeRem
        : Math.max(iconBarLengthRem, DRAG_HANDLE_SIZE));
    const useNaturalIconBarWidth = horizontalIconBar && !multiLineIconBar && displayedIconIdCount > 0;
    const useNaturalIconBarHeight = !horizontalIconBar && !multiLineIconBar && displayedIconIdCount > 0;

    // Gespeicherten UI-Zustand laden
    const applied = useRef(false);
    const hasValidSavedPosition = useRef(false);
    const defaultPositionApplied = useRef(false);

    useEffect(() => {
        if (applied.current || !layoutReady) return;

        applied.current = true;
        setLayoutRestored(true);

        try {
            const s = JSON.parse(savedRaw || "{}");
            const savedAppearance = normalizeAppearance(s.appearance);
            appearanceRef.current = savedAppearance;
            setAppearance(savedAppearance);

            const hasValidPosition =
                s.pos &&
                typeof s.pos.x === "number" &&
                typeof s.pos.y === "number" &&
                Number.isFinite(s.pos.x) &&
                Number.isFinite(s.pos.y) &&
                s.pos.x >= 0 &&
                s.pos.y >= 0;

            if (hasValidPosition) {
                hasValidSavedPosition.current = true;
                posRef.current = s.pos;
                setPos(s.pos);
            }

            if (typeof s.minimized === "boolean") {
                setMinimized(s.minimized);
            }

            if (typeof s.visible === "boolean") {
                setVisible(s.visible);
            }

            if (s.layoutVersion === 2 && typeof s.width === "number") {
                setUserWidth(s.width);
            }
        } catch {
        }
    }, [savedRaw, layoutReady]);

    const save = (
        override: Partial<{
            pos: { x: number; y: number };
            minimized: boolean;
            visible: boolean;
            width: number | null;
        }> = {}
    ) => {
        if (!layoutRestored) return;

        const s = {
            layoutVersion: 2,
            pos,
            minimized,
            visible,
            width: userWidth,
            appearance: appearanceRef.current,
            ...override,
        };

        try {
            trigger("cityMonitor", "saveUiState", JSON.stringify(s));
        } catch {
        }
    };

    saveAppearanceRef.current = () => save();

    useEffect(() => {
        if (!layoutRestored || !showPanelSetting || dragging || resizing) return;

        let frame = window.requestAnimationFrame(() => {
            frame = window.requestAnimationFrame(() => {
                if (
                    defaultPositionApplied.current ||
                    hasValidSavedPosition.current ||
                    !iconOnlyMode ||
                    !visible ||
                    !panelRef.current
                ) {
                    return;
                }

                const rect =
                    panelRef.current.getBoundingClientRect();
                const viewportWidth =
                    document.documentElement?.clientWidth ||
                    window.innerWidth ||
                    0;
                const viewportHeight =
                    document.documentElement?.clientHeight ||
                    window.innerHeight ||
                    0;

                if (
                    viewportWidth <= 0 ||
                    viewportHeight <= 0 ||
                    rect.width <= 0 ||
                    rect.height <= 0
                ) {
                    return;
                }

                const pxPerRem =
                    widthRem > 0
                        ? rect.width / widthRem
                        : 1;

                if (pxPerRem <= 0) {
                    return;
                }

                const targetCenterY =
                    viewportHeight * 0.58;

                const maxX =
                    Math.max(0, viewportWidth - rect.width);
                const maxY =
                    Math.max(0, viewportHeight - rect.height);

                const targetXPx = clamp(
                    (viewportWidth - rect.width) / 2,
                    0,
                    maxX
                );
                const targetYPx = clamp(
                    targetCenterY - rect.height / 2,
                    0,
                    maxY
                );

                const nextPos = {
                    x: targetXPx / pxPerRem,
                    y: targetYPx / pxPerRem,
                };

                defaultPositionApplied.current = true;
                posRef.current = nextPos;
                setPos(nextPos);
            });
        });
        return () => window.cancelAnimationFrame(frame);
    }, [
        layoutRestored,
        showPanelSetting,
        dragging,
        resizing,
        pos.x,
        pos.y,
        savedRaw,
        data,
        iconOnlyMode,
        visible,
        widthRem,
        iconBarHeightRem,
        iconOrientation,
        displayedIconIdCount,
        iconSize,
        iconGap,
        iconCellHeight,
    ]);

    useEffect(() => {
        if (!layoutRestored || !showPanelSetting || dragging || resizing) return;

        let frame = window.requestAnimationFrame(() => {
            frame = window.requestAnimationFrame(() => {
                if (
                    !iconOnlyMode ||
                    !visible ||
                    !panelRef.current
                ) {
                    return;
                }

                const rect =
                    panelRef.current.getBoundingClientRect();
                const viewportWidth =
                    document.documentElement?.clientWidth ||
                    window.innerWidth ||
                    0;
                const viewportHeight =
                    document.documentElement?.clientHeight ||
                    window.innerHeight ||
                    0;

                if (
                    viewportWidth <= 0 ||
                    viewportHeight <= 0 ||
                    rect.width <= 0 ||
                    rect.height <= 0
                ) {
                    return;
                }

                const pxPerRem =
                    widthRem > 0
                        ? rect.width / widthRem
                        : 1;

                if (pxPerRem <= 0) {
                    return;
                }

                let nx = posRef.current.x;
                let ny = posRef.current.y;

                if (rect.right > viewportWidth) {
                    nx -=
                        (rect.right - viewportWidth) /
                        pxPerRem;
                }

                if (rect.bottom > viewportHeight) {
                    ny -=
                        (rect.bottom - viewportHeight) /
                        pxPerRem;
                }

                if (rect.left < 0) {
                    nx += -rect.left / pxPerRem;
                }

                if (rect.top < 0) {
                    ny += -rect.top / pxPerRem;
                }

                nx = Math.max(0, nx);
                ny = Math.max(0, ny);

                if (
                    Math.abs(nx - posRef.current.x) > 0.01 ||
                    Math.abs(ny - posRef.current.y) > 0.01
                ) {
                    const nextPos = { x: nx, y: ny };
                    posRef.current = nextPos;
                    setPos(nextPos);
                    // Do not persist automatic viewport corrections during game loading.
                }
            });
        });
        return () => window.cancelAnimationFrame(frame);
    }, [
        layoutRestored,
        showPanelSetting,
        dragging,
        resizing,
        pos.x,
        pos.y,
        iconOnlyMode,
        iconOrientation,
        displayedIconIdCount,
        iconSize,
        iconGap,
        iconCellHeight,
        visible,
        widthRem,
        iconBarHeightRem,
        data,
    ]);

    const previousLayout = useRef({ compactValues, showText, iconOnlyMode });

    useEffect(() => {
        const previous = previousLayout.current;
        previousLayout.current = { compactValues, showText, iconOnlyMode };
        if (!layoutRestored) return;

        if (
            previous.compactValues !== compactValues ||
            previous.showText !== showText ||
            previous.iconOnlyMode !== iconOnlyMode
        ) {
            setUserWidth(null);
            save({ width: null });
        }
    }, [compactValues, showText, iconOnlyMode, layoutRestored]);

    const onHeaderDown = useCallback(
        (e: React.MouseEvent) => {
            if (e.button !== 0) {
                return;
            }

            e.preventDefault();
            e.stopPropagation();

            let pxPerRem = 1;

            if (panelRef.current) {
                const w = panelRef.current.getBoundingClientRect().width;
                if (w > 0) {
                    pxPerRem = w / widthRem;
                }
            }

            dragRef.current = {
                startMx: e.clientX,
                startMy: e.clientY,
                startX: pos.x,
                startY: pos.y,
                pxPerRem,
            };

            setDragging(true);
        },
        [pos.x, pos.y, widthRem]
    );

    const onOverlayMove = (e: React.MouseEvent) => {
        const f = dragRef.current.pxPerRem || 1;

        const dx = (e.clientX - dragRef.current.startMx) / f;
        const dy = (e.clientY - dragRef.current.startMy) / f;

        let nx = dragRef.current.startX + dx;
        let ny = dragRef.current.startY + dy;

        const viewportWidthPx =
            document.documentElement?.clientWidth || window.innerWidth || 0;
        const viewportHeightPx =
            document.documentElement?.clientHeight || window.innerHeight || 0;

        let panelWidthPx = widthRem * f;
        let panelHeightPx = 30 * f;

        if (panelRef.current) {
            const rect = panelRef.current.getBoundingClientRect();

            if (rect.width > 0) {
                panelWidthPx = rect.width;
            }

            if (rect.height > 0) {
                panelHeightPx = rect.height;
            }
        }

        if (viewportWidthPx > 0) {
            const maxX =
                Math.max(0, viewportWidthPx - panelWidthPx) / f;

            nx = clamp(nx, 0, maxX);
        }

        if (viewportHeightPx > 0) {
            const maxY =
                Math.max(0, viewportHeightPx - panelHeightPx) / f;

            ny = clamp(ny, 0, maxY);
        }

        const nextPos = { x: nx, y: ny };
        posRef.current = nextPos;
        setPos(nextPos);
    };

    const startResize =
        (side: "l" | "r") => (e: React.MouseEvent) => {
            e.preventDefault();
            e.stopPropagation();

            let pxPerRem = 1;

            if (panelRef.current) {
                const w = panelRef.current.getBoundingClientRect().width;
                if (w > 0) {
                    pxPerRem = w / widthRem;
                }
            }

            resizeRef.current = {
                startMx: e.clientX,
                startWidth: widthRem,
                startX: pos.x,
                pxPerRem,
                side,
            };

            setResizing(true);
        };

    const onResizeMove = (e: React.MouseEvent) => {
        const r = resizeRef.current;
        const f = r.pxPerRem || 1;
        const dx = (e.clientX - r.startMx) / f;

        if (r.side === "r") {
            setUserWidth(clamp(r.startWidth + dx, MIN_W, 400));
        } else {
            const nw = clamp(r.startWidth - dx, MIN_W, 400);
            const nx = Math.max(0, r.startX + r.startWidth - nw);

            setUserWidth(nw);
            setPos((p) => ({ ...p, x: nx }));
        }
    };

    const onResizeUp = () => {
        setResizing(false);
        save({ width: userWidth, pos });
    };

    const onOverlayUp = () => {
        setDragging(false);
        save({ pos: posRef.current });
    };

    const toggleMin = () =>
        setMinimized((p) => {
            const n = !p;
            save({ minimized: n });
            return n;
        });

    const toggleVisible = () =>
        setVisible((p) => {
            const n = !p;
            save({ visible: n });
            return n;
        });

    useEffect(() => {
        publishPanelVisibility(visible);
    }, [visible]);

    useEffect(() => {
        const handleToggle = () => toggleVisible();
        window.addEventListener(PANEL_TOGGLE_EVENT, handleToggle);

        return () => {
            window.removeEventListener(PANEL_TOGGLE_EVENT, handleToggle);
        };
    }, [toggleVisible]);


    // Sichtbarkeit und Reihenfolge der Symbole bearbeiten
    const toggleIconVisibility = (id: string) => {
        if (!iconVisibilityEditMode) {
            return;
        }

        const next = new Set(hiddenIconIds);

        if (next.has(id)) {
            next.delete(id);
        } else {
            next.add(id);
        }

        setHiddenIconIds(next);

        try {
            trigger(
                "cityMonitor",
                "saveHiddenIcons",
                JSON.stringify(Array.from(next))
            );
        } catch {
        }
    };

    const toggleNormalStatVisibility = (id: string) => {
        if (!iconVisibilityEditMode || iconOnlyMode) {
            return;
        }

        const next = new Set(hiddenNormalStatIds);

        if (next.has(id)) {
            next.delete(id);
        } else {
            next.add(id);
        }

        setHiddenNormalStatIds(next);

        try {
            trigger(
                "cityMonitor",
                "saveHiddenNormalStats",
                JSON.stringify(Array.from(next))
            );
        } catch {
        }
    };

    const renderNormalStat = (id: string, row: React.ReactNode) => {
        const hidden = hiddenNormalStatIds.has(id);
        const action = hidden
            ? t("CityMonitor.ShowStat", "Rechtsklick: Anzeige einblenden")
            : t("CityMonitor.HideStat", "Rechtsklick: Anzeige ausblenden");

        return (
            <EditableNormalStat
                key={id}
                id={id}
                hidden={hidden}
                editMode={iconVisibilityEditMode && !iconOnlyMode}
                onToggleVisibility={toggleNormalStatVisibility}
                title={action}
                tooltip={renderRowTooltip(id)}
            >
                {row}
            </EditableNormalStat>
        );
    };

    const normalEditMode = iconVisibilityEditMode && !iconOnlyMode;
    const isNormalStatVisible = (id: string) =>
        normalEditMode || !hiddenNormalStatIds.has(id);

    const hasVisibleEmploymentStats =
        isNormalStatVisible("unemployed") ||
        isNormalStatVisible("unemployment") ||
        isNormalStatVisible("homeless") ||
        isNormalStatVisible("jobs");

    const hasVisibleSchoolStats =
        isNormalStatVisible("elementary") ||
        isNormalStatVisible("highschool") ||
        isNormalStatVisible("college") ||
        isNormalStatVisible("university");

    const hasVisibleServiceStats = NORMAL_SERVICE_IDS.some(
        (id) => isNormalStatVisible(id)
    );


    const startIconReorder = (id: string) => {
        if (!iconVisibilityEditMode) {
            return;
        }
        setReorderingIconId(id);
    };

    const moveReorderingIcon = (targetId: string) => {
        const sourceId = reorderingIconId;
        if (!sourceId || sourceId === targetId) {
            return;
        }

        const current = [...iconOrderRef.current];
        const sourceIndex = current.indexOf(sourceId);
        const targetIndex = current.indexOf(targetId);

        if (sourceIndex < 0 || targetIndex < 0) {
            return;
        }

        current.splice(sourceIndex, 1);
        current.splice(targetIndex, 0, sourceId);
        iconOrderRef.current = current;
        setIconOrderIds(current);
    };

    const finishIconReorder = useCallback(() => {
        if (!reorderingIconId) {
            return;
        }

        setReorderingIconId(null);

        try {
            trigger(
                "cityMonitor",
                "saveIconOrder",
                JSON.stringify(iconOrderRef.current)
            );
        } catch {
        }
    }, [reorderingIconId]);

    useEffect(() => {
        if (!reorderingIconId) {
            return;
        }

        const onMouseUp = () => finishIconReorder();
        window.addEventListener("mouseup", onMouseUp);
        return () => window.removeEventListener("mouseup", onMouseUp);
    }, [reorderingIconId, finishIconReorder]);

    const findInfoviewForIcon = (iconId: string, includeLocked = false) =>
        findInfoview(availableInfoviews, iconId, includeLocked);

    const profitabilityIcon = findInfoviewForIcon("profitability", true)?.icon || ICON_PROFITABILITY;

    const iconItems = buildIconItems({ data, t, compactTooltipValues, thresholds, profitabilityIcon });

    const renderRowTooltip = (id: string) => {
        const item = iconItems.find(icon => icon.id === (id === "unemployed" ? "unemployment" : id));
        if (!item) return null;
        const props = { tooltipOnly: true, monitorId: item.id, iconSrc: item.iconSrc, label: item.label,
            iconOpacity: 1, size: iconSize, gapAfter: 0, orientation: iconOrientation };
        return item.service
            ? <ServiceStatusIcon {...props} service={item.service} t={t} thresholds={thresholds}
                compactValues={false} detailedTooltips={detailedTooltips} />
            : <StatusIcon {...props} details={item.details ?? []} ringColor={item.ringColor ?? STATUS_INFO}
                extraDetails={detailedTooltips && hasDetailedValues(id) ? <DetailedServiceValues id={id} t={t} /> : undefined} />;
    };

    const orderedIconItems = iconOrderIds
        .map((id) => iconItems.find((item) => item.id === id))
        .filter((item): item is IconItem => item !== undefined);

    // Ausgeblendete Symbole bleiben nur im Bearbeitungsmodus sichtbar
    const displayedIconItems = iconVisibilityEditMode
        ? orderedIconItems
        : orderedIconItems.filter((item) => !hiddenIconIds.has(item.id));

    const toggleInfoviewForIcon = (iconId: string) => {
        const target = findInfoviewForIcon(iconId);

        if (!target) {
            return;
        }

        if (activeInfoview?.id === target.id) {
            infoview.clearActiveInfoview();
            return;
        }

        infoview.setActiveInfoview(target.entity);
    };

    const rateColor = data
        ? unemploymentStatusColor(data.unemploymentRate, thresholds)
        : STATUS_INACTIVE;

    const headerBtnStyle: React.CSSProperties = {
        background: "rgba(255,255,255,0.1)",
        border: "none",
        color: "#fff",
        cursor: "pointer",
        borderRadius: "3rem",
        padding: "0 6rem",
        lineHeight: "20rem",
        position: "relative",
        zIndex: 1,
    };

    if (!showPanelSetting) {
        return null;
    }

    return (
        <IconDisplayContext.Provider value={{ showRing: showStatusRing, segmented: segmentedStatusRing,
            showValues: showIconValues, valuePosition: iconValuePosition,
            warningOpaque, criticalEnlargement, gaugeProgress }}>
            <Portal>
                <VisualOptions open={visualOptionsOpen} t={t} panelClass={gamePanelClass} appearance={appearance}
                    onClose={() => { setVisualOptionsOpen(false); setAppearanceOpen(false); }}
                    onColors={() => setAppearanceOpen(value => !value)} />
                    {appearanceOpen && <AppearanceEditor key={appearanceTarget}
                        value={appearanceTarget === "bar" ? barAppearance : appearance} panelClass={gamePanelClass} t={t}
                        initialPosition={{ x: pos.x + widthRem + 12, y: pos.y }}
                        onChange={appearanceTarget === "bar" ? updateBarAppearance : updateAppearance}
                        targetLabels={appearanceTarget === "bar" ? { window: t("CityMonitor.Visual.BarColor", "Leistenhintergrund"), header: t("CityMonitor.Visual.IconColor", "Symbolhintergrund") } : undefined}
                        defaults={appearanceTarget === "bar" ? { ...defaultAppearance, window: { red: 25, green: 43, blue: 57, transparency: 40, blur: 10 }, header: defaultAppearance.window } : defaultAppearance}
                        onClose={() => {
                            setAppearanceOpen(false);
                            if (appearanceSaveTimer.current !== null) clearTimeout(appearanceSaveTimer.current);
                            appearanceSaveTimer.current = null;
                            save();
                        }} />}
            </Portal>
            {layoutRestored && visible && data && (
                <Portal>
                    {(dragging || resizing) && (
                        <div
                            onMouseMove={
                                dragging ? onOverlayMove : onResizeMove
                            }
                            onMouseUp={
                                dragging ? onOverlayUp : onResizeUp
                            }
                            style={{
                                position: "absolute",
                                top: 0,
                                left: 0,
                                right: 0,
                                bottom: 0,
                                width: "100%",
                                height: "100%",
                                zIndex: 9999,
                                cursor: resizing ? "ew-resize" : "move",
                                pointerEvents: "auto",
                            }}
                        />
                    )}

                    <div
                        ref={panelRef}
                        className={iconOnlyMode ? styles.monitorPanel : `${styles.monitorPanel} ${styles.legacySurface}`}
                        style={{
                            position: "absolute",
                            top: pos.y + "rem",
                            left: pos.x + "rem",
                            width: iconOnlyMode && useNaturalIconBarWidth ? undefined :
                                (iconOnlyMode
                                    ? widthRem
                                    : Math.max(0, widthRem - 2)) + "rem",
                            backgroundColor: iconOnlyMode ? "transparent" : undefined,
                            color: "#fff",
                            borderRadius: "7rem",
                            fontSize: "13rem",
                            fontFamily: '"CityMonitor Noto Sans", "Noto Sans", sans-serif',
                            fontWeight: 400,
                            border: iconOnlyMode
                                ? "none"
                                : "1rem solid rgba(176,210,229,0.37)",
                            boxShadow: iconOnlyMode
                                ? "none"
                                : "0 8rem 24rem rgba(0,0,0,0.3)",
                            userSelect: "none",
                            zIndex: 100,
                            pointerEvents: "auto",
                        }}
                    >
                        {iconOnlyMode ? (
                            <div
                                className={styles.iconBarSurface}
                                onMouseEnter={() => setIconBarHovered(true)}
                                onMouseLeave={() => setIconBarHovered(false)}
                                style={{
                                    width: useNaturalIconBarWidth ? undefined : widthRem + "rem",
                                    height: useNaturalIconBarHeight ? undefined : iconBarHeightRem + "rem",
                                    display: horizontalIconBar ? "inline-flex" : "flex",
                                    flexDirection: horizontalIconBar ? "row" : "column",
                                    alignItems: "center",
                                    padding: `${iconBarPadding}rem`,
                                    boxSizing: "border-box",
                                    position: "relative",
                                    borderRadius: "7rem",
                                    cursor: "default",
                                    overflow: "visible",
                                }}
                            >
                                {iconBarBackground && <AppearanceBackdrop value={{ red: iconBarRed, green: iconBarGreen,
                                    blue: iconBarBlue, transparency: iconBarTransparency, blur: iconBarBlur ? iconBarBlurStrength : 0 }} panelClass={gamePanelClass} />}
                                {!iconPositionLocked && (
                                    <DragHandle
                                        left={horizontalIconBar
                                            ? Math.max(-pos.x, dragHandleOffset) + "rem"
                                            : (widthRem - DRAG_HANDLE_SIZE) / 2 + "rem"}
                                        top={horizontalIconBar
                                            ? (iconBarHeightRem - DRAG_HANDLE_SIZE) / 2 + "rem"
                                            : Math.max(-pos.y, dragHandleOffset) + "rem"}
                                        title={t(
                                            "CityMonitor.Drag",
                                            "Griff ziehen, um Leiste zu verschieben"
                                        )}
                                        onMouseDown={onHeaderDown}
                                    />
                                )}

                                {displayedIconItems.map(
                                    (item, index) => {
                                        const isHidden =
                                            hiddenIconIds.has(item.id);

                                        const currentForegroundOpacity =
                                            iconVisibilityEditMode && isHidden ? 0.45 : 1;
                                        const currentIconOpacity =
                                            allIconsOpaqueOnHover && iconBarHovered ? 1 : iconOpacity;

                                        const gapAfter = !multiLineIconBar && index < displayedIconItems.length - 1
                                            ? iconGap : 0;
                                        let barSlot: StatusIconProps["barSlot"];
                                        if (multiLineIconBar) {
                                            // Share any remainder across the lines while retaining the saved order.
                                            const line = Math.floor(index * iconLineCount / displayedIconItems.length);
                                            const slot = index - Math.ceil(line * displayedIconItems.length / iconLineCount);
                                            const column = horizontalIconBar ? slot : line;
                                            const row = horizontalIconBar ? line : slot;
                                            barSlot = {
                                                left: iconBarPadding + column * (iconCellWidth + iconGap),
                                                top: iconBarPadding + row * (iconCellHeight + iconGap),
                                                width: iconCellWidth,
                                                height: iconCellHeight,
                                            };
                                        }

                                        const visibilityAction =
                                            isHidden
                                                ? t(
                                                    "CityMonitor.ShowIcon",
                                                    "Rechtsklick: Symbol einblenden"
                                                )
                                                : t(
                                                    "CityMonitor.HideIcon",
                                                    "Rechtsklick: Symbol ausblenden"
                                                );
                                        const visibilityHint =
                                            t(
                                                "CityMonitor.ReorderIcon",
                                                "Ziehen: Reihenfolge ändern"
                                            ) + " · " + visibilityAction;

                                        const sharedIconProps = {
                                            monitorId: item.id,
                                            iconSrc: item.iconSrc,
                                            label: item.label,
                                            backgroundAppearance: appearance.window,
                                            backgroundDarkening: iconBackgroundDarkening,
                                            foregroundOpacity: currentForegroundOpacity,
                                            opaqueOnHover: iconOpaqueOnHover,
                                            iconOpacity: currentIconOpacity,
                                            size: iconSize,
                                            gapAfter,
                                            barSlot,
                                            orientation: iconOrientation,
                                            onToggleVisibility: () => toggleIconVisibility(item.id),
                                            visibilityHint,
                                            canReorder: iconVisibilityEditMode,
                                            reorderActive: reorderingIconId !== null,
                                            isReordering: reorderingIconId === item.id,
                                            onReorderStart: () => startIconReorder(item.id),
                                            onReorderEnter: () => moveReorderingIcon(item.id),
                                        };

                                        if (isHidden && iconVisibilityEditMode) {
                                            return (
                                                <StatusIcon
                                                    key={item.id}
                                                    {...sharedIconProps}
                                                    details={[{ value: t("CityMonitor.Hidden", "Ausgeblendet") }]}
                                                    ringColor={STATUS_INACTIVE}
                                                    canToggleVisibility
                                                />
                                            );
                                        }

                                        const onActivate = iconVisibilityEditMode
                                            ? undefined
                                            : () => toggleInfoviewForIcon(item.id);

                                        if (item.service) {
                                            return (
                                                <ServiceStatusIcon
                                                    key={item.id}
                                                    {...sharedIconProps}
                                                    service={item.service}
                                                    compactValues={compactTooltipValues}
                                                    detailedTooltips={detailedTooltips}
                                                    t={t}
                                                    thresholds={thresholds}
                                                    onActivate={onActivate}
                                                    canToggleVisibility={iconVisibilityEditMode}
                                                />
                                            );
                                        }

                                        return (
                                            <StatusIcon
                                                key={item.id}
                                                {...sharedIconProps}
                                                details={item.details ?? []}
                                                extraDetails={detailedTooltips && hasDetailedValues(item.id)
                                                    ? <DetailedServiceValues id={item.id} t={t} />
                                                    : undefined}
                                                ringPercent={item.ringPercent}
                                                ringColor={item.ringColor ?? STATUS_INACTIVE}
                                                onActivate={onActivate}
                                                canToggleVisibility={iconVisibilityEditMode}
                                            />
                                        );
                                    }
                                )}
                            </div>
                        ) : (
                            <>
                                <div
                                    className={styles.legacyHeader}
                                    onMouseDown={onHeaderDown}
                                    style={{
                                        display: "flex",
                                        justifyContent: "flex-end",
                                        alignItems: "center",
                                        padding: "5rem 6rem",
                                        cursor: "move",
                                        position: "relative",
                                        gap: "5rem",
                                        borderTopLeftRadius: "7rem",
                                        borderTopRightRadius: "7rem",
                                    }}
                                >
                                    <AppearanceBackdrop value={appearance.header} panelClass={gamePanelClass} header />
                                    <div aria-hidden="true" className={styles.headerSeparator} />
                                    <button
                                        onClick={toggleMin}
                                        onMouseDown={(e) => e.stopPropagation()}
                                        title={t("CityMonitor.CollapseExpand", "Ein-/ausklappen")}
                                        style={headerBtnStyle}
                                    >
                                        {minimized ? "▼" : "▲"}
                                    </button>
                                </div>

                                {!minimized && (
                                    <div className={styles.legacyBody}>
                                        <AppearanceBackdrop value={appearance.window} panelClass={gamePanelClass} />
                                            <NormalServiceRows reorderEnabled={normalRowReorder}
                                                profitabilityIcon={profitabilityIcon}
                                                compactValues={compactValues}
                                                renderTooltip={renderRowTooltip}
                                                showText={showText}
                                                t={t}
                                                thresholds={thresholds}
                                                hiddenStatIds={hiddenNormalStatIds}
                                                editMode={normalEditMode}
                                                showSeparator={
                                                    hasVisibleServiceStats &&
                                                    (hasVisibleEmploymentStats ||
                                                        hasVisibleSchoolStats)
                                                }
                                                onToggleVisibility={
                                                    toggleNormalStatVisibility
                                                }
                                            >
                                            {renderNormalStat("unemployed", <Row
                                                iconSrc={alos}
                                                label={t("CityMonitor.Unemployed", "Arbeitslose")}
                                                value={String(data.unemployedCount)}
                                                showText={showText}
                                            />)}

                                            {renderNormalStat("unemployment", <Row
                                                iconSrc={stat}
                                                label={t("CityMonitor.UnemploymentRate", "Quote")}
                                                value={data.unemploymentRate.toFixed(1) + " %"}
                                                color={rateColor}
                                                showText={showText}
                                            />)}

                                            {renderNormalStat("homeless", <HomelessRow
                                                showText={showText}
                                                compactValues={compactValues}
                                                t={t}
                                                thresholds={thresholds}
                                            />)}

                                            {renderNormalStat("jobs", <Row
                                                iconSrc={work}
                                                label={t("CityMonitor.OpenJobs", "Offene Stellen")}
                                                value={
                                                    compactValues
                                                        ? String(data.openJobs)
                                                        : `${data.openJobs} / ${data.totalJobSlots}`
                                                }
                                                color={openJobsStatusColor(
                                                    data.openJobs,
                                                    data.totalJobSlots,
                                                    thresholds
                                                )}
                                                showText={showText}
                                            />)}

                                            {hasVisibleEmploymentStats &&
                                                hasVisibleSchoolStats && (
                                                    <div
                                                        style={{
                                                            height: "1rem",
                                                            background: "rgba(255,255,255,0.1)",
                                                            margin: "6rem 0",
                                                        }}
                                                    />
                                                )}

                                            {renderNormalStat("elementary", <SchoolRow
                                                iconSrc={edu1}
                                                label={t("CityMonitor.ElementarySchool", "Grundschule")}
                                                students={data.elementaryStudents}
                                                free={data.elementaryFreeSlots}
                                                showText={showText}
                                                compactValues={compactValues}
                                                thresholds={thresholds}
                                            />)}

                                            {renderNormalStat("highschool", <SchoolRow
                                                iconSrc={edu2}
                                                label={t("CityMonitor.HighSchool", "Oberschule")}
                                                students={data.highStudents}
                                                free={data.highFreeSlots}
                                                showText={showText}
                                                compactValues={compactValues}
                                                thresholds={thresholds}
                                            />)}

                                            {renderNormalStat("college", <SchoolRow
                                                iconSrc={edu3}
                                                label={t("CityMonitor.College", "College")}
                                                students={data.collegeStudents}
                                                free={data.collegeFreeSlots}
                                                showText={showText}
                                                compactValues={compactValues}
                                                thresholds={thresholds}
                                            />)}

                                            {renderNormalStat("university", <SchoolRow
                                                iconSrc={edu4}
                                                label={t("CityMonitor.University", "Universität")}
                                                students={data.uniStudents}
                                                free={data.uniFreeSlots}
                                                showText={showText}
                                                compactValues={compactValues}
                                                thresholds={thresholds}
                                            />)}

                                        </NormalServiceRows>
                                    </div>
                                )}

                                {!minimized && (
                                    <>
                                        <div
                                            onMouseDown={startResize("l")}
                                            onMouseEnter={() => setResizeHover("l")}
                                            onMouseLeave={() => setResizeHover(null)}
                                            title={t("CityMonitor.Resize", "Breite ziehen")}
                                            style={{
                                                position: "absolute",
                                                top: 0,
                                                left: 0,
                                                height: "100%",
                                                width: "5rem",
                                                cursor: "ew-resize",
                                                backgroundColor:
                                                    resizeHover === "l"
                                                        ? "rgba(255,255,255,0.12)"
                                                        : "transparent",
                                                borderTopLeftRadius: "4rem",
                                                borderBottomLeftRadius: "4rem",
                                            }}
                                        />

                                        <div
                                            onMouseDown={startResize("r")}
                                            onMouseEnter={() => setResizeHover("r")}
                                            onMouseLeave={() => setResizeHover(null)}
                                            title={t("CityMonitor.Resize", "Breite ziehen")}
                                            style={{
                                                position: "absolute",
                                                top: 0,
                                                right: 0,
                                                height: "100%",
                                                width: "5rem",
                                                cursor: "ew-resize",
                                                backgroundColor:
                                                    resizeHover === "r"
                                                        ? "rgba(255,255,255,0.12)"
                                                        : "transparent",
                                                borderTopRightRadius: "4rem",
                                                borderBottomRightRadius: "4rem",
                                            }}
                                        />
                                    </>
                                )}
                            </>
                        )}
                    </div>

                </Portal>
            )}
        </IconDisplayContext.Provider>
    );
};
