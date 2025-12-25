export interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

export interface MultiHandLandmarks extends Array<HandLandmark> {}

export interface Results {
  multiHandLandmarks: MultiHandLandmarks[];
  image: HTMLVideoElement;
}

export interface Hands {
  setOptions(options: {
    maxNumHands?: number;
    modelComplexity?: number;
    minDetectionConfidence?: number;
    minTrackingConfidence?: number;
  }): void;
  onResults(callback: (results: Results) => void): void;
  send(options: { image: HTMLVideoElement | HTMLCanvasElement }): Promise<void>;
  close(): Promise<void>;
}

export interface Camera {
  start(): Promise<void>;
  stop(): void;
}

// MediaPipe globals usually attached to window
declare global {
  interface Window {
    Hands: new (config: { locateFile: (file: string) => string }) => Hands;
    Camera: new (
      videoElement: HTMLVideoElement,
      options: {
        onFrame: () => Promise<void>;
        width: number;
        height: number;
      }
    ) => Camera;
  }
}
