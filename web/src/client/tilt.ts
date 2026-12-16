export var tiltOf = (pointer: number, start: number, size: number): number =>
  size > 0
    ? Math.round(
        Math.max(-1, Math.min(1, 1 - ((pointer - start) / size) * 2)) * 100
      ) / 100
    : 0;
