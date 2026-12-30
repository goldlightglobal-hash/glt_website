import { getDieLayout } from "./die-layout";
import { planPins, type SignalRequest } from "./pin-signals";

type QfnPackage = {
  pins: number;
  sizeUm: number;
};

export const defaultPinCount = 48;
export const packageLeadPitchUm = 1000;

// SCL CoB QFN package combinations supplied for the calculator.
// Die and package dimensions are square and stored in micrometres.
export const qfnPackagesByDie: Readonly<Record<number, readonly QfnPackage[]>> = {
  2000: [
    { pins: 16, sizeUm: 7000 },
    { pins: 24, sizeUm: 8400 },
    { pins: 32, sizeUm: 10000 },
    { pins: 48, sizeUm: 14000 },
    { pins: 64, sizeUm: 18000 },
  ],
  3000: [
    { pins: 16, sizeUm: 7000 },
    { pins: 24, sizeUm: 8400 },
    { pins: 28, sizeUm: 9000 },
    { pins: 32, sizeUm: 10000 },
    { pins: 48, sizeUm: 14000 },
    { pins: 64, sizeUm: 18000 },
  ],
  4000: [
    { pins: 48, sizeUm: 14000 },
    { pins: 64, sizeUm: 18000 },
    { pins: 72, sizeUm: 10000 },
    { pins: 80, sizeUm: 20000 },
    { pins: 88, sizeUm: 25000 },
    { pins: 100, sizeUm: 28000 },
  ],
  5000: [
    { pins: 48, sizeUm: 14000 },
    { pins: 64, sizeUm: 18000 },
    { pins: 72, sizeUm: 20000 },
    { pins: 80, sizeUm: 20000 },
    { pins: 88, sizeUm: 25000 },
    { pins: 100, sizeUm: 28000 },
  ],
};

export const dieSizes = Object.keys(qfnPackagesByDie).map(Number);

export function suggestPackages(signals: SignalRequest[], selectedDieSize?: number) {
  const canSplit = signals.some(({ splitBus, firstBit, width }) => splitBus && firstBit !== undefined && width > 1);
  return dieSizes.flatMap((dieSize) => {
    const suitable = ({ pins }: QfnPackage) => {
      const layout = getDieLayout(dieSize, dieSize, pins);
      return layout.fits && !("error" in planPins(layout.sides, signals));
    };
    const packages = qfnPackagesByDie[dieSize];
    if (canSplit && dieSize === selectedDieSize) {
      return packages.filter(suitable).map((option) => ({ dieSize, ...option }));
    }
    const first = packages.find(suitable);
    return first ? [{ dieSize, ...first }] : [];
  });
}
