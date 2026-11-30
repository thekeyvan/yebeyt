import { NABAT_BOX, NABAT_CRYSTALS, NABAT_STICK } from "../../lib/fal/nabat";

/** شاخ نبات, the fal's candy stick (design/canvas/emptyart.py `nabat`): a brown stick with crystals of rock candy round it. */
export function Nabat({ width = 34, height = 46 }: { width?: number; height?: number }) {
  const { x, y, width: w, height: h } = NABAT_BOX;
  return (
    <svg width={width} height={height} viewBox={`${x} ${y} ${w} ${h}`} aria-hidden="true">
      <rect {...NABAT_STICK} rx="2" />
      {NABAT_CRYSTALS.map(([cx, cy, size, turn, fill]) => (
        <rect key={`${cx}-${cy}`} x={cx} y={cy} width={size} height={size} rx="3" fill={fill} transform={`rotate(${turn} ${cx + size / 2} ${cy + size / 2})`} />
      ))}
    </svg>
  );
}
