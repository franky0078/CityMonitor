import { useState } from "react";
import { useValue } from "cs2/api";
import { Tooltip } from "cs2/ui";
import { useLocalization } from "cs2/l10n";
import { Icon, P_CITY_MONITOR } from "./monitor-icon";
import { showPanel$ } from "./monitor-bindings";

export const OPTIONS_TOGGLE_EVENT = "cityMonitor:toggleOptions";
export const PANEL_TOGGLE_EVENT = "cityMonitor:togglePanel";

export const CityMonitorLauncher = ({
    inUniversalModMenu = false,
}: {
    inUniversalModMenu?: boolean;
}) => {
    const localization = useLocalization();
    const showPanelSetting = useValue(showPanel$);
    // Hook vor dem frühen return, damit die Hook-Reihenfolge stabil bleibt
    const [hovered, setHovered] = useState(false);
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
    const launcherSize = inUniversalModMenu ? 32 * toolbarScale : 40;
    const launcherIconSize = inUniversalModMenu ? 32 * toolbarScale : 32;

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
                onMouseEnter={() => setHovered(true)}
                onMouseLeave={() => setHovered(false)}
                title={t("CityMonitor.LauncherHint", "Linksklick: Anzeige · Rechtsklick: Darstellungsoptionen")}
                style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: `${launcherSize}rem`,
                    height: `${launcherSize}rem`,
                    margin: inUniversalModMenu ? 0 : "0 4rem",
                    padding: 0,
                    borderRadius: inUniversalModMenu ? "4rem" : "7rem",
                    border: "none",
                    cursor: "pointer",
                    color: "#fff",
                    backgroundColor: hovered ? "#71def8" : "#4acdf0",
                    transition: "background-color 120ms ease",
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
