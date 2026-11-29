import { useEffect, useState } from "react";
import { useValue } from "cs2/api";
import { Tooltip } from "cs2/ui";
import { useLocalization } from "cs2/l10n";
import { Icon, P_CITY_MONITOR } from "./monitor-icon";
import { showPanel$ } from "./monitor-bindings";

export const OPTIONS_TOGGLE_EVENT = "cityMonitor:toggleOptions";
export const PANEL_TOGGLE_EVENT = "cityMonitor:togglePanel";
let sharedPanelVisible = true;
const panelVisibilityListeners = new Set<(visible: boolean) => void>();

export const publishPanelVisibility = (visible: boolean) => {
    sharedPanelVisible = visible;
    panelVisibilityListeners.forEach((listener) => listener(visible));
};

const useSharedPanelVisibility = () => {
    const [visible, setVisible] = useState(sharedPanelVisible);

    useEffect(() => {
        panelVisibilityListeners.add(setVisible);
        setVisible(sharedPanelVisible);

        return () => {
            panelVisibilityListeners.delete(setVisible);
        };
    }, []);

    return visible;
};

export const CityMonitorLauncher = ({
    inUniversalModMenu = false,
}: {
    inUniversalModMenu?: boolean;
}) => {
    const localization = useLocalization();
    const showPanelSetting = useValue(showPanel$);
    const visible = useSharedPanelVisibility();
    const t = (id: string, fallback: string) =>
        localization.translate(id, fallback) ?? fallback;

    if (!showPanelSetting) {
        return null;
    }

    const toolbarScale = inUniversalModMenu
        ? Number.parseFloat(
            getComputedStyle(document.documentElement)
                .getPropertyValue("--toolbarScale")
        ) || 1
        : 1;
    const launcherSize = inUniversalModMenu ? 32 * toolbarScale : 36;
    const launcherIconSize = inUniversalModMenu ? 32 * toolbarScale : 40;

    return (
        <Tooltip tooltip={t("CityMonitor.LauncherHint", "Linksklick: Anzeige · Rechtsklick: Darstellungsoptionen")}>
        <button
            onClick={(event) => { if (event.button === 0) window.dispatchEvent(new Event(PANEL_TOGGLE_EVENT)); }}
            onMouseDown={(event) => {
                if (event.button !== 2) return;
                event.preventDefault(); event.stopPropagation();
                window.dispatchEvent(new Event(OPTIONS_TOGGLE_EVENT));
            }}
            onContextMenu={(event) => { event.preventDefault(); event.stopPropagation(); }}
            title={t("CityMonitor.LauncherHint", "Linksklick: Anzeige · Rechtsklick: Darstellungsoptionen")}
            style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: `${launcherSize}rem`,
                height: `${launcherSize}rem`,
                margin: inUniversalModMenu ? 0 : "0 4rem",
                padding: 0,
                borderRadius: "4rem",
                border: "none",
                cursor: "pointer",
                color: "#fff",
                backgroundColor: "rgba(76,188,226,0.95)",
                opacity: visible ? 1 : 0.6,
                transition: "background-color 120ms ease, opacity 120ms ease",
            }}
        >
            <Icon
                path={P_CITY_MONITOR}
                size={launcherIconSize}
                color="#fff"
            />
        </button>
        </Tooltip>
    );
};
