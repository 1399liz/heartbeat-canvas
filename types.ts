export interface Point {
  x: number;
  y: number;
}

export interface Particle {
  x: number;
  y: number;
  originX: number;
  originY: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  friction: number;
  ease: number;
}

export interface MotionConfig {
  threshold: number; // Pixel difference threshold (0-255)
  gridSize: number; // Size of analysis grid in pixels
  repelForce: number; // Strength of repulsion
  repelRadius: number; // Radius of interaction
}