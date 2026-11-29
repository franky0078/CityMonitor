// Ordnet jedem Symbol die passende Vanilla-Infoansicht zu (Klick auf ein Symbol).
const infoviewSearchTerms: Record<string, string[]> = {
    unemployment: ["population"],
    homeless: ["population"],
    jobs: ["population"],
    elementary: ["education"],
    highschool: ["education"],
    college: ["education"],
    university: ["education"],
    fire: ["fire"],
    healthcare: ["healthcare", "health", "deathcare"],
    cemetery: ["healthcare", "deathcare", "health"],
    crematorium: ["healthcare", "deathcare", "health"],
    garbageProcessing: ["garbage", "waste"],
    landfill: ["garbage", "waste"],
    police: ["police", "crime"],
    traffic: ["traffic"],
    electricity: ["electricity"],
    water: ["water", "sewage"],
    // Parkplätze liegen im Spiel in zwei getrennten Infoviews
    parkingCar: ["roads", "road", "streets", "street"],
    parkingBike: ["bicycles", "bicycle", "bike", "cycling"],
    post: ["post", "mail"],
    tourism: ["tourism"],
    attractiveness: ["tourism", "attraction"],
    profitability: ["companyprofitability", "profitability", "companyprofit"],
};

const normalizeInfoviewText = (value: string | null | undefined) =>
    (value ?? "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");

interface InfoviewLike {
    id: string;
    uiTag?: string | null;
    icon?: string | null;
    locked?: boolean;
}

export const findInfoviewForIcon = <T extends InfoviewLike>(
    availableInfoviews: readonly T[] | null | undefined,
    iconId: string,
    includeLocked = false
): T | undefined => {
    const terms = infoviewSearchTerms[iconId]?.map(normalizeInfoviewText) ?? [];

    if (terms.length === 0) {
        return undefined;
    }

    let bestMatch: T | undefined;
    let bestScore = 0;

    for (const view of availableInfoviews ?? []) {
        if (!includeLocked && view.locked) {
            continue;
        }

        const id = normalizeInfoviewText(view.id);
        const uiTag = normalizeInfoviewText(view.uiTag);
        const icon = normalizeInfoviewText(view.icon);

        let score = 0;

        for (const term of terms) {
            if (!term) {
                continue;
            }

            if (id === term) {
                score = Math.max(score, 100);
            } else if (id.includes(term)) {
                score = Math.max(score, 70);
            }

            if (uiTag.includes(term)) {
                score = Math.max(score, 45);
            }

            if (icon.includes(term)) {
                score = Math.max(score, 30);
            }
        }

        if (score > bestScore) {
            bestScore = score;
            bestMatch = view;
        }
    }

    return bestMatch;
};
