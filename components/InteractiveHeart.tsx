import React, { useEffect, useRef, useState } from 'react';
import { Particle, MotionConfig } from '../types';

interface InteractiveHeartProps {
  onError: (msg: string) => void;
}

export const InteractiveHeart: React.FC<InteractiveHeartProps> = ({ onError }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const requestRef = useRef<number>(0);
  
  // Logic refs
  const particlesRef = useRef<Particle[]>([]);
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);
  const motionCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isReady, setIsReady] = useState(false);

  // Configuration
  const PARTICLE_COUNT = 2500;
  const MOTION: MotionConfig = {
    threshold: 30,     // Pixel difference threshold
    gridSize: 15,      // Analyze video in chunks (lower = higher res, slower)
    repelForce: 3.5,   // How hard particles are pushed
    repelRadius: 100,  // Distance of influence
  };

  // Initialize Particles
  const initParticles = (width: number, height: number) => {
    const particles: Particle[] = [];
    const centerX = width / 2;
    const centerY = height / 2;
    
    // Scale heart based on screen size (responsive)
    const scale = Math.min(width, height) / 35; 

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      // Parametric Heart Equation
      // x = 16sin^3(t)
      // y = 13cos(t) - 5cos(2t) - 2cos(3t) - cos(4t)
      
      const t = Math.random() * Math.PI * 2;
      // Randomize 'r' slightly to fill the heart, not just the outline
      // Use sqrt(random) for uniform distribution in a circle-like shape, 
      // though heart is distinct.
      // Let's mix outline and fill.
      const variance = Math.pow(Math.random(), 0.5); // Bias towards edge for better shape definition
      
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)); // Negate Y because canvas Y is down

      // Position
      const targetX = centerX + (hx * scale * variance);
      const targetY = centerY + (hy * scale * variance);

      // Colors: Purple Range (Deep Violet to Bright Fuchsia)
      // Range: 260 (Violet) to 310 (Pink/Magenta)
      const hue = 260 + Math.random() * 50; 
      const lightness = 40 + Math.random() * 40; // 40% to 80%
      const alpha = 0.5 + Math.random() * 0.5;

      particles.push({
        x: Math.random() * width, // Start random on screen
        y: Math.random() * height,
        originX: targetX,
        originY: targetY,
        vx: 0,
        vy: 0,
        size: Math.random() * 2 + 1,
        color: `hsla(${hue}, 90%, ${lightness}%, ${alpha})`,
        friction: 0.92 + Math.random() * 0.04, // 0.92 - 0.96
        ease: 0.03 + Math.random() * 0.04,     // 0.03 - 0.07 (return speed)
      });
    }
    particlesRef.current = particles;
  };

  useEffect(() => {
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { 
            width: { ideal: 640 }, 
            height: { ideal: 480 },
            facingMode: "user" 
          },
          audio: false,
        });

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current?.play();
            setIsReady(true);
            
            // Init offscreen canvas for motion detection
            const mc = document.createElement('canvas');
            // We scale down processing for performance
            mc.width = 128; // Small resolution is enough for motion
            mc.height = 96;
            motionCanvasRef.current = mc;
          };
        }
      } catch (err) {
        console.error(err);
        onError("Camera access denied. Please allow camera access to interact.");
      }
    };

    startCamera();

    return () => {
      // Cleanup stream
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [onError]);

  useEffect(() => {
    if (!isReady) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { alpha: false }); // alpha: false for slight perf boost if full background
    const video = videoRef.current;
    const motionCtx = motionCanvasRef.current?.getContext('2d', { willReadFrequently: true });

    if (!canvas || !ctx || !video || !motionCtx || !motionCanvasRef.current) return;

    // Handle Resize
    const handleResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      initParticles(canvas.width, canvas.height);
    };
    window.addEventListener('resize', handleResize);
    handleResize(); // Initial setup

    const detectMotion = (): { x: number, y: number }[] => {
      const mc = motionCanvasRef.current!;
      const w = mc.width;
      const h = mc.height;

      // Draw video to small canvas (mirroring it to match UX)
      motionCtx.save();
      motionCtx.scale(-1, 1); // Mirror
      motionCtx.drawImage(video, -w, 0, w, h);
      motionCtx.restore();

      const imgData = motionCtx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const length = data.length;
      
      const activePoints: { x: number, y: number }[] = [];
      const xScale = canvas.width / w;
      const yScale = canvas.height / h;

      // Skip pixels optimization
      const stride = 4 * 2; // Check every 2nd pixel (4 channels per pixel)

      if (prevFrameRef.current) {
        for (let i = 0; i < length; i += stride) {
          // Compare luminance roughly (RGB average)
          const rDiff = Math.abs(data[i] - prevFrameRef.current[i]);
          const gDiff = Math.abs(data[i+1] - prevFrameRef.current[i+1]);
          const bDiff = Math.abs(data[i+2] - prevFrameRef.current[i+2]);
          
          if (rDiff + gDiff + bDiff > MOTION.threshold * 3) {
             const pixelIndex = i / 4;
             const mx = pixelIndex % w;
             const my = Math.floor(pixelIndex / w);
             
             // Map back to screen coords
             activePoints.push({
               x: mx * xScale,
               y: my * yScale
             });
          }
        }
      }

      // Store current frame for next comparison
      // We need to copy the data, otherwise we just reference the same buffer
      prevFrameRef.current = new Uint8ClampedArray(data);
      
      return activePoints;
    };

    const animate = () => {
      // 1. Fade background (create trail effect or clear)
      // ctx.fillStyle = 'rgba(0, 0, 0, 0.2)'; // Trails
      // ctx.fillRect(0, 0, canvas.width, canvas.height);
      // Perf: clearRect is faster if no trails needed, but trails look cool.
      // Let's use solid clear for cleaner look with high particle count.
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // 2. Get Motion
      const motionPoints = detectMotion();

      // Optimize Motion: Downsample active points if too many to prevent lag
      // Just taking a random subset if > 50 points
      const maxMotionPoints = 40;
      let effectiveMotionPoints = motionPoints;
      if (motionPoints.length > maxMotionPoints) {
        effectiveMotionPoints = [];
        const step = Math.floor(motionPoints.length / maxMotionPoints);
        for(let i=0; i<motionPoints.length; i+=step) {
          effectiveMotionPoints.push(motionPoints[i]);
        }
      }

      // 3. Update & Draw Particles
      // Add Glow Effect
      ctx.globalCompositeOperation = 'lighter'; // Additive blending for glow

      particlesRef.current.forEach(p => {
        // Physics: Spring to Origin
        const dxOrigin = p.originX - p.x;
        const dyOrigin = p.originY - p.y;
        
        p.vx += dxOrigin * p.ease;
        p.vy += dyOrigin * p.ease;

        // Physics: Repel from Motion
        for (const mp of effectiveMotionPoints) {
            const dx = p.x - mp.x;
            const dy = p.y - mp.y;
            const distSq = dx*dx + dy*dy;
            const minDistSq = MOTION.repelRadius * MOTION.repelRadius;

            if (distSq < minDistSq) {
                const dist = Math.sqrt(distSq);
                const force = (MOTION.repelRadius - dist) / MOTION.repelRadius; // 0 to 1
                
                // Repel vector
                const angle = Math.atan2(dy, dx);
                const push = force * MOTION.repelForce * 10; // Multiplier

                p.vx += Math.cos(angle) * push;
                p.vy += Math.sin(angle) * push;
            }
        }

        // Physics: Friction
        p.vx *= p.friction;
        p.vy *= p.friction;

        // Update Position
        p.x += p.vx;
        p.y += p.vy;

        // Draw
        ctx.beginPath();
        ctx.fillStyle = p.color;
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.globalCompositeOperation = 'source-over'; // Reset

      requestRef.current = requestAnimationFrame(animate);
    };

    requestRef.current = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(requestRef.current);
    };
  }, [isReady]);

  return (
    <>
      <video 
        ref={videoRef} 
        className="hidden" 
        playsInline 
        muted 
      />
      <canvas 
        ref={canvasRef} 
        className="block fixed inset-0 touch-none"
      />
      
      {/* Overlay UI for context */}
      <div className="fixed top-4 left-4 z-50 pointer-events-none">
        <div className="flex items-center gap-2">
           <div className="w-2 h-2 rounded-full bg-purple-500 animate-pulse"></div>
           <span className="text-white/50 text-xs uppercase tracking-wider font-mono">Camera Active</span>
        </div>
      </div>
    </>
  );
};