import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass';
import { CONFIG, AppState } from '../constants';
import { Overlay } from './Overlay';

// Helper to check for MediaPipe global availability
const waitForMediaPipe = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const interval = setInterval(() => {
      attempts++;
      if (window.Hands && window.Camera) {
        clearInterval(interval);
        resolve();
      } else if (attempts > 50) { // 5 seconds timeout
        clearInterval(interval);
        reject(new Error("MediaPipe libraries failed to load."));
      }
    }, 100);
  });
};

export const Scene: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const previewRef = useRef<HTMLVideoElement>(null);

  // State
  const [isLoading, setIsLoading] = useState(true);
  const [loadingText, setLoadingText] = useState('Initializing Vision Engine...');
  const [hasCameraPermission, setHasCameraPermission] = useState(false);
  const [statusText, setStatusText] = useState('Waiting for gesture...');
  const [currentState, setCurrentState] = useState<AppState>(AppState.TREE);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Mutable refs for animation loop to avoid state dependency
  const stateRef = useRef({
    currentState: AppState.TREE,
    handPosition: { x: 0, y: 0 },
    isHandDetected: false,
    time: 0,
  });

  // Three.js objects ref
  const threeRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    composer: EffectComposer;
    treeGroup: THREE.Group;
    snowSystem: THREE.Points;
    particles: THREE.Mesh[];
  } | null>(null);

  const mediaPipeRef = useRef<{
    camera: any;
    hands: any;
  } | null>(null);

  // Initialize Three.js
  useEffect(() => {
    if (!containerRef.current) return;

    const width = window.innerWidth;
    const height = window.innerHeight;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(CONFIG.colors.bg);
    scene.fog = new THREE.FogExp2(CONFIG.colors.bg, 0.015);

    // Camera
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(0, 0, 75);

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    containerRef.current.appendChild(renderer.domElement);

    // Post-processing
    const renderScene = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      CONFIG.bloomStrength,
      CONFIG.bloomRadius,
      CONFIG.bloomThreshold
    );
    const composer = new EffectComposer(renderer);
    composer.addPass(renderScene);
    composer.addPass(bloomPass);

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.15);
    scene.add(ambientLight);

    const spotLight = new THREE.SpotLight(0xffeebb, 30000);
    spotLight.position.set(0, 30, 60);
    spotLight.angle = Math.PI / 6;
    spotLight.penumbra = 0.3;
    spotLight.decay = 2;
    spotLight.distance = 200;
    spotLight.castShadow = true;
    spotLight.shadow.mapSize.width = 1024;
    spotLight.shadow.mapSize.height = 1024;
    scene.add(spotLight);

    const rimLight = new THREE.SpotLight(0x4466aa, 2000);
    rimLight.position.set(-30, 20, -10);
    rimLight.lookAt(0, 0, 0);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0xffaa55, 500, 100);
    fillLight.position.set(-20, -10, 20);
    scene.add(fillLight);

    // Objects
    const treeGroup = new THREE.Group();
    scene.add(treeGroup);

    // Particles
    const particles: THREE.Mesh[] = [];
    const matGold = new THREE.MeshStandardMaterial({
      color: CONFIG.colors.gold,
      emissive: 0xaa7700,
      emissiveIntensity: 0.6,
      roughness: 0.3,
      metalness: 1.0,
    });
    const matRed = new THREE.MeshStandardMaterial({
      color: CONFIG.colors.red,
      roughness: 0.4,
      metalness: 0.8,
      emissive: 0x660011,
      emissiveIntensity: 0.5,
    });
    const matCrystal = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.1,
      metalness: 1.0,
      emissive: 0xffffff,
      emissiveIntensity: 0.2,
    });
    const sphereGeo = new THREE.SphereGeometry(0.35, 16, 16);
    const diamondGeo = new THREE.OctahedronGeometry(0.25);
    const boxGeo = new THREE.BoxGeometry(0.35, 0.35, 0.35);

    for (let i = 0; i < CONFIG.particleCount; i++) {
      let mesh, type;
      const rand = Math.random();

      if (rand < 0.2) {
        mesh = new THREE.Mesh(diamondGeo, matCrystal);
        type = 'crystal';
      } else if (rand < 0.5) {
        mesh = new THREE.Mesh(sphereGeo, matGold);
        type = 'gold';
      } else if (rand < 0.9) {
        const matGreen = new THREE.MeshStandardMaterial({
          color: 0x228833,
          emissive: 0x005500,
          emissiveIntensity: 0.3,
          roughness: 0.8,
          metalness: 0.1,
        });
        mesh = new THREE.Mesh(boxGeo, matGreen);
        type = 'leaf';
      } else {
        mesh = new THREE.Mesh(sphereGeo, matRed);
        type = 'red';
      }

      mesh.castShadow = true;
      mesh.receiveShadow = true;

      const y = (i / CONFIG.particleCount) * CONFIG.treeHeight - CONFIG.treeHeight / 2;
      const radiusAtY = ((CONFIG.treeHeight / 2 - y) / CONFIG.treeHeight) * CONFIG.treeRadius;
      const angle = i * 2.399;

      const treePos = new THREE.Vector3(
        Math.cos(angle) * radiusAtY + (Math.random() - 0.5) * 0.8,
        y,
        Math.sin(angle) * radiusAtY + (Math.random() - 0.5) * 0.8
      );

      // Scatter calculation
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const scatterRadius = type === 'crystal' ? 30 * 2.5 : 30;
      const r = scatterRadius * Math.cbrt(Math.random());

      const scatterPos = new THREE.Vector3(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.sin(phi) * Math.sin(theta),
        r * Math.cos(phi)
      );

      mesh.position.copy(treePos);
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      const randomScale = 0.6 + Math.random() * 0.8;
      mesh.scale.setScalar(randomScale);

      mesh.userData = {
        treePos,
        scatterPos,
        type,
        wobbleSpeed: type === 'crystal' ? Math.random() * 1.0 + 0.2 : Math.random() * 2 + 0.5,
        baseScale: randomScale,
      };

      treeGroup.add(mesh);
      particles.push(mesh);
    }

    // Top Star
    const starShape = new THREE.Shape();
    const starPoints = 5;
    const outerRadius = 1.8;
    const innerRadius = 0.8;
    for (let i = 0; i < starPoints * 2; i++) {
      const angle = (i * Math.PI) / starPoints + Math.PI / 2;
      const radius = i % 2 === 0 ? outerRadius : innerRadius;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (i === 0) starShape.moveTo(x, y);
      else starShape.lineTo(x, y);
    }
    starShape.closePath();
    const starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.5,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 2,
      bevelSize: 0.1,
      bevelThickness: 0.1,
    });
    starGeo.center();
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xffea00,
      emissive: 0xffff00,
      emissiveIntensity: 0.8,
      roughness: 0.4,
      metalness: 0.9,
    });
    const star = new THREE.Mesh(starGeo, starMat);
    const starPos = new THREE.Vector3(0, CONFIG.treeHeight / 2 + 2.0, 0);
    star.position.copy(starPos);
    star.userData = {
      treePos: starPos,
      scatterPos: new THREE.Vector3(0, 25, 0),
      type: 'star',
      wobbleSpeed: 0.2,
      baseScale: 1,
    };
    treeGroup.add(star);
    particles.push(star);

    // Snow
    const snowGeo = new THREE.BufferGeometry();
    const snowVertices = [];
    const snowVelocities = [];
    for (let i = 0; i < CONFIG.snowCount; i++) {
      snowVertices.push(
        (Math.random() - 0.5) * CONFIG.snowRange * 2,
        (Math.random() - 0.5) * CONFIG.snowRange * 2,
        (Math.random() - 0.5) * CONFIG.snowRange * 2
      );
      snowVelocities.push(
        (Math.random() - 0.5) * 0.05,
        Math.random() * 0.1 + 0.05,
        (Math.random() - 0.5) * 0.05
      );
    }
    snowGeo.setAttribute('position', new THREE.Float32BufferAttribute(snowVertices, 3));
    snowGeo.userData = { velocities: snowVelocities };

    // Create snow texture procedurally
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 32, 32);
    }
    const snowTex = new THREE.CanvasTexture(canvas);
    const snowMat = new THREE.PointsMaterial({
      color: 0xffffff,
      map: snowTex,
      transparent: true,
      opacity: 0.8,
      size: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const snowSystem = new THREE.Points(snowGeo, snowMat);
    scene.add(snowSystem);

    threeRef.current = {
      scene,
      camera,
      renderer,
      composer,
      treeGroup,
      snowSystem,
      particles,
    };

    // Animation Loop
    let animationId: number;
    const animate = () => {
      animationId = requestAnimationFrame(animate);
      if (!threeRef.current) return;

      const { composer, treeGroup, snowSystem, particles } = threeRef.current;
      stateRef.current.time += 0.016;

      // Update Snow
      const positions = snowSystem.geometry.attributes.position.array as Float32Array;
      const velocities = snowSystem.geometry.userData.velocities;
      for (let i = 0; i < CONFIG.snowCount; i++) {
        positions[i * 3] += velocities[i * 3];
        positions[i * 3 + 1] -= velocities[i * 3 + 1];
        positions[i * 3 + 2] += velocities[i * 3 + 2];

        if (positions[i * 3 + 1] < -CONFIG.snowRange) {
          positions[i * 3 + 1] = CONFIG.snowRange;
          positions[i * 3] = (Math.random() - 0.5) * CONFIG.snowRange * 2;
          positions[i * 3 + 2] = (Math.random() - 0.5) * CONFIG.snowRange * 2;
        }
      }
      snowSystem.geometry.attributes.position.needsUpdate = true;
      snowSystem.rotation.y += 0.001;

      // Update Group Rotation
      const { currentState: currState, isHandDetected, handPosition } = stateRef.current;

      if (currState !== AppState.TREE) {
        if (isHandDetected) {
          treeGroup.rotation.y += handPosition.x * 0.02;
          treeGroup.rotation.x += (handPosition.y * 0.5 - treeGroup.rotation.x) * 0.05;
        }
      } else {
        treeGroup.rotation.y += 0.005;
        treeGroup.rotation.x += (0 - treeGroup.rotation.x) * 0.05;
      }

      // Update Particles
      particles.forEach((p) => {
        const data = p.userData;
        let target;
        if (currState === AppState.TREE) {
          target = data.treePos;
        } else {
          // Calculate scatter motion
          const scatterBase = data.scatterPos as THREE.Vector3;
          target = scatterBase.clone();
          target.y += Math.sin(stateRef.current.time * data.wobbleSpeed) * 0.5;
        }
        p.position.lerp(target, 0.05);

        if (data.type === 'star') {
          p.rotation.y += 0.01;
          p.rotation.z = 0;
          p.rotation.x = 0;
          p.scale.setScalar(1.0);
        } else {
          p.rotation.x += 0.01;
          p.rotation.y += 0.01;
          p.scale.setScalar(data.baseScale || 1.0);
        }
      });

      composer.render();
    };

    animate();

    // Resize Handler
    const handleResize = () => {
      if (!threeRef.current) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      threeRef.current.camera.aspect = w / h;
      threeRef.current.camera.updateProjectionMatrix();
      threeRef.current.renderer.setSize(w, h);
      threeRef.current.composer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // Initial check for libs
    waitForMediaPipe()
      .then(() => {
        setLoadingText("Ready to start.");
        setIsLoading(false); // Show button
      })
      .catch((e) => {
         setLoadingText("Library load error.");
         console.error(e);
      });

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
      if (containerRef.current && renderer.domElement) {
        containerRef.current.removeChild(renderer.domElement);
      }
      renderer.dispose();
      scene.clear();
    };
  }, []);


  const startCamera = async () => {
    if (!videoRef.current || !previewRef.current) return;

    setIsLoading(true);
    setLoadingText("Starting Camera...");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
      });

      videoRef.current.srcObject = stream;
      previewRef.current.srcObject = stream;
      
      await new Promise<void>((resolve) => {
        if (videoRef.current) {
           videoRef.current.onloadedmetadata = () => {
             videoRef.current?.play();
             previewRef.current?.play();
             resolve();
           };
        }
      });

      // MediaPipe Setup
      const hands = new window.Hands({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
      });

      hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 0,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      hands.onResults((results: any) => {
        if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
          stateRef.current.isHandDetected = true;
          const landmarks = results.multiHandLandmarks[0];

          // Center of palm (approximate using landmark 9)
          const rawX = landmarks[9].x;
          const rawY = landmarks[9].y;

          // Normalize -1 to 1 and mirror
          stateRef.current.handPosition.x = (1 - rawX) * 2 - 1;
          stateRef.current.handPosition.y = -(rawY * 2 - 1);

          // Gesture Logic
          const wrist = landmarks[0];
          const tips = [8, 12, 16, 20];
          let extendedFingers = 0;

          tips.forEach((tipIdx: number) => {
            const tip = landmarks[tipIdx];
            const pip = landmarks[tipIdx - 2];
            const dTip = Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
            const dPip = Math.hypot(pip.x - wrist.x, pip.y - wrist.y);
            if (dTip > dPip * 1.1) extendedFingers++;
          });

          const newState = extendedFingers >= 3 ? AppState.SCATTER : AppState.TREE;
          
          // Update ref state immediately for animation loop
          stateRef.current.currentState = newState;
          
          // Update React state less frequently for UI to avoid jitter? 
          // Actually, React batching handles this okay, but for high freq vision updates,
          // we only update UI when state *changes*.
          setCurrentState((prev) => {
             if (prev !== newState) {
                 setStatusText(newState === AppState.TREE ? '🎄 TREE MODE (FIST)' : '✨ SCATTER MODE (OPEN HAND)');
                 return newState;
             }
             return prev;
          });

        } else {
          stateRef.current.isHandDetected = false;
          // Auto revert if lost hand
          if (stateRef.current.currentState === AppState.SCATTER) {
             stateRef.current.currentState = AppState.TREE;
             setCurrentState(AppState.TREE);
             setStatusText('No hand detected');
          } else {
             setStatusText('No hand detected');
          }
        }
      });

      const camera = new window.Camera(videoRef.current, {
        onFrame: async () => {
          if (videoRef.current) {
            await hands.send({ image: videoRef.current });
          }
        },
        width: 640,
        height: 480,
      });

      camera.start();
      mediaPipeRef.current = { camera, hands };
      
      setHasCameraPermission(true);
      setIsLoading(false);

    } catch (err: any) {
      console.error(err);
      setCameraError(err.message || "Failed to access camera");
      // Keep loading screen up to show error
    }
  };

  return (
    <>
      {/* 3D Container */}
      <div ref={containerRef} className="absolute top-0 left-0 w-full h-full z-0" />
      
      {/* Hidden processing video */}
      <video ref={videoRef} className="absolute top-0 left-0 w-[1px] h-[1px] opacity-0 pointer-events-none" playsInline />
      
      {/* Preview HUD */}
      <video 
        ref={previewRef} 
        className={`absolute top-5 right-5 w-32 h-40 rounded-xl border-2 border-yellow-400/30 object-cover transform scale-x-[-1] z-20 bg-black/50 transition-opacity duration-500 ${hasCameraPermission ? 'opacity-100' : 'opacity-0'}`} 
        playsInline 
        muted 
        autoPlay
      />

      <Overlay 
        isLoading={isLoading}
        loadingText={loadingText}
        onStartCamera={startCamera}
        statusText={statusText}
        currentState={currentState}
        hasCameraPermission={hasCameraPermission}
        cameraError={cameraError}
      />
    </>
  );
};
