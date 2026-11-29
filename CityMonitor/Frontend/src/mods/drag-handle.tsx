import { useState } from "react";
import { IconOrientationMode } from "./monitor-types";

interface DragHandleProps {
    orientation: IconOrientationMode;
    title: string;
    onMouseDown: (e: React.MouseEvent) => void;
}

// Eigener Griff zum Verschieben der kompakten Icon-Leiste
export const DragHandle = ({
    orientation,
    title,
    onMouseDown,
}: DragHandleProps) => {
    const [hovered, setHovered] = useState(false);

    return (
        <div
            title={title}
            onMouseDown={onMouseDown}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            style={{
                position: "relative",
                zIndex: 3,
                boxSizing: "border-box",
                width: "18rem",
                height: "18rem",
                minWidth: "18rem",
                minHeight: "18rem",
                marginRight:
                    orientation === "horizontal"
                        ? "4rem"
                        : 0,
                marginBottom:
                    orientation === "vertical"
                        ? "4rem"
                        : 0,
                borderRadius: "4rem",
                border: hovered
                    ? "1rem solid rgba(210,240,255,0.72)"
                    : "1rem solid rgba(255,255,255,0.24)",
                background:
                    hovered
                        ? "linear-gradient(145deg, rgba(76,105,122,0.96), rgba(20,29,35,0.96))"
                        : "linear-gradient(145deg, rgba(47,61,70,0.94), rgba(14,21,26,0.94))",
                boxShadow: hovered
                    ? "0 0 8rem rgba(80,190,255,0.55), inset 0 0 4rem rgba(255,255,255,0.14)"
                    : "0 2rem 5rem rgba(0,0,0,0.34), inset 0 0 3rem rgba(255,255,255,0.08)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: "2rem",
                cursor: "move",
                flexShrink: 0,
                transition:
                    "border 100ms ease, background 100ms ease, box-shadow 100ms ease",
            }}
        >
            {[0, 1, 2].map((index) => (
                <span
                    key={index}
                    style={{
                        width: "9rem",
                        height: "1.6rem",
                        borderRadius: "999rem",
                        backgroundColor: hovered
                            ? "rgba(235,248,255,0.95)"
                            : "rgba(220,235,245,0.72)",
                        boxShadow: hovered
                            ? "0 0 3rem rgba(120,210,255,0.65)"
                            : "none",
                        pointerEvents: "none",
                    }}
                />
            ))}
        </div>
    );
};
