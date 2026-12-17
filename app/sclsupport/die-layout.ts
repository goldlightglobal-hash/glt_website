export const sealWidth = 19;
export const sealGap = 11;
export const padDepth = 250;
export const padWidth = 65;
export const powerBand = 25;
export const ioInset = sealWidth + sealGap;
export const innerIoInset = ioInset + padDepth;
export const coreInset = innerIoInset + 5 * powerBand;

export function getDieLayout(width: number, height: number, pinCount: number) {
  const sides = [
    { name: "Top", span: width - 2 * innerIoInset, horizontal: true, first: true },
    { name: "Bottom", span: width - 2 * innerIoInset, horizontal: true, first: false },
    { name: "Left", span: height - 2 * innerIoInset, horizontal: false, first: true },
    { name: "Right", span: height - 2 * innerIoInset, horizontal: false, first: false },
  ].map((side) => ({
    ...side,
    capacity: Math.floor(side.span / padWidth),
    pins: 0,
  }));

  const capacity = sides.reduce((total, side) => total + side.capacity, 0);
  const fits = pinCount <= capacity;

  if (fits) {
    let remaining = pinCount;
    while (remaining > 0) {
      for (const side of sides) {
        if (remaining > 0 && side.pins < side.capacity) {
          side.pins += 1;
          remaining -= 1;
        }
      }
    }
  }

  const coreWidth = width - 2 * coreInset;
  const coreHeight = height - 2 * coreInset;

  return {
    capacity,
    fits,
    coreWidth,
    coreHeight,
    coreArea: coreWidth * coreHeight,
    sides: sides.map((side) => ({
      ...side,
      gap: (side.span - side.pins * padWidth) / (side.pins + 1),
    })),
  };
}
