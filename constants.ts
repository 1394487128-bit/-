export const CONFIG = {
  colors: {
    bg: 0x020205,
    green: 0x0f4d19,
    gold: 0xffd700,
    red: 0xcc2233,
    light: 0xffffff,
  },
  particleCount: 2000,
  treeHeight: 25,
  treeRadius: 10,
  bloomThreshold: 0.3,
  bloomStrength: 1.5,
  bloomRadius: 0.5,
  snowCount: 1500,
  snowRange: 80,
};

export enum AppState {
  TREE = 'TREE',
  SCATTER = 'SCATTER',
}
