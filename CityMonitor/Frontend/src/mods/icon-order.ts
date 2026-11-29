import { ALL_ICON_IDS, ALL_NORMAL_STAT_IDS } from "./monitor-types";

// Gespeicherte Listen aus den Einstellungen sicher einlesen.
const parseStringArray = (raw: string | null | undefined): string[] | undefined => {
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === "string")
        : undefined;
};

// Ausgeblendete Symbole; das frühere Sammelsymbol "garbage" wurde in zwei Symbole geteilt.
export const parseHiddenIconIds = (raw: string | null | undefined) => {
    try {
        const ids = parseStringArray(raw);
        if (!ids) return new Set<string>();

        const migrated = ids.filter((id) => id !== "garbage");
        if (ids.includes("garbage")) {
            migrated.push("garbageProcessing", "landfill");
        }
        return new Set(migrated);
    } catch {
        return new Set<string>();
    }
};

export const parseHiddenNormalStatIds = (raw: string | null | undefined) => {
    try {
        const validIds = new Set<string>(ALL_NORMAL_STAT_IDS);
        const ids = parseStringArray(raw);
        return new Set(ids ? ids.filter((id) => validIds.has(id)) : []);
    } catch {
        return new Set<string>();
    }
};

// Bereinigt die gespeicherte Reihenfolge und ergänzt neue Symbole an sinnvoller Stelle.
const normalizeIconOrder = (ids: string[]) => {
    const validIds = new Set<string>(ALL_ICON_IDS);
    const seen = new Set<string>();
    const result: string[] = [];

    const add = (id: string) => {
        if (validIds.has(id) && !seen.has(id)) {
            seen.add(id);
            result.push(id);
        }
    };

    for (const id of ids) {
        if (id === "garbage") {
            add("garbageProcessing");
            add("landfill");
        } else {
            add(id);
        }
    }

    const insertAfter = (anchorId: string, id: string) => {
        if (seen.has(id)) {
            return;
        }
        const anchorIndex = result.indexOf(anchorId);
        if (anchorIndex >= 0) {
            result.splice(anchorIndex + 1, 0, id);
            seen.add(id);
        }
    };

    insertAfter("unemployment", "homeless");
    insertAfter("cemetery", "crematorium");
    insertAfter("landfill", "police");

    for (const id of ALL_ICON_IDS) {
        add(id);
    }

    return result;
};

export const parseIconOrder = (raw: string | null | undefined) => {
    try {
        return normalizeIconOrder(parseStringArray(raw) ?? []);
    } catch {
        return [...ALL_ICON_IDS];
    }
};
