import { CONSOLE_SHAPE, GLASS, type GmFace, gmFaceDots, SCREEN } from "@shared/gmFace";
import art from "./art/console-gm.webp";
import "./gmPortrait.css";

/** The GM in one still picture, for a tray or a page that says one thing; the words beside it say the same. */
export function GmPortrait({
  face,
  width,
  lit,
}: {
  face: GmFace;
  width: number;
  /** How many of its 20 working dots shine, with the job's own blocks. */
  lit?: number;
}) {
  return (
    <div className="gm-gm-portrait" aria-hidden="true" style={{ width }}>
      <img src={art} width={width} height={Math.round(width / CONSOLE_SHAPE)} alt="" />
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${SCREEN.columns} ${SCREEN.rows}`}
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
        style={{
          left: `${GLASS.x * 100}%`,
          top: `${GLASS.y * 100}%`,
          width: `${GLASS.width * 100}%`,
          height: `${GLASS.height * 100}%`,
        }}
      >
        {gmFaceDots(face, lit).map((dot) => (
          <rect key={`${dot.x} ${dot.y} ${dot.fill}`} {...dot} />
        ))}
      </svg>
    </div>
  );
}
