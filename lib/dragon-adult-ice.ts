const root = "/assets/dragons/adult-ice";
export const iceGround = `${root}/ground.webp`;
export const iceFlight = {
  takeoff: [0, 1, 2], hover: [3, 4, 5, 4], forward: [2], moving: [6, 7, 8, 7],
  frameMs: 165,
  artwork: (frame: number) => `${root}/air-${frame}.webp`,
};

function iceAttack(order: number[], durations: number[], reducedFrame: number) {
  return {
    frames: order.length, reducedFrame,
    artwork: (frame: number) => `${root}/attack-${order[frame]}.webp`,
    frameMs: (frame: number) => durations[frame],
  };
}

export const iceBreath = iceAttack([0, 1, 2, 3, 2, 4, 5], [460, 200, 170, 580, 180, 260, 220], 3);
export const iceTail = iceAttack([6, 7, 8, 7, 6], [400, 130, 380, 180, 240], 2);
