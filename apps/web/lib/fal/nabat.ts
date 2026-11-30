/** شاخ نبات, the fal's candy stick (design/canvas/emptyart.py `nabat`): the crystals round a brown stick, in a 36×56 box starting at (12, 2). [x, y, size, turn, colour] */
export const NABAT_CRYSTALS = [
  [22, 9, 11, 30, "#FFD36B"],
  [34, 13, 12, 55, "#F7B731"],
  [20, 23, 13, 40, "#FFE49A"],
  [35, 28, 11, 65, "#E89B0B"],
  [24, 38, 12, 25, "#FFC94A"],
  [35, 43, 10, 50, "#FFD36B"],
] as const;
export const NABAT_STICK = { x: 28, y: 4, width: 4, height: 52, fill: "#B9803A" } as const;
export const NABAT_BOX = { x: 12, y: 2, width: 36, height: 56 } as const;
