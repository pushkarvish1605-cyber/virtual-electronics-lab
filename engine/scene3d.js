class Circuit3DScene {
  constructor() {
    this.THREE = null;
    this.container = null;
    this.hotspotLayer = null;
    this.leaderSvg = null;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.resizeObserver = null;

    this.boardGroup = null;
    this.compGroup = null;
    this.wireGroup = null;
    this.flowGroup = null;
    this.breadboardGroup = null;
    this.microEntries = new Map();
    this.compMeshes = new Map();
    this.pinMeshes = new Map();
    this.flowItems = [];
    this.wireEntries = [];
    this.boardTraceFlow = null;
    this.txLedMat = null;
    this.txFlashUntil = 0;

    // Silky-smooth frame-rate independent camera with log-radius zooming
    this.camSpherical = { theta: 0.24, phi: 0.7, logRadius: Math.log(5.6) };
    this.camTarget = { x: 0, y: 0.14, z: 0 };
    this.desiredSpherical = { theta: 0.24, phi: 0.7, logRadius: Math.log(5.6) };
    this.desiredTarget = { x: 0, y: 0.14, z: 0 };
    this.maxCameraRadius = 16;

    // Frame-accumulated drag velocity (zero sub-ms spikes)
    this.dragAccum = { theta: 0, phi: 0, panX: 0, panZ: 0 };
    this.velocity = { theta: 0, phi: 0 };
    this.panVelocity = { x: 0, z: 0 };
    this.zoomVelocity = 0;

    this.isDragging = false;
    this.isPanning = false;
    this.lastMouse = { x: 0, y: 0 };
    this.dragDist = 0;
    this._pinchDist = 0;

    this.selectedMicroId = null;
    this.hoveredMicroId = null;
    this.selectedCompId = null;
    this.hoveredCompId = null;
    this.exploreOnly = false;
    this.exploded = false;
    this.showHotspots = false;
    this.showLabels = false;
    this.compLabelEls = new Map();
    this.floorMesh = null;
    this.gridTexLight = null;
    this.gridTexDark = null;
    this.showWires = true;
    this.showFlow = true;
    this.onSelectMicro = null;
    this.onHoverMicro = null;
    this.onSelectComp = null;
    this.onHoverComp = null;
    this.compLabelEl = null;
    this.currentProject = null;
    this.currentBoard = null;
    this.fallbackMode = false;
    this.fallbackCanvas = null;
    this.lastFrameTime = performance.now();
    this.clockStart = performance.now();

    this._roundedGeoCache = new Map();
    this._outlineMat = null;
    this._projVec = null;
    this._wakeUntil = performance.now() + 1200;
    this._lastHoverTime = 0;
  }

  _isMobilePerf() {
    if (typeof window === "undefined") return false;
    return window.innerWidth <= 820 || (window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  }

  wake(durationMs = 700) {
    this._wakeUntil = Math.max(this._wakeUntil || 0, performance.now() + durationMs);
  }

  damp(current, target, lambda, dt) {
    return current + (target - current) * (1 - Math.exp(-lambda * dt));
  }

  async init(container, hotspotLayer, callbacks) {
    this.container = container;
    this.hotspotLayer = hotspotLayer;
    this.leaderSvg = document.getElementById("leader-svg");
    this.onSelectMicro = callbacks.onSelectMicro;
    this.onHoverMicro = callbacks.onHoverMicro;
    this.onSelectComp = callbacks.onSelectComp;
    this.onHoverComp = callbacks.onHoverComp;

    try {
      const THREE = await import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js");
      this.THREE = THREE;
      this.initWebGL(THREE);
    } catch (err) {
      console.warn("Three.js CDN unavailable, using built-in 3D Canvas renderer:", err);
      this.fallbackMode = true;
      this.initFallbackCanvas();
    }
  }

  // Crisp Learn-Arduino CAD dark-ink edge outline helper
  addCadOutline(mesh, opacity = 0.36) {
    const THREE = this.THREE;
    if (!mesh || !mesh.geometry) return;
    if (!this._outlineMat) {
      this._outlineMat = new THREE.LineBasicMaterial({ color: "#1c1917", transparent: true, opacity });
    }
    const mat = opacity === 0.36
      ? this._outlineMat
      : new THREE.LineBasicMaterial({ color: "#1c1917", transparent: true, opacity });
    const edges = new THREE.EdgesGeometry(mesh.geometry, 28);
    const lines = new THREE.LineSegments(edges, mat);
    lines.raycast = () => {};
    mesh.add(lines);
  }

  createStudioGridTexture(THREE, darkMode = false) {
    const size = 512;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = darkMode ? "#0f172a" : "#f4f6f9";
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = darkMode ? "#1e293b" : "#e2e8f0";
    ctx.lineWidth = 1;
    for (let i = 0; i <= size; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
    }

    ctx.strokeStyle = darkMode ? "#263449" : "#cbd5e1";
    ctx.lineWidth = 1.6;
    for (let i = 0; i <= size; i += 128) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
    }

    ctx.strokeStyle = darkMode ? "#334155" : "#94a3b8";
    ctx.lineWidth = 1.8;
    for (let x = 0; x <= size; x += 128) {
      for (let y = 0; y <= size; y += 128) {
        ctx.beginPath();
        ctx.moveTo(x - 5, y); ctx.lineTo(x + 5, y);
        ctx.moveTo(x, y - 5); ctx.lineTo(x, y + 5);
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(18, 18);
    tex.anisotropy = 8;
    return tex;
  }

  createStudioEnvironment(THREE, renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color("#e8eef6");

    const topPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide })
    );
    topPanel.position.set(0, 6, 0);
    topPanel.rotation.x = Math.PI / 2;
    envScene.add(topPanel);

    const warmBounce = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 8),
      new THREE.MeshBasicMaterial({ color: "#fde68a", side: THREE.DoubleSide })
    );
    warmBounce.position.set(6, 2.5, 4);
    warmBounce.lookAt(0, 0, 0);
    envScene.add(warmBounce);

    const coolPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 8),
      new THREE.MeshBasicMaterial({ color: "#bae6fd", side: THREE.DoubleSide })
    );
    coolPanel.position.set(-6, 2.5, -5);
    coolPanel.lookAt(0, 0, 0);
    envScene.add(coolPanel);

    const rt = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    return rt.texture;
  }

  syncTheme() {
    if (!this.scene || !this.THREE) return;
    this.wake(300);
    const isDark = document.documentElement.classList.contains("dark");
    const bgHex = isDark ? "#0d131d" : "#f4f6f9";
    this.scene.background = new this.THREE.Color(bgHex);
    if (this.scene.fog) this.scene.fog.color.set(bgHex);
    if (this.floorMesh) {
      if (isDark && !this.gridTexDark) this.gridTexDark = this.createStudioGridTexture(this.THREE, true);
      if (!isDark && !this.gridTexLight) this.gridTexLight = this.createStudioGridTexture(this.THREE, false);
      this.floorMesh.material.map = isDark ? this.gridTexDark : this.gridTexLight;
      this.floorMesh.material.needsUpdate = true;
    }
  }

  initWebGL(THREE) {
    const isSmall = this._isMobilePerf() || (this.container.clientWidth || 800) < 720;
    const isDark = document.documentElement.classList.contains("dark");
    const bgHex = isDark ? "#0d131d" : "#f4f6f9";

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.Fog(bgHex, 20, 40);

    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 600;
    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 100);
    this._projVec = new THREE.Vector3();

    this.renderer = new THREE.WebGLRenderer({ antialias: !isSmall || (window.devicePixelRatio || 1) <= 1.5, powerPreference: "high-performance" });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSmall ? 1.25 : 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = isSmall ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
    if (isSmall) {
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.style.touchAction = "none";
    this.container.appendChild(this.renderer.domElement);

    try {
      this.scene.environment = this.createStudioEnvironment(THREE, this.renderer);
      this.scene.environmentIntensity = 0.85;
    } catch (_) {}

    const hemi = new THREE.HemisphereLight("#fffdf8", "#cbd5e1", 1.15);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight("#fffaf0", 1.45);
    keyLight.position.set(5, 11, 6);
    keyLight.castShadow = true;
    const shadowSize = isSmall ? 512 : 2048;
    keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 28;
    keyLight.shadow.camera.left = -9;
    keyLight.shadow.camera.right = 9;
    keyLight.shadow.camera.top = 9;
    keyLight.shadow.camera.bottom = -9;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight("#e0f2fe", 0.68);
    fillLight.position.set(-6, 5, -5);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight("#fef3c7", 0.42);
    rimLight.position.set(0, 4, -8);
    this.scene.add(rimLight);

    this.gridTexLight = this.createStudioGridTexture(THREE, false);
    if (isDark) this.gridTexDark = this.createStudioGridTexture(THREE, true);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(54, 54),
      new THREE.MeshStandardMaterial({ map: isDark ? this.gridTexDark : this.gridTexLight, roughness: 0.9, metalness: 0.02 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.02;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.floorMesh = floor;

    if (!this._themeObserver && typeof MutationObserver !== "undefined") {
      this._themeObserver = new MutationObserver(() => this.syncTheme());
      this._themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    }

    this.boardGroup = new THREE.Group();
    this.breadboardGroup = new THREE.Group();
    this.compGroup = new THREE.Group();
    this.wireGroup = new THREE.Group();
    this.flowGroup = new THREE.Group();
    this.scene.add(this.boardGroup);
    this.scene.add(this.breadboardGroup);
    this.scene.add(this.compGroup);
    this.scene.add(this.wireGroup);
    this.scene.add(this.flowGroup);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    this.bindInputEvents(this.renderer.domElement);
    this.observeContainerResize();
    this.lastFrameTime = performance.now();
    this.animate();
  }

  initFallbackCanvas() {
    const canvas = document.createElement("canvas");
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    this.container.appendChild(canvas);
    this.fallbackCanvas = canvas;
    this.bindInputEvents(canvas);
    this.observeContainerResize();
    this.animateFallback();
  }

  bindInputEvents(dom) {
    dom.addEventListener("mousedown", (e) => {
      this.wake(800);
      this.isDragging = true;
      this.isPanning = e.button === 2 || e.shiftKey;
      this.lastMouse = { x: e.clientX, y: e.clientY };
      this.dragDist = 0;
      this.velocity.theta = 0;
      this.velocity.phi = 0;
      this.panVelocity.x = 0;
      this.panVelocity.z = 0;
      this.dragAccum = { theta: 0, phi: 0, panX: 0, panZ: 0 };
    });

    dom.addEventListener("contextmenu", (e) => e.preventDefault());

    dom.addEventListener("dblclick", (e) => {
      if (e.target === dom) this.resetCamera();
    });

    dom.addEventListener("touchstart", (e) => {
      this.wake(800);
      if (e.touches.length === 1) {
        this.isDragging = true;
        this.isPanning = false;
        this._pinchDist = 0;
        this.lastMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        this.dragDist = 0;
        this.velocity.theta = 0;
        this.velocity.phi = 0;
        this.dragAccum = { theta: 0, phi: 0, panX: 0, panZ: 0 };
      } else if (e.touches.length === 2) {
        this.isDragging = false;
        this._pinchDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
      }
    }, { passive: false });

    const handleMove = (clientX, clientY) => {
      if (!this.isDragging) return;
      const dx = clientX - this.lastMouse.x;
      const dy = clientY - this.lastMouse.y;
      this.dragDist += Math.hypot(dx, dy);
      this.lastMouse = { x: clientX, y: clientY };

      const radius = Math.exp(this.desiredSpherical.logRadius);
      if (this.isPanning) {
        const panScale = radius * 0.0014;
        const cos = Math.cos(this.desiredSpherical.theta);
        const sin = Math.sin(this.desiredSpherical.theta);
        const panDx = -(dx * cos + dy * sin) * panScale;
        const panDz = -(-dx * sin + dy * cos) * panScale;
        this.desiredTarget.x += panDx;
        this.desiredTarget.z += panDz;
        this.dragAccum.panX += panDx;
        this.dragAccum.panZ += panDz;
      } else {
        const thetaDelta = -dx * 0.0058;
        const phiDelta = -dy * 0.0058;
        this.desiredSpherical.theta += thetaDelta;
        this.desiredSpherical.phi = Math.max(0.16, Math.min(1.44, this.desiredSpherical.phi + phiDelta));
        this.dragAccum.theta += thetaDelta;
        this.dragAccum.phi += phiDelta;
      }
    };

    window.addEventListener("mousemove", (e) => {
      if (this.isDragging) {
        this.wake(600);
        handleMove(e.clientX, e.clientY);
      } else if (!this.fallbackMode && this.container?.offsetParent !== null) {
        const now = performance.now();
        if (now - this._lastHoverTime > 45) {
          this._lastHoverTime = now;
          this.updateHover(e);
        }
      }
    }, { passive: true });

    window.addEventListener("touchmove", (e) => {
      this.wake(700);
      if (e.touches.length === 2 && this._pinchDist > 0) {
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        const factor = this._pinchDist / Math.max(10, dist);
        this.zoomBy(factor);
        this._pinchDist = dist;
      } else if (this.isDragging && e.touches.length === 1) {
        handleMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });

    const handleRelease = (e) => {
      if (this.isDragging && this.dragDist < 5 && e && e.target === dom) {
        this.handleCanvasClick(e);
      }
      this.isDragging = false;
      this.isPanning = false;
    };

    window.addEventListener("mouseup", handleRelease);
    window.addEventListener("touchend", (e) => {
      if (this.isDragging && this.dragDist < 8 && e.changedTouches?.length === 1 && e.target === dom) {
        this.handleCanvasClick(e.changedTouches[0]);
      }
      this.isDragging = false;
      this.isPanning = false;
      this._pinchDist = 0;
    });

    dom.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        this.wake(800);
        let dy = e.deltaY;
        if (e.deltaMode === 1) dy *= 32;
        else if (e.deltaMode === 2) dy *= 400;
        dy = Math.max(-160, Math.min(160, dy));

        this.zoomVelocity += dy * 0.0042;
        this.zoomVelocity = Math.max(-2.6, Math.min(2.6, this.zoomVelocity));
      },
      { passive: false }
    );

    window.addEventListener("keydown", (e) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
      const k = e.key.toLowerCase();
      this.wake(600);
      if (k === "q") this.turnBy(Math.PI / 2);
      else if (k === "e") this.turnBy(-Math.PI / 2);
      else if (k === "w") this.desiredTarget.z -= 0.25;
      else if (k === "s") this.desiredTarget.z += 0.25;
      else if (k === "a") this.desiredTarget.x -= 0.25;
      else if (k === "d") this.desiredTarget.x += 0.25;
      else if (k === "=" || k === "+") this.zoomBy(0.84);
      else if (k === "-" || k === "_") this.zoomBy(1.19);
      else if (k === "r") this.resetCamera();
      else if (k === "escape") {
        this.selectedMicroId = null;
        this.refreshHotspotClasses();
        this.resetCamera();
      }
    });
  }

  turnBy(deltaTheta) {
    this.desiredSpherical.theta += deltaTheta;
    this.wake(700);
  }

  zoomBy(factor) {
    const minLog = Math.log(1.9);
    const maxLog = Math.log(Math.max(16.0, this.maxCameraRadius || 16));
    this.desiredSpherical.logRadius = Math.max(
      minLog,
      Math.min(maxLog, this.desiredSpherical.logRadius + Math.log(factor))
    );
    this.wake(700);
  }

  setHotspotsVisible(visible) {
    this.showHotspots = visible;
    if (this.hotspotLayer) this.hotspotLayer.style.display = "block";
    if (this.leaderSvg) this.leaderSvg.style.display = visible ? "block" : "none";
    this.wake(300);
  }

  setLabelsVisible(visible) {
    this.showLabels = Boolean(visible);
    if (this.hotspotLayer) this.hotspotLayer.style.display = "block";
    this.wake(300);
  }

  setWiresVisible(visible) {
    this.showWires = visible;
    if (this.wireGroup) this.wireGroup.visible = visible;
    this.wake(300);
  }

  setFlowVisible(visible) {
    this.showFlow = visible;
    if (this.flowGroup) this.flowGroup.visible = visible;
    this.wake(300);
  }

  flashTxLed() {
    this.txFlashUntil = performance.now() + 140;
    this.wake(240);
  }

  setExploded(val) {
    this.exploded = val;
    this.wake(700);
  }

  setSelectedComp(id) {
    this.selectedCompId = id || null;
    this.wake(300);
  }

  setExploreOnly(val) {
    this.exploreOnly = Boolean(val);
    if (this.breadboardGroup) this.breadboardGroup.visible = !this.exploreOnly;
    if (this.compGroup) this.compGroup.visible = !this.exploreOnly;
    if (this.wireGroup) this.wireGroup.visible = !this.exploreOnly && this.showWires;
    if (this.flowGroup) this.flowGroup.visible = !this.exploreOnly && this.showFlow;
  }

  getBreadboardCenterX(project, board) {
    if (this.exploreOnly) return 0.0;
    const seated = Boolean(board?.pluggable && project?.boardPlacement?.mode === "breadboard");
    return seated ? 0.0 : 2.9;
  }

  bbGridTo3D(gx, gy, project, board) {
    const P3 = 0.16;
    const cx = this.getBreadboardCenterX(project, board);
    return {
      x: cx + (gx - 31) * P3,
      z: (gy - 9.5) * P3
    };
  }

  resetCamera() {
    const w = this.container?.clientWidth || 1000;
    const h = this.container?.clientHeight || 800;
    const aspect = Math.max(0.2, w / h);
    const verticalFov = this.THREE && this.camera
      ? this.THREE.MathUtils.degToRad(this.camera.fov)
      : (36 * Math.PI) / 180;
    const tangentVertical = Math.tan(verticalFov / 2);
    const tangentHorizontal = tangentVertical * aspect;
    const defaultTheta = this.exploreOnly ? 0.36 : 0.18;
    const defaultPhi = this.exploreOnly ? 0.78 : 0.68;
    let fitRadius;
    let target = { x: this.exploreOnly ? 0 : -0.4, y: 0.16, z: 0 };

    if (this.THREE) {
      const groups = this.exploreOnly
        ? [this.boardGroup]
        : [this.boardGroup, this.breadboardGroup, this.compGroup, this.wireGroup];
      const bounds = new this.THREE.Box3().makeEmpty();
      groups.filter(Boolean).forEach((group) => {
        const groupBounds = new this.THREE.Box3().setFromObject(group);
        if (!groupBounds.isEmpty()) bounds.union(groupBounds);
      });

      if (!bounds.isEmpty()) {
        const center = bounds.getCenter(new this.THREE.Vector3());
        const sinPhi = Math.sin(defaultPhi);
        const toCamera = new this.THREE.Vector3(
          sinPhi * Math.sin(defaultTheta),
          Math.cos(defaultPhi),
          sinPhi * Math.cos(defaultTheta)
        );
        const viewRight = new this.THREE.Vector3(Math.cos(defaultTheta), 0, -Math.sin(defaultTheta));
        const viewUp = new this.THREE.Vector3(
          -Math.cos(defaultPhi) * Math.sin(defaultTheta),
          sinPhi,
          -Math.cos(defaultPhi) * Math.cos(defaultTheta)
        );
        const corners = [
          [bounds.min.x, bounds.min.y, bounds.min.z], [bounds.min.x, bounds.min.y, bounds.max.z],
          [bounds.min.x, bounds.max.y, bounds.min.z], [bounds.min.x, bounds.max.y, bounds.max.z],
          [bounds.max.x, bounds.min.y, bounds.min.z], [bounds.max.x, bounds.min.y, bounds.max.z],
          [bounds.max.x, bounds.max.y, bounds.min.z], [bounds.max.x, bounds.max.y, bounds.max.z]
        ];
        let requiredDistance = 0;
        corners.forEach(([x, y, z]) => {
          const offset = new this.THREE.Vector3(x, y, z).sub(center);
          const depthTowardCamera = offset.dot(toCamera);
          const projectedX = Math.abs(offset.dot(viewRight));
          const projectedY = Math.abs(offset.dot(viewUp));
          requiredDistance = Math.max(
            requiredDistance,
            depthTowardCamera + 1.16 * projectedX / Math.max(0.05, tangentHorizontal),
            depthTowardCamera + 1.16 * projectedY / Math.max(0.05, tangentVertical)
          );
        });
        // Frame the actual projected corners with a small margin instead of fitting a large
        // bounding sphere, which made wide breadboards look unnecessarily tiny.
        fitRadius = Math.max(2.2, requiredDistance + 0.4);
        target = { x: center.x, y: center.y, z: center.z };
      }
    }

    if (!Number.isFinite(fitRadius)) {
      const effectiveTangent = Math.tan(verticalFov / 2) * Math.min(1, aspect);
      const seated = Boolean(this.currentBoard?.pluggable && this.currentProject?.boardPlacement?.mode === "breadboard");
      const targetSpan = this.exploreOnly ? 2.7 : seated ? 5.1 : 6.0;
      fitRadius = targetSpan / Math.max(0.08, effectiveTangent);
    }

    this.maxCameraRadius = Math.max(16, fitRadius * 1.5);
    this.desiredSpherical = { theta: defaultTheta, phi: defaultPhi, logRadius: Math.log(fitRadius) };
    this.desiredTarget = target;
    if (this.camera) {
      this.camera.far = Math.max(100, fitRadius * 5);
      this.camera.updateProjectionMatrix();
    }
    if (this.scene?.fog) {
      this.scene.fog.near = Math.max(19, fitRadius * 1.2);
      this.scene.fog.far = Math.max(38, fitRadius * 2.2);
    }
    this.velocity.theta = 0;
    this.velocity.phi = 0;
    this.panVelocity.x = 0;
    this.panVelocity.z = 0;
    this.zoomVelocity = 0;
    this.wake(800);
  }

  observeContainerResize() {
    const resizeAndFit = () => {
      const width = this.container?.clientWidth || 0;
      const height = this.container?.clientHeight || 0;
      if (!width || !height) return;
      this.resize();
      if (this.currentBoard && this.currentProject) this.resetCamera();
    };

    if (typeof ResizeObserver !== "undefined" && this.container) {
      this.resizeObserver?.disconnect();
      this.resizeObserver = new ResizeObserver(() => resizeAndFit());
      this.resizeObserver.observe(this.container);
    } else {
      window.addEventListener("resize", resizeAndFit);
    }
  }

  focusMicroComponent(id) {
    this.selectedMicroId = id;
    const entry = this.microEntries.get(id);
    if (entry && !this.fallbackMode) {
      const bx = this.boardGroup.position.x;
      const lift = this.exploded ? 0.56 : 0;
      this.desiredTarget = {
        x: bx + entry.mc.pos[0],
        y: entry.baseY + lift + 0.08,
        z: entry.mc.pos[2]
      };
      this.desiredSpherical.logRadius = Math.min(this.desiredSpherical.logRadius, Math.log(3.65));
      this.zoomVelocity = 0;
    }
    this.refreshHotspotClasses();
    this.wake(800);
  }

  refreshHotspotClasses() {
    this.microEntries.forEach((entry, id) => {
      if (entry.hotspotEl) {
        entry.hotspotEl.classList.toggle("active", id === this.selectedMicroId);
      }
    });
  }

  updateHover(e) {
    if (!this.renderer || !this.raycaster) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const hitTargets = Array.from(this.microEntries.values()).map((v) => v.hitMesh);
    const hits = this.raycaster.intersectObjects(hitTargets, false);
    const nextHover = hits.length > 0 ? hits[0].object.userData.microId : null;
    this.hoveredMicroId = nextHover;

    let nextCompHover = null;
    if (!nextHover && !this.exploreOnly && this.compGroup) {
      const compHits = this.raycaster.intersectObjects(this.compGroup.children, true);
      if (compHits.length > 0) {
        let obj = compHits[0].object;
        while (obj && !obj.userData?.compId) obj = obj.parent;
        if (obj?.userData?.compId) nextCompHover = obj.userData.compId;
      }
    }
    this.hoveredCompId = nextCompHover;

    this.renderer.domElement.style.cursor = (nextHover || nextCompHover) ? "pointer" : "grab";
    if (this.onHoverMicro) {
      this.onHoverMicro(nextHover ? hits[0].object.userData.microName : null);
    }
    if (this.onHoverComp) {
      this.onHoverComp(nextCompHover);
    }
  }

  handleCanvasClick(e) {
    if (this.fallbackMode) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const hitTargets = Array.from(this.microEntries.values()).map((v) => v.hitMesh);
    const hits = this.raycaster.intersectObjects(hitTargets, false);
    if (hits.length > 0) {
      const microId = hits[0].object.userData.microId;
      this.selectedCompId = null;
      this.focusMicroComponent(microId);
      if (this.onSelectMicro) this.onSelectMicro(microId);
      return;
    }

    if (!this.exploreOnly && this.compGroup) {
      const compHits = this.raycaster.intersectObjects(this.compGroup.children, true);
      if (compHits.length > 0) {
        let obj = compHits[0].object;
        while (obj && !obj.userData?.compId) obj = obj.parent;
        if (obj?.userData?.compId) {
          this.selectedMicroId = null;
          this.selectedCompId = obj.userData.compId;
          this.refreshHotspotClasses();
          if (this.onSelectComp) this.onSelectComp(obj.userData.compId);
          return;
        }
      }
    }
  }

  resize() {
    if (!this.container) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    if (this.fallbackCanvas) {
      this.fallbackCanvas.width = w;
      this.fallbackCanvas.height = h;
    }
    if (this.renderer && this.camera) {
      const isSmall = this._isMobilePerf() || w < 720;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSmall ? 1.25 : 1.75));
      this.renderer.setSize(w, h);
      this.wake(400);
    }
  }

  clearGroup(group) {
    if (!group) return;
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  syncProject(project, board) {
    this.currentProject = project;
    this.currentBoard = board;
    if (this.fallbackMode) {
      this.buildFallbackHotspots(board);
      return;
    }
    if (!this.THREE) return;

    this.buildBoard3D(board, project);
    if (this.exploreOnly) {
      this.clearGroup(this.breadboardGroup);
      this.clearGroup(this.compGroup);
      this.clearGroup(this.wireGroup);
      this.clearGroup(this.flowGroup);
      if (this.breadboardGroup) this.breadboardGroup.visible = false;
      if (this.compGroup) this.compGroup.visible = false;
      if (this.wireGroup) this.wireGroup.visible = false;
      if (this.flowGroup) this.flowGroup.visible = false;
    } else {
      if (this.breadboardGroup) this.breadboardGroup.visible = true;
      if (this.compGroup) this.compGroup.visible = true;
      this.buildBreadboard3D(project, board);
      this.buildComponents3D(project, board);
      this.buildWires3D(project, board);
    }
    this.updateLive(project, board);
    if (this.renderer?.shadowMap && !this.renderer.shadowMap.autoUpdate) {
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.wake(900);
  }

  createRoundedPcbGeometry(THREE, w, h, d, r = 0.09) {
    const key = `${w}_${h}_${d}_${r}`;
    if (this._roundedGeoCache.has(key)) return this._roundedGeoCache.get(key);

    const shape = new THREE.Shape();
    const hw = w / 2;
    const hd = d / 2;
    shape.moveTo(-hw + r, -hd);
    shape.lineTo(hw - r, -hd);
    shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
    shape.lineTo(hw, hd - r);
    shape.quadraticCurveTo(hw, hd, hw - r, hd);
    shape.lineTo(-hw + r, hd);
    shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
    shape.lineTo(-hw, -hd + r);
    shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: h,
      bevelEnabled: false,
      curveSegments: 8
    });
    geo.rotateX(Math.PI / 2);
    geo.translate(0, h, 0);

    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      uv.setXY(i, (x + hw) / w, 1 - (z + hd) / d);
    }
    uv.needsUpdate = true;
    this._roundedGeoCache.set(key, geo);
    return geo;
  }

  createPcbTexture(THREE, board) {
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = board.pcbColor || "#0c5a78";
    ctx.fillRect(0, 0, 2048, 1024);

    // Subtle ground-plane hatch & glossy solder-mask sheen gradient
    const grad = ctx.createLinearGradient(0, 0, 2048, 1024);
    grad.addColorStop(0, "rgba(255,255,255,0.06)");
    grad.addColorStop(0.5, "rgba(0,0,0,0.03)");
    grad.addColorStop(1, "rgba(255,255,255,0.04)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 2048, 1024);

    // Realistic angled copper PCB traces radiating from center to pins
    ctx.strokeStyle = "rgba(255, 255, 255, 0.11)";
    ctx.lineWidth = 5;
    for (let i = 0; i < 24; i++) {
      const x = 180 + i * 72;
      ctx.beginPath();
      ctx.moveTo(x, 78); ctx.lineTo(x, 220); ctx.lineTo(x + (i % 2 ? 42 : -42), 340);
      ctx.lineTo(1024 + (i - 12) * 26, 460);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x, 946); ctx.lineTo(x, 804); ctx.lineTo(x + (i % 2 ? -42 : 42), 684);
      ctx.lineTo(1024 + (i - 12) * 26, 564);
      ctx.stroke();
    }

    // Gold/copper micro-vias
    for (let v = 0; v < 46; v++) {
      const vx = 200 + ((v * 173) % 1640);
      const vy = 150 + ((v * 281) % 724);
      ctx.fillStyle = "rgba(234, 179, 8, 0.55)";
      ctx.beginPath(); ctx.arc(vx, vy, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#090d16";
      ctx.beginPath(); ctx.arc(vx, vy, 2.8, 0, Math.PI * 2); ctx.fill();
    }

    ctx.strokeStyle = "rgba(255, 255, 255, 0.82)";
    ctx.lineWidth = 6;
    ctx.strokeRect(30, 30, 1988, 964);

    if (board.id === "arduino_uno") {
      ctx.fillStyle = "rgba(255,255,255,0.96)";
      ctx.font = "bold 74px sans-serif";
      ctx.fillText("UNO", 1120, 355);
      ctx.font = "bold 36px monospace";
      ctx.fillText("ARDUINO R3", 1120, 408);
      ctx.strokeStyle = "rgba(255,255,255,0.72)";
      ctx.lineWidth = 4;
      ctx.strokeRect(680, 118, 860, 48);
      ctx.strokeRect(540, 840, 1080, 48);
      ctx.font = "bold 28px monospace";
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.fillText("DIGITAL (PWM ~)", 760, 152);
      ctx.fillText("POWER", 610, 874);
      ctx.fillText("ANALOG IN", 1260, 874);
      ctx.fillText("ON", 1530, 330);
      ctx.fillText("L", 944, 320);
      ctx.fillText("TX", 816, 260);
      ctx.fillText("RX", 816, 320);
      ctx.fillText("MADE IN ITALY", 620, 740);
    } else if (board.id === "rpi4") {
      ctx.fillStyle = "rgba(255,255,255,0.96)";
      ctx.font = "bold 46px sans-serif";
      ctx.fillText("Raspberry Pi 4 Model B", 630, 308);
      ctx.font = "bold 26px monospace";
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.fillText("(c) Raspberry Pi 2018", 660, 352);
      ctx.fillText("GPIO 40-PIN", 450, 152);
      ctx.fillText("DISPLAY", 210, 520);
      ctx.fillText("CAMERA", 964, 660);
      ctx.fillText("POWER IN", 310, 916);
      ctx.fillText("HDMI0   HDMI1", 700, 916);
      // Iconic silkscreen Raspberry logo silhouette
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.ellipse(420, 560, 52, 66, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (board.id === "pico") {
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      ctx.font = "bold 44px sans-serif";
      ctx.fillText("Raspberry Pi Pico (c) 2020", 490, 345);
      ctx.font = "bold 26px monospace";
      ctx.fillText("BOOTSEL", 410, 265);
      ctx.fillText("DEBUG", 140, 800);
      // Castellated gold edge pads along top and bottom borders
      for (let i = 0; i < 20; i++) {
        const cx = 190 + (i / 19) * 1670;
        ctx.fillStyle = "#eab308";
        ctx.fillRect(cx - 18, 0, 36, 48);
        ctx.fillRect(cx - 18, 976, 36, 48);
        ctx.fillStyle = "#0b5e2e";
        ctx.beginPath(); ctx.arc(cx, 12, 12, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx, 1012, 12, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.ellipse(1340, 512, 72, 92, 0, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
      ctx.font = "bold 46px monospace";
      ctx.fillText(board.name.toUpperCase(), 620, 496);
      ctx.font = "bold 28px monospace";
      ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
      ctx.fillText(board.chip, 620, 548);
      if (board.id === "esp32") {
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.font = "bold 24px monospace";
        ctx.fillText("EN", 1590, 290);
        ctx.fillText("BOOT", 1575, 760);
        ctx.fillText("PWR", 1420, 665);
        ctx.fillText("IO2", 1070, 665);
      } else if (board.id === "esp8266") {
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.font = "bold 24px monospace";
        ctx.fillText("RST", 1590, 290);
        ctx.fillText("FLASH", 1565, 760);
        ctx.fillText("NodeMCU V2", 1120, 320);
      }
    }

    const drawPinPads = (pins, yPos, textOffset) => {
      pins.forEach((pin, idx) => {
        const x = 240 + (idx / Math.max(1, pins.length - 1)) * 1568;
        ctx.fillStyle = idx === 0 ? "#fde047" : "#eab308";
        if (idx === 0) ctx.fillRect(x - 16, yPos - 16, 32, 32);
        else { ctx.beginPath(); ctx.arc(x, yPos, 17, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = "#090d16";
        ctx.beginPath(); ctx.arc(x, yPos, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.96)";
        ctx.font = "bold 22px monospace";
        ctx.save();
        ctx.translate(x + 8, yPos + textOffset);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText(pin.id.replace(/GND\d/, "GND"), 0, 0);
        ctx.restore();
      });
    };

    if (board.pinLayout === "rpi4_top") {
      for (let i = 0; i < 20; i++) {
        const x = 310 + (i / 19) * 1070;
        [72, 112].forEach((yPos) => {
          ctx.fillStyle = "#eab308";
          ctx.beginPath(); ctx.arc(x, yPos, 13, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#1c1917";
          ctx.beginPath(); ctx.arc(x, yPos, 5, 0, Math.PI * 2); ctx.fill();
        });
      }
    } else {
      drawPinPads(board.pins.filter((p) => p.side === "left"), 84, 92);
      drawPinPads(board.pins.filter((p) => p.side === "right"), 940, -26);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = Math.min(16, this.renderer?.capabilities?.getMaxAnisotropy?.() || 8);
    return tex;
  }

  createLabelTexture(THREE, text, bgColor, fgColor = "#e2e8f0", subText = "") {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.arc(22, 22, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = fgColor;
    ctx.font = "bold 24px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 128, subText ? 52 : 64);
    if (subText) {
      ctx.font = "bold 16px monospace";
      ctx.fillStyle = "rgba(30,41,59,0.72)";
      ctx.fillText(subText, 128, 86);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
  }

  buildMicroPartMesh(THREE, mc) {
    const g = new THREE.Group();
    const [sx, sy, sz] = mc.size;
    let mainMat;
    let hitMesh;

    if (mc.shape === "shield") {
      const isSoc = mc.id.includes("soc");
      const title = isSoc ? "BROADCOM" : mc.id.includes("12e") ? "ESP8266MOD" : "ESP-WROOM-32";
      const sub = isSoc ? "BCM2711ZPKF" : "WiFi · CE1313";
      const labelTex = this.createLabelTexture(THREE, title, "#d4d4d8", "#1e293b", sub);
      mainMat = new THREE.MeshStandardMaterial({ map: labelTex, color: "#e5e7eb", roughness: 0.2, metalness: 0.86 });
      hitMesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mainMat);
      hitMesh.castShadow = true;
      this.addCadOutline(hitMesh, 0.45);
      g.add(hitMesh);

      // Stamped RF shield metallic perimeter collar & corner solder tabs for realistic detailing
      const lipMat = new THREE.MeshStandardMaterial({ color: "#94a3b8", metalness: 0.85, roughness: 0.25 });
      const collarLip = new THREE.Mesh(new THREE.BoxGeometry(sx * 1.03, sy * 0.35, sz * 1.03), lipMat);
      collarLip.position.y = -sy * 0.32;
      this.addCadOutline(collarLip, 0.3);
      g.add(collarLip);

      const padMat = new THREE.MeshStandardMaterial({ color: "#eab308", metalness: 0.88, roughness: 0.18 });
      for (let i = -4; i <= 4; i++) {
        [-sz / 2 - 0.01, sz / 2 + 0.01].forEach((pz) => {
          const pad = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.035, 0.045), padMat);
          pad.position.set(i * (sx * 0.105), -sy / 2 + 0.02, pz);
          g.add(pad);
        });
      }
    } else if (mc.shape === "cap") {
      // Realistic Yellow Molded Tantalum SMD Capacitor (106J) just like ESP32/ESP8266 photos!
      const tex = this.createLabelTexture(THREE, "106J", "#f59e0b", "#78350f", "10V +");
      mainMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.28, metalness: 0.08 });
      hitMesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz * 0.72), mainMat);
      hitMesh.castShadow = true;
      this.addCadOutline(hitMesh, 0.4);
      g.add(hitMesh);
      const endMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.85, roughness: 0.2 });
      [-sx / 2 - 0.015, sx / 2 + 0.015].forEach((ex) => {
        const capEnd = new THREE.Mesh(new THREE.BoxGeometry(0.03, sy * 0.8, sz * 0.52), endMat);
        capEnd.position.set(ex, -sy * 0.05, 0);
        g.add(capEnd);
      });
    } else if (mc.shape === "dip_ic") {
      const socket = new THREE.Mesh(
        new THREE.BoxGeometry(sx + 0.05, sy * 0.45, sz + 0.06),
        new THREE.MeshStandardMaterial({ color: "#1c1917", roughness: 0.7 })
      );
      socket.position.y = -sy * 0.28;
      socket.castShadow = true;
      this.addCadOutline(socket, 0.5);
      g.add(socket);

      const tex = this.createLabelTexture(THREE, "ATMEGA328P", "#1f242c", "#d6d3d1", "ATMEL");
      mainMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.48, metalness: 0.1 });
      hitMesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy * 0.72, sz), mainMat);
      hitMesh.position.y = sy * 0.12;
      hitMesh.castShadow = true;
      this.addCadOutline(hitMesh, 0.55);
      g.add(hitMesh);

      const leadMat = new THREE.MeshStandardMaterial({ color: "#e5e7eb", metalness: 0.88, roughness: 0.18 });
      for (let i = 0; i < 14; i++) {
        const px = -sx * 0.45 + (i / 13) * sx * 0.9;
        [-sz / 2 - 0.04, sz / 2 + 0.04].forEach((pz) => {
          const lead = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.08, 0.055), leadMat);
          lead.position.set(px, -sy * 0.15, pz);
          g.add(lead);
        });
      }
    } else if (mc.shape === "ic") {
      const shortLbl = mc.name.replace(/\b(chip|bridge|microcontroller)\b/ig, "").trim().split(/\s+/).slice(0, 2).join(" ").slice(0, 13).toUpperCase();
      const marking = String(mc.specs || "SMD IC").split("·")[0].trim().slice(0, 17);
      const tex = this.createLabelTexture(THREE, shortLbl || "IC", mc.color || "#11161d", "#e2e8f0", marking);
      mainMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72, metalness: 0.04 });
      hitMesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mainMat);
      hitMesh.castShadow = true;
      this.addCadOutline(hitMesh, 0.45);
      g.add(hitMesh);

      // Fine plated gull-wing contacts and a visible pin-one marker give small ICs
      // recognizable package detail at the current model scale.
      const leadMat = new THREE.MeshStandardMaterial({ color: "#d4b36b", metalness: 0.84, roughness: 0.24 });
      const pinCount = Math.max(8, Math.min(16, Math.round(Math.max(sx, sz) * 12)));
      for (let i = 0; i < pinCount; i++) {
        const px = -sx * 0.44 + (i / (pinCount - 1)) * sx * 0.88;
        [-1, 1].forEach((side) => {
          const toe = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.018, 0.075), leadMat);
          toe.position.set(px, -sy / 2 + 0.018, side * (sz / 2 + 0.035));
          const heel = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.05, 0.022), leadMat);
          heel.position.set(px, -sy / 2 + 0.028, side * (sz / 2 + 0.006));
          g.add(toe, heel);
        });
      }
      for (let i = 0; i < pinCount; i++) {
        const pz = -sz * 0.44 + (i / (pinCount - 1)) * sz * 0.88;
        [-1, 1].forEach((side) => {
          const toe = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.018, 0.026), leadMat);
          toe.position.set(side * (sx / 2 + 0.035), -sy / 2 + 0.018, pz);
          const heel = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.05, 0.026), leadMat);
          heel.position.set(side * (sx / 2 + 0.006), -sy / 2 + 0.028, pz);
          g.add(toe, heel);
        });
      }
      const pinOne = new THREE.Mesh(
        new THREE.SphereGeometry(Math.max(0.018, Math.min(sx, sz) * 0.055), 12, 8),
        new THREE.MeshStandardMaterial({ color: "#b7c2c9", metalness: 0.2, roughness: 0.45 })
      );
      pinOne.position.set(-sx * 0.36, sy / 2 + 0.008, -sz * 0.36);
      g.add(pinOne);
    } else if (mc.shape === "elcap") {
      mainMat = new THREE.MeshStandardMaterial({ color: "#d4d4d8", metalness: 0.84, roughness: 0.22 });
      hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(sx + 0.05, sy, sz),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 })
      );
      g.add(hitMesh);

      [-sz * 0.27, sz * 0.27].forEach((cz) => {
        const base = new THREE.Mesh(
          new THREE.BoxGeometry(sx * 0.92, 0.04, sx * 0.92),
          new THREE.MeshStandardMaterial({ color: "#1c1917", roughness: 0.6 })
        );
        base.position.set(0, -sy / 2 + 0.02, cz);
        this.addCadOutline(base, 0.4);
        g.add(base);

        const can = new THREE.Mesh(new THREE.CylinderGeometry(sx * 0.46, sx * 0.46, sy, 22), mainMat);
        can.position.set(0, 0, cz);
        can.castShadow = true;
        this.addCadOutline(can, 0.35);
        g.add(can);

        const negStripe = new THREE.Mesh(
          new THREE.BoxGeometry(sx * 0.82, 0.008, sx * 0.34),
          new THREE.MeshStandardMaterial({ color: "#1c1917" })
        );
        negStripe.position.set(0, sy / 2 + 0.004, cz - sx * 0.2);
        g.add(negStripe);
      });
    } else if (mc.shape === "usb") {
      mainMat = new THREE.MeshStandardMaterial({ color: "#d1d5db", metalness: 0.82, roughness: 0.24 });
      hitMesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mainMat);
      hitMesh.castShadow = true;
      this.addCadOutline(hitMesh, 0.45);
      g.add(hitMesh);

      const cavity = new THREE.Mesh(
        new THREE.BoxGeometry(sx * 0.24, sy * 0.64, sz * 0.72),
        new THREE.MeshStandardMaterial({ color: "#1c1917", roughness: 0.8 })
      );
      cavity.position.x = mc.pos[0] > 0 ? sx * 0.41 : -sx * 0.41;
      g.add(cavity);

      const tongue = new THREE.Mesh(
        new THREE.BoxGeometry(sx * 0.18, sy * 0.14, sz * 0.55),
        new THREE.MeshStandardMaterial({ color: "#f8fafc" })
      );
      tongue.position.x = mc.pos[0] > 0 ? sx * 0.42 : -sx * 0.42;
      g.add(tongue);
    } else if (mc.shape === "usb3_stack") {
      mainMat = new THREE.MeshStandardMaterial({ color: "#d1d5db", metalness: 0.82, roughness: 0.24 });
      hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(sx, sy, sz),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 })
      );
      g.add(hitMesh);

      [-sz * 0.26, sz * 0.26].forEach((uz, idx) => {
        const cage = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz * 0.44), mainMat);
        cage.position.z = uz; cage.castShadow = true;
        this.addCadOutline(cage, 0.45);
        g.add(cage);

        const cav = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, sy * 0.7, sz * 0.34),
          new THREE.MeshStandardMaterial({ color: "#1c1917" })
        );
        cav.position.set(sx * 0.44, 0, uz); g.add(cav);

        const tongueColor = idx === 0 ? "#2563eb" : "#1c1917";
        [-sy * 0.22, sy * 0.22].forEach((ty) => {
          const tng = new THREE.Mesh(
            new THREE.BoxGeometry(0.12, sy * 0.12, sz * 0.28),
            new THREE.MeshStandardMaterial({ color: tongueColor })
          );
          tng.position.set(sx * 0.45, ty, uz); g.add(tng);
        });
      });
    } else if (mc.shape === "ribbon") {
      mainMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.45 });
      hitMesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mainMat);
      hitMesh.castShadow = true;
      this.addCadOutline(hitMesh, 0.4);
      g.add(hitMesh);
      const latch = new THREE.Mesh(
        new THREE.BoxGeometry(sx * 0.45, sy * 0.35, sz * 1.04),
        new THREE.MeshStandardMaterial({ color: "#1c1917" })
      );
      latch.position.y = sy * 0.45; g.add(latch);
    } else if (mc.shape === "barrel") {
      mainMat = new THREE.MeshStandardMaterial({ color: "#27272a", roughness: 0.48 });
      hitMesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mainMat);
      hitMesh.castShadow = true;
      this.addCadOutline(hitMesh, 0.48);
      g.add(hitMesh);

      const hole = new THREE.Mesh(
        new THREE.CylinderGeometry(sz * 0.28, sz * 0.28, 0.1, 16),
        new THREE.MeshStandardMaterial({ color: "#09090b" })
      );
      hole.rotation.z = Math.PI / 2;
      hole.position.x = -sx * 0.48;
      g.add(hole);

      const pin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.14, 10),
        new THREE.MeshStandardMaterial({ color: "#d1d5db", metalness: 0.85 })
      );
      pin.rotation.z = Math.PI / 2;
      pin.position.x = -sx * 0.45;
      g.add(pin);
    } else if (mc.shape === "regulator") {
      mainMat = new THREE.MeshStandardMaterial({ color: "#1c1917", roughness: 0.45 });
      hitMesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mainMat);
      hitMesh.castShadow = true;
      this.addCadOutline(hitMesh, 0.4);
      g.add(hitMesh);

      const tabMat = new THREE.MeshStandardMaterial({ color: "#d4d4d8", metalness: 0.85, roughness: 0.2 });
      const tab = new THREE.Mesh(new THREE.BoxGeometry(sx * 0.68, sy * 0.45, sz * 0.38), tabMat);
      tab.position.set(0, -sy * 0.2, -sz * 0.55);
      this.addCadOutline(tab, 0.35);
      g.add(tab);

      [-sx * 0.3, 0, sx * 0.3].forEach((px) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.1), tabMat);
        leg.position.set(px, -sy * 0.3, sz * 0.56);
        g.add(leg);
      });
    } else if (mc.shape === "crystal") {
      mainMat = new THREE.MeshStandardMaterial({ color: "#e7e5e4", metalness: 0.86, roughness: 0.2 });
      hitMesh = new THREE.Mesh(new THREE.CylinderGeometry(sz * 0.5, sz * 0.5, sx, 16), mainMat);
      hitMesh.rotation.z = Math.PI / 2;
      hitMesh.castShadow = true;
      this.addCadOutline(hitMesh, 0.35);
      g.add(hitMesh);
    } else if (mc.shape === "button") {
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(sx, sy * 0.55, sz),
        new THREE.MeshStandardMaterial({ color: "#e5e7eb", metalness: 0.6, roughness: 0.28 })
      );
      base.position.y = -sy * 0.2;
      base.castShadow = true;
      this.addCadOutline(base, 0.45);
      g.add(base);

      mainMat = new THREE.MeshStandardMaterial({ color: mc.color || "#e11d48", roughness: 0.32 });
      hitMesh = new THREE.Mesh(new THREE.CylinderGeometry(sx * 0.34, sx * 0.34, sy * 0.65, 16), mainMat);
      hitMesh.position.y = sy * 0.22;
      hitMesh.castShadow = true;
      this.addCadOutline(hitMesh, 0.4);
      g.add(hitMesh);
    } else if (mc.shape === "antenna") {
      mainMat = new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.5, transparent: true, opacity: 0.22 });
      hitMesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mainMat);
      g.add(hitMesh);

      const goldMat = new THREE.MeshStandardMaterial({ color: "#eab308", metalness: 0.88, roughness: 0.18 });
      for (let i = -3; i <= 3; i++) {
        const trace = new THREE.Mesh(new THREE.BoxGeometry(sx * 0.78, 0.025, 0.045), goldMat);
        trace.position.z = i * (sz * 0.13);
        g.add(trace);
      }
    } else if (mc.shape === "led") {
      mainMat = new THREE.MeshStandardMaterial({ color: mc.color, roughness: 0.18, transparent: true, opacity: 0.92 });
      hitMesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mainMat);
      this.addCadOutline(hitMesh, 0.35);
      g.add(hitMesh);

      const glowLight = new THREE.PointLight(mc.color, 0, 1.8);
      glowLight.position.y = 0.22;
      g.add(glowLight);
      hitMesh.userData.ledLight = glowLight;
    } else {
      mainMat = new THREE.MeshStandardMaterial({ color: mc.color, roughness: 0.4, metalness: mc.shape === "header" ? 0.7 : 0.1 });
      hitMesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mainMat);
      hitMesh.castShadow = true;
      this.addCadOutline(hitMesh, 0.4);
      g.add(hitMesh);
    }

    hitMesh.userData.microId = mc.id;
    hitMesh.userData.microName = mc.name;
    return { g, hitMesh, mainMat };
  }

  // Miniature decorative SMD passives (ceramic caps, diodes, TX/RX LEDs) for CAD realism
  addSmdPassives(THREE, board, pcbH) {
    const capMat = new THREE.MeshStandardMaterial({ color: "#b45309", roughness: 0.35 });
    const resMat = new THREE.MeshStandardMaterial({ color: "#1c1917", roughness: 0.5 });
    const endMat = new THREE.MeshStandardMaterial({ color: "#d4d4d8", metalness: 0.85, roughness: 0.2 });

    const smdSpots = [
      [-0.55, -0.35], [-0.4, -0.35], [0.22, -0.4], [0.34, -0.4],
      [0.75, 0.35], [0.88, 0.35], [-0.22, 0.48], [-0.08, 0.48]
    ];
    smdSpots.forEach(([sx, sz], i) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, 0.045), i % 2 === 0 ? capMat : resMat);
      m.position.set(sx, pcbH + 0.017, sz);
      this.boardGroup.add(m);
      [-0.042, 0.042].forEach((ex) => {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.036, 0.046), endMat);
        cap.position.set(sx + ex, pcbH + 0.017, sz);
        this.boardGroup.add(cap);
      });
    });

    // Dedicated TX SMD LED that flashes on Serial output!
    this.txLedMat = new THREE.MeshStandardMaterial({ color: "#f59e0b", roughness: 0.2 });
    const txLed = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.055), this.txLedMat);
    txLed.position.set(board.id === "arduino_uno" ? -0.42 : 0.65, pcbH + 0.02, -0.42);
    this.boardGroup.add(txLed);
  }

  buildBoard3D(board, project) {
    const THREE = this.THREE;
    this.clearGroup(this.boardGroup);
    this.microEntries.clear();
    this.pinMeshes.clear();
    this.boardTraceFlow = null;
    if (this.hotspotLayer) this.hotspotLayer.innerHTML = "";
    this.compLabelEl = null;

    const seated = !this.exploreOnly && Boolean(board?.pluggable && project?.boardPlacement?.mode === "breadboard");
    if (this.exploreOnly) {
      this.boardGroup.position.set(0, 0.08, 0);
    } else if (seated) {
      const bp = project.boardPlacement;
      const leftPins = board.pins.filter((p) => p.side === "left");
      const midPinIdx = Math.max(0, (leftPins.length - 1) / 2);
      const span = board.breadboardSpanRows || 9;
      const midPt = this.bbGridTo3D((bp.gx || 2) + midPinIdx, (bp.gy || 5) + span / 2, project, board);
      this.boardGroup.position.set(midPt.x, 0.22, midPt.z);
    } else {
      this.boardGroup.position.set(-4.6, 0, 0);
    }

    const [pcbW, pcbH, pcbD] = board.pcbSize || [3.8, 0.12, 2.1];
    const pcbTex = this.createPcbTexture(THREE, board);
    const sideMat = new THREE.MeshStandardMaterial({ color: board.pcbEdgeColor || board.pcbColor, roughness: 0.55 });
    const topMat = new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.34, metalness: 0.06 });

    const pcbGeo = this.createRoundedPcbGeometry(THREE, pcbW, pcbH, pcbD, 0.1);
    const pcb = new THREE.Mesh(pcbGeo, [topMat, sideMat]);
    pcb.castShadow = true;
    pcb.receiveShadow = true;
    this.addCadOutline(pcb, 0.48);
    this.boardGroup.add(pcb);

    // 4 Corner gold mounting collars
    [
      [-pcbW / 2 + 0.18, -pcbD / 2 + 0.18],
      [pcbW / 2 - 0.18, -pcbD / 2 + 0.18],
      [-pcbW / 2 + 0.18, pcbD / 2 - 0.18],
      [pcbW / 2 - 0.18, pcbD / 2 - 0.18]
    ].forEach(([hx, hz]) => {
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(0.082, 0.082, pcbH + 0.01, 20),
        new THREE.MeshStandardMaterial({ color: "#eab308", metalness: 0.85, roughness: 0.2 })
      );
      ring.position.set(hx, pcbH / 2, hz);
      this.boardGroup.add(ring);

      const hole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.042, pcbH + 0.014, 14),
        new THREE.MeshStandardMaterial({ color: "#f5f1e6", roughness: 0.9 })
      );
      hole.position.set(hx, pcbH / 2, hz);
      this.boardGroup.add(hole);
    });

    this.addSmdPassives(THREE, board, pcbH);

    const leftPins = board.pins.filter((p) => p.side === "left");
    const rightPins = board.pins.filter((p) => p.side === "right");

    if (board.pinLayout === "rpi4_top") {
      const stripW = pcbW * 0.62;
      const zCenter = -pcbD / 2 + 0.21;
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(stripW, 0.11, 0.24),
        new THREE.MeshStandardMaterial({ color: "#1c1917", roughness: 0.6 })
      );
      strip.position.set(-0.28, pcbH + 0.055, zCenter);
      strip.castShadow = true;
      this.addCadOutline(strip, 0.45);
      this.boardGroup.add(strip);

      const placeDualRow = (pins, zOffset) => {
        pins.forEach((pin, idx) => {
          const x = -0.28 - stripW * 0.46 + (idx / Math.max(1, pins.length - 1)) * (stripW * 0.92);
          const tip = new THREE.Mesh(
            new THREE.BoxGeometry(0.036, 0.19, 0.036),
            new THREE.MeshStandardMaterial({
              color: pin.type === "pwr" ? "#dc2626" : pin.type === "gnd" ? "#57534e" : "#eab308",
              metalness: 0.82,
              roughness: 0.2
            })
          );
          tip.position.set(x, pcbH + 0.16, zCenter + zOffset);
          this.boardGroup.add(tip);
          this.pinMeshes.set(`board:${pin.id}`, tip);
        });
      };
      placeDualRow(leftPins, 0.05);
      placeDualRow(rightPins, -0.05);

    } else if (board.pinLayout === "uno_female") {
      const placeFemaleRow = (pins, zPos) => {
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(pcbW * 0.74, 0.22, 0.17),
          new THREE.MeshStandardMaterial({ color: "#1c1917", roughness: 0.62 })
        );
        strip.position.set(0.28, pcbH + 0.11, zPos);
        strip.castShadow = true;
        this.addCadOutline(strip, 0.5);
        this.boardGroup.add(strip);

        pins.forEach((pin, idx) => {
          const x = 0.28 - pcbW * 0.34 + (idx / Math.max(1, pins.length - 1)) * (pcbW * 0.68);
          const socket = new THREE.Mesh(
            new THREE.BoxGeometry(0.055, 0.03, 0.055),
            new THREE.MeshStandardMaterial({
              color: pin.type === "pwr" ? "#dc2626" : pin.type === "gnd" ? "#57534e" : "#eab308",
              metalness: 0.6,
              roughness: 0.35
            })
          );
          socket.position.set(x, pcbH + 0.222, zPos);
          this.boardGroup.add(socket);
          this.pinMeshes.set(`board:${pin.id}`, socket);
        });
      };
      placeFemaleRow(rightPins, -pcbD / 2 + 0.18);
      placeFemaleRow(leftPins, pcbD / 2 - 0.18);

    } else {
      const placeMaleRow = (pins, zPos) => {
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(pcbW * 0.78, 0.12, 0.15),
          new THREE.MeshStandardMaterial({ color: "#1c1917", roughness: 0.6 })
        );
        strip.position.set(0, pcbH + 0.06, zPos);
        strip.castShadow = true;
        this.addCadOutline(strip, 0.45);
        this.boardGroup.add(strip);

        pins.forEach((pin, idx) => {
          const x = -(pcbW * 0.37) + (idx / Math.max(1, pins.length - 1)) * (pcbW * 0.74);
          // Realistic chrome solder fillet dome around every pin header
          const solderDome = new THREE.Mesh(
            new THREE.CylinderGeometry(0.025, 0.045, 0.032, 12),
            new THREE.MeshStandardMaterial({ color: "#e2e8f0", metalness: 0.9, roughness: 0.14 })
          );
          solderDome.position.set(x, pcbH + 0.125, zPos);
          this.boardGroup.add(solderDome);

          const tip = new THREE.Mesh(
            new THREE.BoxGeometry(0.038, 0.18, 0.038),
            new THREE.MeshStandardMaterial({
              color: pin.type === "pwr" ? "#dc2626" : pin.type === "gnd" ? "#57534e" : "#eab308",
              metalness: 0.85,
              roughness: 0.18
            })
          );
          tip.position.set(x, pcbH + 0.16, zPos);
          this.boardGroup.add(tip);
          this.pinMeshes.set(`board:${pin.id}`, tip);
        });
      };
      placeMaleRow(leftPins, -pcbD / 2 + 0.16);
      placeMaleRow(rightPins, pcbD / 2 - 0.16);
    }

    // Build onboard current-flow trace from main MCU to onboard user LED!
    const mcuPart = (board.microComponents || []).find((m) => ["shield", "dip_ic", "ic"].includes(m.shape));
    const userLedPart = (board.microComponents || []).find((m) => m.shape === "led" && !m.id.includes("pwr") && !m.id.includes("on"));
    if (mcuPart && userLedPart) {
      const traceCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(mcuPart.pos[0], pcbH + 0.015, mcuPart.pos[2]),
        new THREE.Vector3((mcuPart.pos[0] + userLedPart.pos[0]) / 2, pcbH + 0.015, userLedPart.pos[2]),
        new THREE.Vector3(userLedPart.pos[0], pcbH + 0.015, userLedPart.pos[2])
      ]);
      const pulseSpheres = [];
      for (let i = 0; i < 4; i++) {
        const sp = new THREE.Mesh(
          new THREE.SphereGeometry(0.028, 10, 10),
          new THREE.MeshBasicMaterial({ color: "#38bdf8", transparent: true, opacity: 0 })
        );
        this.boardGroup.add(sp);
        pulseSpheres.push({ mesh: sp, phaseOffset: i / 4 });
      }
      this.boardTraceFlow = { curve: traceCurve, spheres: pulseSpheres, active: false };
    }

    (board.microComponents || []).forEach((mc) => {
      const { g, hitMesh, mainMat } = this.buildMicroPartMesh(THREE, mc);
      const baseY = mc.pos[1] + 0.03;
      g.position.set(mc.pos[0], baseY, mc.pos[2]);
      this.boardGroup.add(g);

      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(mc.pos[0], pcbH, mc.pos[2]),
        new THREE.Vector3(mc.pos[0], baseY, mc.pos[2])
      ]);
      const leaderLine = new THREE.Line(
        lineGeo,
        new THREE.LineBasicMaterial({ color: "#00878f", transparent: true, opacity: 0.0 })
      );
      this.boardGroup.add(leaderLine);

      let hotspotEl = null;
      if (this.hotspotLayer) {
        const shortTag = mc.tag || mc.name.split("(")[0].trim().split(" ").slice(0, 2).join(" ");
        hotspotEl = document.createElement("button");
        hotspotEl.className = "hotspot-pin";
        hotspotEl.innerHTML = `<span class="hotspot-dot"></span><span>${shortTag}</span>`;
        hotspotEl.title = mc.name;
        hotspotEl.onclick = (ev) => {
          ev.stopPropagation();
          this.focusMicroComponent(mc.id);
          if (this.onSelectMicro) this.onSelectMicro(mc.id);
        };
        this.hotspotLayer.appendChild(hotspotEl);
      }

      this.microEntries.set(mc.id, {
        mc,
        group: g,
        hitMesh,
        mat: mainMat,
        baseY,
        origColor: mc.color,
        leaderLine,
        hotspotEl,
        _lastDisplay: "",
        _lastTransform: ""
      });
    });

    this.refreshHotspotClasses();
  }

  buildBreadboard3D(project, board) {
    const THREE = this.THREE;
    this.clearGroup(this.breadboardGroup);

    const bbW = 10.7;
    const bbD = 3.55;
    const bbH = 0.16;
    const cx = this.getBreadboardCenterX(project, board);

    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 768;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 2048, 768);

    // Outer subtle chamfer frame
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 2032, 752);

    // Red & Blue power rail stripes + polarity symbols
    ctx.fillStyle = "#dc2626"; ctx.fillRect(48, 36, 1952, 6);
    ctx.fillStyle = "#2563eb"; ctx.fillRect(48, 104, 1952, 6);
    ctx.fillStyle = "#dc2626"; ctx.fillRect(48, 652, 1952, 6);
    ctx.fillStyle = "#2563eb"; ctx.fillRect(48, 720, 1952, 6);

    // Central DIP ravine
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(48, 360, 1952, 48);

    // Draw 63 columns x 10 main rows + power rails cleanly with metallic spring glint inside holes
    const mapX = (gx) => 84 + (gx / 62) * 1880;
    const mapY = (gy) => 56 + (gy / 19) * 656;

    const drawHole = (px, py) => {
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(px - 8, py - 8, 16, 16);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(px - 6, py - 6, 12, 12);
      ctx.fillStyle = "rgba(226, 232, 240, 0.4)";
      ctx.fillRect(px - 3, py - 3, 6, 2);
    };

    for (let gx = 0; gx < 63; gx++) {
      const px = mapX(gx);
      for (let gy = 4; gy <= 8; gy++) drawHole(px, mapY(gy));
      for (let gy = 11; gy <= 15; gy++) drawHole(px, mapY(gy));
    }
    const railGroups = [1, 7, 13, 19, 25, 33, 39, 45, 51, 57];
    railGroups.forEach((s) => {
      for (let i = 0; i < 5; i++) {
        const px = mapX(s + i);
        [0, 1, 18, 19].forEach((gy) => drawHole(px, mapY(gy)));
      }
    });

    // Embossed column numbers & row letters (a..e, f..j)
    ctx.fillStyle = "#475569";
    ctx.font = "bold 20px monospace";
    for (let c = 1; c <= 63; c++) {
      if (c === 1 || c % 5 === 0 || c === 63) {
        ctx.fillText(String(c), mapX(c - 1) - 10, 162);
        ctx.fillText(String(c), mapX(c - 1) - 10, 616);
      }
    }
    const rowMeta = [["a", 4], ["b", 5], ["c", 6], ["d", 7], ["e", 8], ["f", 11], ["g", 12], ["h", 13], ["i", 14], ["j", 15]];
    rowMeta.forEach(([r, gy]) => {
      ctx.fillText(r, 34, mapY(gy) + 7);
      ctx.fillText(r, 1998, mapY(gy) + 7);
    });

    const bbTex = new THREE.CanvasTexture(canvas);
    bbTex.anisotropy = Math.min(16, this.renderer?.capabilities?.getMaxAnisotropy?.() || 8);

    const bb = new THREE.Mesh(
      new THREE.BoxGeometry(bbW, bbH, bbD),
      [
        new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.35 }),
        new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.35 }),
        new THREE.MeshStandardMaterial({ map: bbTex, roughness: 0.4 }),
        new THREE.MeshStandardMaterial({ color: "#e2e8f0" }),
        new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.35 }),
        new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.35 })
      ]
    );
    bb.position.set(cx, bbH / 2, 0);
    bb.receiveShadow = true;
    bb.castShadow = true;
    this.addCadOutline(bb, 0.32);
    this.breadboardGroup.add(bb);
  }

  createScreenTexture(line1, line2, line3, bgColor, textColor) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = textColor;
    ctx.font = "bold 18px monospace";
    ctx.fillText(String(line1 || "").slice(0, 19), 12, 36);
    ctx.fillText(String(line2 || "").slice(0, 19), 12, 70);
    if (line3 !== undefined) ctx.fillText(String(line3 || "").slice(0, 19), 12, 104);
    const tex = new this.THREE.CanvasTexture(canvas);
    return { tex, canvas, ctx };
  }

  createLdrTexture(THREE) {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#eab308";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "#d97706";
    ctx.beginPath(); ctx.arc(64, 64, 56, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#991b1b";
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (let y = 26; y <= 102; y += 17) {
      ctx.moveTo(22, y); ctx.lineTo(106, y);
    }
    ctx.stroke();
    return new THREE.CanvasTexture(c);
  }

  createRfidTexture(THREE) {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#1e40af";
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 3;
    for (let r = 16; r <= 50; r += 9) ctx.strokeRect(64 - r, 64 - r, r * 2, r * 2);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 12px monospace";
    ctx.fillText("RC522", 44, 70);
    return new THREE.CanvasTexture(c);
  }

  createDhtTexture(THREE) {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "#cbd5e1";
    for (let x = 14; x < 114; x += 17) {
      for (let y = 12; y < 90; y += 13) ctx.fillRect(x, y, 11, 7);
    }
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(0, 96, 128, 32);
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText("DHT22", 38, 116);
    return new THREE.CanvasTexture(c);
  }

  createServoLabelTexture(THREE) {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 64;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = "#1d4ed8";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText("SG90", 12, 26);
    ctx.fillStyle = "#334155";
    ctx.font = "bold 12px monospace";
    ctx.fillText("Micro Servo", 12, 46);
    return new THREE.CanvasTexture(c);
  }

  buildComponents3D(project, board) {
    const THREE = this.THREE;
    this.clearGroup(this.compGroup);
    this.compMeshes.clear();
    if (!project) return;

    const cols = 3;
    const totalRows = Math.max(1, Math.ceil(project.components.length / cols));
    const startZ = -((totalRows - 1) * 1.25) / 2;

    project.components.forEach((comp, idx) => {
      const rootG = new THREE.Group();
      const def = window.CIRCUIT_COMPONENTS[comp.type];
      if (comp.placement?.mode === "breadboard" && comp.placement.gx !== undefined) {
        const pt = this.bbGridTo3D(comp.placement.gx, comp.placement.gy, project, board);
        rootG.position.set(pt.x, 0.16, pt.z);
        rootG.rotation.y = -((comp.placement.rot || 0) * Math.PI) / 180;
      } else {
        const row = Math.floor(idx / cols);
        const col = idx % cols;
        rootG.position.set(1.05 + col * 1.38, 0.16, startZ + row * 1.25);
      }

      // Register per-pin 3D anchors aligned to exact breadboard holes
      const pinsList = def?.pins || [{ id: "sig", dx: 0, dy: 0 }];
      let minDx = 0, maxDx = 0, minDy = 0, maxDy = 0;
      pinsList.forEach((pin, pIdx) => {
        let pdx = pin.dx ?? pIdx;
        if (comp.type === "resistor" && pIdx === 1 && comp.props?.span) pdx = comp.props.span;
        const pdy = pin.dy ?? 0;
        minDx = Math.min(minDx, pdx);
        maxDx = Math.max(maxDx, pdx);
        minDy = Math.min(minDy, pdy);
        maxDy = Math.max(maxDy, pdy);
        const lx = pdx * 0.16;
        const lz = pdy * 0.16;
        const pinAnchor = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022, 0.022, 0.08, 8),
          new THREE.MeshStandardMaterial({ color: "#eab308", metalness: 0.85, roughness: 0.2 })
        );
        pinAnchor.position.set(lx, 0.04, lz);
        rootG.add(pinAnchor);
        this.pinMeshes.set(`${comp.id}:${pin.id}`, pinAnchor);
        if (pIdx === 0) this.pinMeshes.set(`comp:${comp.id}`, pinAnchor);
      });

      const isInline = ["resistor", "capacitor", "transistor", "led", "rgb_led", "switch", "ldr", "ir_receiver"].includes(comp.type);
      const midPinX = ((minDx + maxDx) * 0.16) / 2;
      const bodyZ = def?.footprint?.straddlesCenter
        ? ((minDy + maxDy) * 0.16) / 2
        : isInline
          ? 0
          : -0.22;
      const g = new THREE.Group();
      g.position.set(midPinX, 0, bodyZ);
      rootG.add(g);

      const metalMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.86, roughness: 0.2 });
      const parts = {};

      if (comp.type === "led" || comp.type === "rgb_led") {
        const ledColor = comp.type === "led" ? (comp.props.color || "#dc2626") : "#f1f5f9";
        const domeMat = new THREE.MeshStandardMaterial({
          color: ledColor,
          transparent: true,
          opacity: 0.84,
          roughness: 0.08,
          metalness: 0.04
        });
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.055, 24), domeMat);
        rim.position.y = 0.21; g.add(rim);
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.2, 24), domeMat);
        body.position.y = 0.33; g.add(body);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 18, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
        dome.position.y = 0.43; g.add(dome);
        [-0.06, 0.06].forEach((lx, i) => {
          const legLen = i === 0 ? 0.21 : 0.18;
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, legLen, 8), metalMat);
          leg.position.set(lx, legLen / 2, 0); g.add(leg);
        });
        const light = new THREE.PointLight(ledColor, 0, 2.8);
        light.position.y = 0.52; g.add(light);
        parts.domeMat = domeMat;
        parts.light = light;

      } else if (comp.type === "servo" || comp.type === "stepper") {
        if (comp.type === "servo") {
          const servoBlue = new THREE.MeshStandardMaterial({ color: "#1d6ec2", roughness: 0.34, transparent: true, opacity: 0.94 });
          const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.32), servoBlue);
          body.position.y = 0.22; body.castShadow = true; this.addCadOutline(body, 0.4); g.add(body);
          const ears = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.06, 0.32), servoBlue);
          ears.position.y = 0.33; this.addCadOutline(ears, 0.35); g.add(ears);
          const label = new THREE.Mesh(
            new THREE.BoxGeometry(0.42, 0.002, 0.24),
            new THREE.MeshStandardMaterial({ map: this.createServoLabelTexture(THREE), roughness: 0.5 })
          );
          label.position.set(0, 0.442, 0); g.add(label);
          const gear = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 20), servoBlue);
          gear.position.set(0.15, 0.46, 0); g.add(gear);
          [{ c: "#f97316", z: -0.09 }, { c: "#dc2626", z: 0 }, { c: "#78350f", z: 0.09 }].forEach((w) => {
            const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.38, 8), new THREE.MeshStandardMaterial({ color: w.c }));
            wire.position.set(-0.34, 0.12, w.z); wire.rotation.z = Math.PI / 2; g.add(wire);
          });
        } else {
          const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.36, 24), metalMat);
          body.position.y = 0.19; body.castShadow = true; this.addCadOutline(body, 0.35); g.add(body);
          const cap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.22), new THREE.MeshStandardMaterial({ color: "#1d4ed8" }));
          cap.position.set(0, 0.15, -0.26); this.addCadOutline(cap, 0.35); g.add(cap);
        }
        const hornPivot = new THREE.Group();
        hornPivot.position.set(comp.type === "servo" ? 0.15 : 0, comp.type === "servo" ? 0.54 : 0.41, 0);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.075, 16), new THREE.MeshStandardMaterial({ color: "#f8fafc" }));
        hornPivot.add(hub);
        const horn = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.045, 0.1), new THREE.MeshStandardMaterial({ color: "#f8fafc" }));
        horn.position.x = 0.17; this.addCadOutline(horn, 0.35);
        hornPivot.add(horn);
        g.add(hornPivot);
        parts.hornPivot = hornPivot;

      } else if (comp.type === "dcmotor") {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.48, 22), metalMat);
        body.position.y = 0.25; body.castShadow = true; this.addCadOutline(body, 0.35); g.add(body);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.09, 22), new THREE.MeshStandardMaterial({ color: "#1c1917" }));
        cap.position.y = 0.045; g.add(cap);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.16, 12), metalMat);
        shaft.position.y = 0.54; g.add(shaft);
        const rotor = new THREE.Group();
        rotor.position.y = 0.6;
        for (let b = 0; b < 3; b++) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.028, 0.1), new THREE.MeshStandardMaterial({ color: "#ea580c", roughness: 0.3 }));
          blade.rotation.y = (b * Math.PI * 2) / 3;
          blade.position.set(Math.cos((b * Math.PI * 2) / 3) * 0.19, 0, -Math.sin((b * Math.PI * 2) / 3) * 0.19);
          this.addCadOutline(blade, 0.3);
          rotor.add(blade);
        }
        g.add(rotor);
        parts.blade = rotor;

      } else if (comp.type === "neopixel") {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.07, 0.26), new THREE.MeshStandardMaterial({ color: "#1c1917" }));
        bar.position.y = 0.035; this.addCadOutline(bar, 0.4); g.add(bar);
        parts.pixels = [];
        for (let i = 0; i < 8; i++) {
          const carrier = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.13), new THREE.MeshStandardMaterial({ color: "#f8fafc" }));
          carrier.position.set(-0.42 + i * 0.12, 0.085, 0); g.add(carrier);
          const pxMat = new THREE.MeshStandardMaterial({ color: "#1a1a1a" });
          const px = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 12), pxMat);
          px.position.set(-0.42 + i * 0.12, 0.105, 0); g.add(px);
          parts.pixels.push(pxMat);
        }

      } else if (comp.type === "oled" || comp.type === "lcd1602" || comp.type === "sevenseg") {
        const isLcd = comp.type === "lcd1602";
        const isOled = comp.type === "oled";
        const bg = isLcd ? "#84cc16" : "#020617";
        const fg = isLcd ? "#142605" : comp.type === "sevenseg" ? "#ef4444" : "#38bdf8";
        const scr = this.createScreenTexture("Ready", "", "", bg, fg);
        const pcbColor = isLcd ? "#14532d" : isOled ? "#172554" : "#7f1d1d";
        const pcb = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.06, 0.68), new THREE.MeshStandardMaterial({ color: pcbColor }));
        pcb.position.y = 0.04; this.addCadOutline(pcb, 0.45); g.add(pcb);
        const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.09, 0.54), new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.3 }));
        bezel.position.y = 0.1; this.addCadOutline(bezel, 0.4); g.add(bezel);
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.46), new THREE.MeshBasicMaterial({ map: scr.tex }));
        plane.rotation.x = -Math.PI / 2; plane.position.y = 0.15; g.add(plane);
        parts.screen = scr; parts.bg = bg; parts.fg = fg;

      } else if (comp.type === "ultrasonic") {
        const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.44, 0.08), new THREE.MeshStandardMaterial({ color: "#0369a1", roughness: 0.4 }));
        pcb.position.y = 0.24; pcb.castShadow = true; this.addCadOutline(pcb, 0.45); g.add(pcb);
        const transMat = new THREE.MeshStandardMaterial({ color: "#d1d5db", metalness: 0.8, roughness: 0.22 });
        [-0.24, 0.24].forEach((ox) => {
          const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.24, 24), transMat);
          outer.rotation.x = Math.PI / 2; outer.position.set(ox, 0.24, 0.12); this.addCadOutline(outer, 0.35); g.add(outer);
          const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.25, 20), new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.45 }));
          mesh.rotation.x = Math.PI / 2; mesh.position.set(ox, 0.24, 0.125); g.add(mesh);
        });

      } else if (comp.type === "dht22" || comp.type === "dht11") {
        const is11 = comp.type === "dht11";
        const tex = this.createDhtTexture(THREE);
        const bodyMat = is11
          ? new THREE.MeshStandardMaterial({ color: "#0284c7", roughness: 0.35 })
          : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 });
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.24), bodyMat);
        body.position.y = 0.32; body.castShadow = true; this.addCadOutline(body, 0.45); g.add(body);
        [-0.1, 0, 0.1].forEach((lx) => {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.14, 0.028), metalMat);
          leg.position.set(lx, 0.05, 0); g.add(leg);
        });

      } else if (comp.type === "pir") {
        const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.56), new THREE.MeshStandardMaterial({ color: "#15803d" }));
        pcb.position.y = 0.05; this.addCadOutline(pcb, 0.45); g.add(pcb);
        const domeMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.25, transparent: true, opacity: 0.92 });
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.25, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.55), domeMat);
        dome.position.y = 0.08; dome.castShadow = true; g.add(dome);
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 12), new THREE.MeshStandardMaterial({ color: "#ea580c" }));
        pot.position.set(0.22, 0.09, 0.16); g.add(pot);
        parts.domeMat = domeMat;

      } else if (comp.type === "pot") {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.15, 22), new THREE.MeshStandardMaterial({ color: "#1e3a8a", roughness: 0.45 }));
        base.position.y = 0.1; this.addCadOutline(base, 0.4); g.add(base);
        const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 6), metalMat);
        nut.position.y = 0.19; g.add(nut);
        const knobGroup = new THREE.Group();
        knobGroup.position.y = 0.3;
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.2, 22), new THREE.MeshStandardMaterial({ color: "#1c1917", roughness: 0.38 }));
        knobGroup.add(knob);
        const pointer = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.16), new THREE.MeshStandardMaterial({ color: "#f8fafc" }));
        pointer.position.set(0, 0.105, 0.05); knobGroup.add(pointer);
        g.add(knobGroup);
        parts.potKnob = knobGroup;

      } else if (comp.type === "button" || comp.type === "switch") {
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.13, 0.44), new THREE.MeshStandardMaterial({ color: "#d4d4d8", metalness: 0.58, roughness: 0.3 }));
        base.position.y = 0.09; this.addCadOutline(base, 0.45); g.add(base);
        const capColor = comp.type === "button" ? "#e11d48" : "#1c1917";
        const cap = new THREE.Mesh(
          comp.type === "button" ? new THREE.CylinderGeometry(0.14, 0.14, 0.16, 18) : new THREE.BoxGeometry(0.14, 0.17, 0.1),
          new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.32 })
        );
        cap.position.y = 0.21; this.addCadOutline(cap, 0.35); g.add(cap);
        [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]].forEach(([lx, lz]) => {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.09, 0.025), metalMat);
          leg.position.set(lx, 0.02, lz); g.add(leg);
        });
        parts.cap = cap;

      } else if (comp.type === "buzzer") {
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.24, 24), new THREE.MeshStandardMaterial({ color: "#1c1917", roughness: 0.4 }));
        can.position.y = 0.14; can.castShadow = true; this.addCadOutline(can, 0.45); g.add(can);
        const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.25, 14), metalMat);
        hole.position.y = 0.145; g.add(hole);
        const pulseRingMat = new THREE.MeshBasicMaterial({ color: "#38bdf8", transparent: true, opacity: 0, side: THREE.DoubleSide });
        const pulseRing = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.28, 24), pulseRingMat);
        pulseRing.rotation.x = -Math.PI / 2; pulseRing.position.y = 0.28; g.add(pulseRing);
        parts.pulseRing = pulseRing;
        parts.pulseRingMat = pulseRingMat;

      } else if (comp.type === "relay") {
        const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.64), new THREE.MeshStandardMaterial({ color: "#b91c1c" }));
        pcb.position.y = 0.05; this.addCadOutline(pcb, 0.45); g.add(pcb);
        const cube = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.38), new THREE.MeshStandardMaterial({ color: "#1d4ed8" }));
        cube.position.set(-0.08, 0.25, 0); cube.castShadow = true; this.addCadOutline(cube, 0.45); g.add(cube);
        const relayLabel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.002, 0.24), new THREE.MeshStandardMaterial({ color: "#e2e8f0" }));
        relayLabel.position.set(-0.08, 0.432, 0); g.add(relayLabel);
        const term = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.42), new THREE.MeshStandardMaterial({ color: "#15803d" }));
        term.position.set(0.28, 0.18, 0); this.addCadOutline(term, 0.45); g.add(term);
        const indMat = new THREE.MeshStandardMaterial({ color: "#22c55e" });
        const indLed = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.04), indMat);
        indLed.position.set(0.26, 0.1, 0.26); g.add(indLed);
        parts.indMat = indMat;

      } else if (comp.type === "mq2" || comp.type === "mq135") {
        const is135 = comp.type === "mq135";
        const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.48), new THREE.MeshStandardMaterial({ color: is135 ? "#1e3a8a" : "#b91c1c" }));
        pcb.position.y = 0.05; this.addCadOutline(pcb, 0.45); g.add(pcb);
        const pot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), new THREE.MeshStandardMaterial({ color: "#2563eb" }));
        pot.position.set(0.22, 0.12, 0.12); g.add(pot);
        const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12), new THREE.MeshStandardMaterial({ color: "#eab308", metalness: 0.85 }));
        screw.position.set(0.22, 0.2, 0.12); g.add(screw);
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 22), new THREE.MeshStandardMaterial({ color: "#1c1917" }));
        ring.position.set(-0.04, 0.1, 0); g.add(ring);
        const meshCap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.28, 22), metalMat);
        meshCap.position.set(-0.04, 0.25, 0); meshCap.castShadow = true; this.addCadOutline(meshCap, 0.35); g.add(meshCap);

        // 3D Agarbatti (Incense Stick) Prop + Rising Smoke Plumes
        const agarGroup = new THREE.Group();
        agarGroup.position.set(0.62, 0.02, -0.08);
        const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.05, 16), new THREE.MeshStandardMaterial({ color: "#b45309", metalness: 0.65 }));
        holder.position.y = 0.025; agarGroup.add(holder);
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.68, 8), new THREE.MeshStandardMaterial({ color: "#78350f" }));
        stick.position.set(-0.1, 0.34, 0); stick.rotation.z = 0.32; agarGroup.add(stick);
        const emberMat = new THREE.MeshStandardMaterial({ color: "#f97316", emissive: "#ea580c", emissiveIntensity: (comp.props.ppm || 120) > 220 ? 1.8 : 0.15 });
        const ember = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), emberMat);
        ember.position.set(-0.21, 0.66, 0); agarGroup.add(ember);
        const smokePuffs = [];
        for (let s = 0; s < 5; s++) {
          const smMat = new THREE.MeshBasicMaterial({ color: "#cbd5e1", transparent: true, opacity: (comp.props.ppm || 120) > 220 ? 0.52 : 0 });
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.04 + s * 0.014, 10, 8), smMat);
          puff.position.set(-0.22 - s * 0.04, 0.72 + s * 0.12, 0);
          agarGroup.add(puff);
          smokePuffs.push({ mesh: puff, mat: smMat, idx: s });
        }
        g.add(agarGroup);
        parts.agarbatti = { smokePuffs, emberMat };

      } else if (comp.type === "soil") {
        const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.24), new THREE.MeshStandardMaterial({ color: "#b91c1c" }));
        pcb.position.set(0, 0.1, -0.22); this.addCadOutline(pcb, 0.45); g.add(pcb);
        const forkMat = new THREE.MeshStandardMaterial({ color: "#ca8a04", metalness: 0.78, roughness: 0.22 });
        [-0.08, 0.08].forEach((px) => {
          const fork = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.56), forkMat);
          fork.position.set(px, 0.07, 0.16); this.addCadOutline(fork, 0.35); g.add(fork);
        });

        // 3D Translucent Glass Water Jar Prop beside Soil Probe
        const jarGroup = new THREE.Group();
        jarGroup.position.set(0.62, 0.02, 0.1);
        const glassMat = new THREE.MeshStandardMaterial({ color: "#e0f2fe", transparent: true, opacity: 0.34, roughness: 0.08, metalness: 0.12 });
        const jarBody = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.42, 24), glassMat);
        jarBody.position.y = 0.21; this.addCadOutline(jarBody, 0.28); jarGroup.add(jarBody);
        const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.015, 10, 24), metalMat);
        rimRing.rotation.x = Math.PI / 2; rimRing.position.y = 0.42; jarGroup.add(rimRing);
        const waterLevelFrac = Math.max(0.12, Math.min(0.92, (comp.props.moisture || 35) / 100));
        const waterFill = new THREE.Mesh(
          new THREE.CylinderGeometry(0.15, 0.15, 0.36 * waterLevelFrac, 20),
          new THREE.MeshStandardMaterial({ color: "#0ea5e9", transparent: true, opacity: 0.78, roughness: 0.12 })
        );
        waterFill.position.y = 0.03 + (0.36 * waterLevelFrac) / 2;
        jarGroup.add(waterFill);
        g.add(jarGroup);
        parts.waterJar = { jarGroup, waterFill };

      } else if (comp.type === "agarbatti") {
        const brassMat = new THREE.MeshStandardMaterial({ color: "#d97706", metalness: 0.78, roughness: 0.26 });
        const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.055, 24), brassMat);
        dish.position.set(0.08, 0.03, 0); dish.castShadow = true; this.addCadOutline(dish, 0.35); g.add(dish);
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.08, 16), brassMat);
        cup.position.set(0.08, 0.08, 0); g.add(cup);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 10), new THREE.MeshStandardMaterial({ color: "#a16207", roughness: 0.7 }));
        stem.position.set(0.05, 0.18, 0); stem.rotation.z = 0.3; g.add(stem);
        const paste = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.56, 12), new THREE.MeshStandardMaterial({ color: "#292524", roughness: 0.88 }));
        paste.position.set(-0.07, 0.52, 0); paste.rotation.z = 0.3; paste.castShadow = true; g.add(paste);
        const emberMat = new THREE.MeshStandardMaterial({
          color: "#f97316",
          emissive: "#ea580c",
          emissiveIntensity: comp.props.lit ? 2.2 : 0.05
        });
        const ember = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), emberMat);
        ember.position.set(-0.16, 0.79, 0); g.add(ember);
        const smokePuffs = [];
        for (let s = 0; s < 6; s++) {
          const smMat = new THREE.MeshBasicMaterial({ color: "#cbd5e1", transparent: true, opacity: comp.props.lit ? 0.55 : 0 });
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.045 + s * 0.015, 12, 10), smMat);
          puff.position.set(-0.18 - s * 0.04, 0.85 + s * 0.13, 0);
          g.add(puff);
          smokePuffs.push({ mesh: puff, mat: smMat, idx: s });
        }
        parts.agarbatti = { smokePuffs, emberMat, standalone: true };

      } else if (comp.type === "flame_sensor" || comp.type === "thermistor") {
        const isFlame = comp.type === "flame_sensor";
        const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.055, 0.46), new THREE.MeshStandardMaterial({ color: isFlame ? "#991b1b" : "#18569b", roughness: 0.44 }));
        pcb.position.set(0, 0.045, 0); pcb.castShadow = true; this.addCadOutline(pcb, 0.4); g.add(pcb);
        const pot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), new THREE.MeshStandardMaterial({ color: "#2563eb" }));
        pot.position.set(0.18, 0.11, 0.1); g.add(pot);
        if (isFlame) {
          const irDiode = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), new THREE.MeshStandardMaterial({ color: "#09090b", roughness: 0.15 }));
          irDiode.position.set(-0.08, 0.16, -0.14); this.addCadOutline(irDiode, 0.35); g.add(irDiode);
        } else {
          const bead = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshStandardMaterial({ color: "#e2e8f0", metalness: 0.7, roughness: 0.2 }));
          bead.position.set(-0.05, 0.18, -0.1); g.add(bead);
        }
        // 3D Pocket Lighter Prop + Flickering Flame
        const lighter = new THREE.Group();
        lighter.position.set(0.6, 0.02, -0.12);
        const lBody = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.12), new THREE.MeshStandardMaterial({ color: "#dc2626", roughness: 0.3 }));
        lBody.position.y = 0.21; this.addCadOutline(lBody, 0.35); lighter.add(lBody);
        const lCap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.12), metalMat);
        lCap.position.y = 0.47; lighter.add(lCap);
        const isLit = Boolean(comp.props.flame || (comp.props.temp || 25) > 45 || (comp.props.heatLevel || 0) > 45);
        const flameMat = new THREE.MeshBasicMaterial({ color: "#f97316", transparent: true, opacity: isLit ? 0.92 : 0 });
        const flameMesh = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 12), flameMat);
        flameMesh.position.y = 0.62; lighter.add(flameMesh);
        g.add(lighter);
        parts.lighter = { flameMesh, flameMat, comp };

      } else if (["sound_sensor", "hall_sensor", "ds18b20", "ina219"].includes(comp.type)) {
        const colMap = { sound_sensor: "#b91c1c", hall_sensor: "#0f766e", ds18b20: "#1e293b", ina219: "#1d4ed8" };
        const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.055, 0.48), new THREE.MeshStandardMaterial({ color: colMap[comp.type] || "#1d4ed8", roughness: 0.42 }));
        pcb.position.set(0, 0.045, 0); pcb.castShadow = true; this.addCadOutline(pcb, 0.42); g.add(pcb);
        if (comp.type === "sound_sensor") {
          const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.16, 20), metalMat);
          mic.rotation.x = Math.PI / 2; mic.position.set(0, 0.14, -0.2); this.addCadOutline(mic, 0.35); g.add(mic);
          const pot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), new THREE.MeshStandardMaterial({ color: "#2563eb" }));
          pot.position.set(0.16, 0.12, 0.08); g.add(pot);
        } else if (comp.type === "ds18b20") {
          const probe = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.56, 18), metalMat);
          probe.rotation.x = Math.PI / 2; probe.position.set(0, 0.15, -0.18); this.addCadOutline(probe, 0.35); g.add(probe);
        } else if (comp.type === "hall_sensor") {
          const chip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.14), new THREE.MeshStandardMaterial({ color: "#111827" }));
          chip.position.set(0, 0.13, -0.1); g.add(chip);
        } else {
          const shunt = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.14), new THREE.MeshStandardMaterial({ color: "#111827" }));
          shunt.position.set(0, 0.1, 0); g.add(shunt);
        }

      } else if (comp.type === "ldr") {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 20), new THREE.MeshStandardMaterial({ map: this.createLdrTexture(THREE) }));
        disc.position.y = 0.25; this.addCadOutline(disc, 0.35); g.add(disc);
        [-0.07, 0.07].forEach((lx) => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.23, 8), metalMat);
          leg.position.set(lx, 0.115, 0); g.add(leg);
        });

      } else if (["bmp280", "rain_sensor", "water_level", "thermistor"].includes(comp.type)) {
        const pcbColor = comp.type === "water_level" ? "#0f6b63" : comp.type === "rain_sensor" ? "#157347" : "#18569b";
        const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.055, 0.5), new THREE.MeshStandardMaterial({ color: pcbColor, roughness: 0.48 }));
        pcb.position.set(0, 0.045, 0); pcb.castShadow = true; this.addCadOutline(pcb, 0.4); g.add(pcb);
        const gold = new THREE.MeshStandardMaterial({ color: "#c99b42", metalness: 0.72, roughness: 0.25 });
        if (comp.type === "bmp280") {
          const sensorIc = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.2), new THREE.MeshStandardMaterial({ color: "#101820", roughness: 0.28 }));
          sensorIc.position.set(0.02, 0.105, -0.015); this.addCadOutline(sensorIc, 0.3); g.add(sensorIc);
          const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 18), new THREE.MeshStandardMaterial({ color: "#0b1724", metalness: 0.15, roughness: 0.8 }));
          hole.position.set(0.22, 0.078, -0.14); g.add(hole);
        } else if (comp.type === "rain_sensor") {
          for (let i = 0; i < 6; i++) {
            const trace = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.008, 0.026), gold);
            trace.position.set(0, 0.079, -0.19 + i * 0.072); g.add(trace);
          }
          const comparator = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.13), new THREE.MeshStandardMaterial({ color: "#111827" }));
          comparator.position.set(0.14, 0.11, 0.17); g.add(comparator);
        } else if (comp.type === "water_level") {
          for (let i = 0; i < 4; i++) {
            const strip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.012, 0.36), gold);
            strip.position.set(-0.19 + i * 0.125, 0.08, 0); g.add(strip);
          }
          const probeTip = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.02, 0.05), gold);
          probeTip.position.set(0, 0.08, 0.22); g.add(probeTip);
        } else {
          const bead = new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 14), new THREE.MeshStandardMaterial({ color: "#d7e0e5", metalness: 0.68, roughness: 0.22 }));
          bead.position.set(0, 0.2, -0.08); this.addCadOutline(bead, 0.28); g.add(bead);
          const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.18, 12), metalMat);
          neck.rotation.x = Math.PI / 2; neck.position.set(0, 0.13, 0.09); g.add(neck);
        }
        for (let i = 0; i < 4; i++) {
          const pad = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.018, 0.035), gold);
          pad.position.set(-0.24 + i * 0.16, 0.084, 0.21); g.add(pad);
        }

      } else if (comp.type === "rfid") {
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.64), new THREE.MeshStandardMaterial({ map: this.createRfidTexture(THREE) }));
        board.position.y = 0.05; board.castShadow = true; this.addCadOutline(board, 0.45); g.add(board);

      } else if (comp.type === "encoder") {
        const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.05, 0.54), new THREE.MeshStandardMaterial({ color: "#1c1917" }));
        pcb.position.y = 0.04; this.addCadOutline(pcb, 0.45); g.add(pcb);
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.34), metalMat);
        base.position.y = 0.14; this.addCadOutline(base, 0.35); g.add(base);
        const knobPivot = new THREE.Group();
        knobPivot.position.y = 0.32;
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 18), metalMat);
        knobPivot.add(shaft);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 20), new THREE.MeshStandardMaterial({ color: "#1c1917" }));
        cap.position.y = 0.08; knobPivot.add(cap);
        const dot = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.12), new THREE.MeshStandardMaterial({ color: "#f8fafc" }));
        dot.position.set(0, 0.14, 0.05); knobPivot.add(dot);
        g.add(knobPivot);
        parts.encKnob = knobPivot;

      } else if (comp.type === "ir_sensor") {
        const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.42), new THREE.MeshStandardMaterial({ color: "#1d4ed8" }));
        pcb.position.y = 0.05; this.addCadOutline(pcb, 0.45); g.add(pcb);
        const irEmit = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 14), new THREE.MeshStandardMaterial({ color: "#cbd5e1", transparent: true, opacity: 0.7 }));
        irEmit.rotation.x = Math.PI / 2; irEmit.position.set(-0.12, 0.12, -0.24); g.add(irEmit);
        const irRecv = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 14), new THREE.MeshStandardMaterial({ color: "#111827" }));
        irRecv.rotation.x = Math.PI / 2; irRecv.position.set(0.12, 0.12, -0.24); g.add(irRecv);
        const detLedMat = new THREE.MeshStandardMaterial({ color: "#22c55e" });
        const detLed = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.04), detLedMat);
        detLed.position.set(0.18, 0.09, 0.14); g.add(detLed);
        parts.detLedMat = detLedMat;

      } else if (comp.type === "mpu6050") {
        const pcbGroup = new THREE.Group();
        pcbGroup.position.y = 0.08;
        const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.46), new THREE.MeshStandardMaterial({ color: "#1e40af" }));
        this.addCadOutline(pcb, 0.45); pcbGroup.add(pcb);
        const ic = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.18), new THREE.MeshStandardMaterial({ color: "#111827" }));
        ic.position.y = 0.05; pcbGroup.add(ic);
        g.add(pcbGroup);
        parts.imuTilt = pcbGroup;

      } else if (comp.type === "resistor") {
        const ceramic = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.38, 18), new THREE.MeshStandardMaterial({ color: "#e6ccb2", roughness: 0.38 }));
        ceramic.rotation.z = Math.PI / 2; ceramic.position.y = 0.18; ceramic.castShadow = true; this.addCadOutline(ceramic, 0.35); g.add(ceramic);
        const bands = (window.CircuitSimulator?.getResistorBands && window.CircuitSimulator.getResistorBands(comp.props.ohms || 220))
          || ["#dc2626", "#dc2626", "#7c2d12", "#d97706"];
        [-0.115, -0.045, 0.03, 0.12].forEach((bx, bi) => {
          const ring = new THREE.Mesh(
            new THREE.CylinderGeometry(0.071, 0.071, 0.034, 18),
            new THREE.MeshStandardMaterial({ color: bands[bi] || "#d97706", roughness: 0.32, metalness: bi === 3 ? 0.55 : 0.08 })
          );
          ring.rotation.z = Math.PI / 2; ring.position.set(bx, 0.18, 0);
          g.add(ring);
        });
        [-0.28, 0.28].forEach((lx) => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), metalMat);
          leg.position.set(lx, 0.1, 0); g.add(leg);
        });
        const topWire = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.56, 8), metalMat);
        topWire.rotation.z = Math.PI / 2; topWire.position.y = 0.18; g.add(topWire);

      } else if (comp.type === "capacitor") {
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 18), new THREE.MeshStandardMaterial({ color: "#1e3a8a", roughness: 0.3 }));
        can.position.y = 0.24; can.castShadow = true; this.addCadOutline(can, 0.35); g.add(can);
        [-0.06, 0.06].forEach((lx) => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8), metalMat);
          leg.position.set(lx, 0.07, 0); g.add(leg);
        });

      } else if (comp.type === "transistor") {
        const pkg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 16, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: "#1c1917", roughness: 0.4 }));
        pkg.position.y = 0.24; pkg.castShadow = true; this.addCadOutline(pkg, 0.35); g.add(pkg);
        [-0.07, 0, 0.07].forEach((lx) => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.18, 8), metalMat);
          leg.position.set(lx, 0.09, 0); g.add(leg);
        });

      } else if (comp.type === "ir_receiver") {
        const epoxy = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.16), new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.3 }));
        epoxy.position.y = 0.24; epoxy.castShadow = true; this.addCadOutline(epoxy, 0.35); g.add(epoxy);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.2 }));
        dome.position.set(0, 0.26, 0.06); g.add(dome);
        [-0.07, 0, 0.07].forEach((lx) => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.16, 8), metalMat);
          leg.position.set(lx, 0.08, 0); g.add(leg);
        });

      } else if (comp.type === "tft") {
        const pcb = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.06, 0.86), new THREE.MeshStandardMaterial({ color: "#b91c1c" }));
        pcb.position.y = 0.04; this.addCadOutline(pcb, 0.45); g.add(pcb);
        const scr = this.createScreenTexture(comp.props.title || "TFT 2.4\"", comp.props.value || "240x320", "SPI Ready", "#020617", "#38bdf8");
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.68), new THREE.MeshBasicMaterial({ map: scr.tex }));
        plane.rotation.x = -Math.PI / 2; plane.position.y = 0.08; g.add(plane);
        parts.screen = scr; parts.bg = "#020617"; parts.fg = "#38bdf8";

      } else {
        const block = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.48), new THREE.MeshStandardMaterial({ color: "#1d4ed8", roughness: 0.4 }));
        block.position.y = 0.1; block.castShadow = true; this.addCadOutline(block, 0.45); g.add(block);
      }

      // Smart Fire / Thermal Warning Halo if flagged by Risk Analyzer
      const isFireRisk = Array.isArray(project._fireCompIds) && project._fireCompIds.includes(comp.id);
      const isAnyRisk = isFireRisk || (Array.isArray(project._riskCompIds) && project._riskCompIds.includes(comp.id));
      if (isAnyRisk) {
        const haloMat = new THREE.MeshBasicMaterial({
          color: isFireRisk ? "#dc2626" : "#f59e0b",
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide
        });
        const halo = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.44, 24), haloMat);
        halo.rotation.x = -Math.PI / 2;
        halo.position.set(midPinX, 0.025, bodyZ);
        rootG.add(halo);
        parts.riskHalo = halo;
      }

      // Make every child mesh inside component group clickable in 3D!
      rootG.traverse((obj) => {
        obj.userData.compId = comp.id;
      });

      this.compGroup.add(rootG);
      this.compMeshes.set(comp.id, { group: rootG, parts, comp });
    });
  }

  resolve3DEndpoint(ep, project, board) {
    const THREE = this.THREE;
    if (!ep) return null;
    if (ep.startsWith("bb:")) {
      const hole = window.circuitBreadboard?.getHole(ep);
      if (hole) {
        const pt = this.bbGridTo3D(hole.gx, hole.gy, project, board);
        return new THREE.Vector3(pt.x, 0.165, pt.z);
      }
      return null;
    }
    const mesh = this.pinMeshes.get(ep) || (ep.includes(":") ? this.pinMeshes.get(`comp:${ep.split(":")[0]}`) : null);
    if (mesh) {
      const v = new THREE.Vector3();
      mesh.getWorldPosition(v);
      return v;
    }
    return null;
  }

  buildWires3D(project, board) {
    const THREE = this.THREE;
    this.clearGroup(this.wireGroup);
    this.clearGroup(this.flowGroup);
    this.wireEntries = [];
    this.wireGroup.visible = this.showWires;
    this.flowGroup.visible = this.showFlow;
    if (!project || !Array.isArray(project.wires)) return;

    // Collect 3D chip & module bounding boxes so jumper wires route cleanly around or well above them
    const obstacles = [];
    if (this.boardGroup && board) {
      const [pcbW, pcbH, pcbD] = board.pcbSize || [3.8, 0.12, 2.1];
      const bx = this.boardGroup.position.x;
      const bz = this.boardGroup.position.z;
      obstacles.push({
        minX: bx - pcbW / 2 + 0.08,
        maxX: bx + pcbW / 2 - 0.08,
        minZ: bz - pcbD / 2 + 0.24,
        maxZ: bz + pcbD / 2 - 0.24,
        maxY: this.boardGroup.position.y + pcbH + 0.24
      });
    }
    this.compMeshes.forEach((ce) => {
      const box = new THREE.Box3().setFromObject(ce.group);
      if (!box.isEmpty()) {
        obstacles.push({
          minX: box.min.x + 0.04,
          maxX: box.max.x - 0.04,
          minZ: box.min.z + 0.04,
          maxZ: box.max.z - 0.04,
          maxY: box.max.y
        });
      }
    });

    const segHitsObs = (ax, az, bx, bz, obs) => {
      for (let s = 1; s <= 7; s++) {
        const u = s / 8;
        const x = ax + (bx - ax) * u;
        const z = az + (bz - az) * u;
        if (x > obs.minX && x < obs.maxX && z > obs.minZ && z < obs.maxZ) return true;
      }
      return false;
    };

    const countHits = (pts) => {
      let hits = 0;
      let maxObsY = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        for (const obs of obstacles) {
          if (segHitsObs(pts[i].x, pts[i].z, pts[i + 1].x, pts[i + 1].z, obs)) {
            hits++;
            if (obs.maxY > maxObsY) maxObsY = obs.maxY;
          }
        }
      }
      return { hits, maxObsY };
    };

    // Shared geometries for detailed 3-piece DuPont headers & flow pulses
    const pinTipGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.032, 8);
    const pinTipMat = new THREE.MeshStandardMaterial({ color: "#eab308", metalness: 0.88, roughness: 0.18 });
    const bootGeo = new THREE.BoxGeometry(0.044, 0.095, 0.044);
    const bootMat = new THREE.MeshStandardMaterial({ color: "#18181b", roughness: 0.55 });
    const collarGeo = new THREE.CylinderGeometry(0.019, 0.021, 0.03, 10);
    const pulseGeo = new THREE.SphereGeometry(0.025, 8, 8);

    const isMobile = this._isMobilePerf();
    const tubeSegs = isMobile ? 20 : 28;

    let wireLane = 0;
    project.wires.forEach((wire) => {
      const p1 = this.resolve3DEndpoint(wire.from, project, board);
      const p2 = this.resolve3DEndpoint(wire.to, project, board);
      if (!p1 || !p2) return;

      const boardPinId = wire.from.startsWith("board:") ? wire.from.split(":")[1]
        : wire.to.startsWith("board:") ? wire.to.split(":")[1] : null;

      const laneIdx = wireLane++;
      const dist = p1.distanceTo(p2);
      const wireCol = wire.color || "#eab308";
      const laneH = Math.min(1.25, 0.34 + dist * 0.12 + (laneIdx % 5) * 0.08);
      const directInfo = countHits([p1, p2]);

      const stemY = 0.22;
      const stem1 = new THREE.Vector3(p1.x, p1.y + stemY, p1.z);
      const stem2 = new THREE.Vector3(p2.x, p2.y + stemY, p2.z);

      let curvePts;
      if (directInfo.hits === 0) {
        const topY = Math.max(p1.y, p2.y) + laneH;
        const mid1 = new THREE.Vector3(p1.x * 0.65 + p2.x * 0.35, topY, p1.z * 0.65 + p2.z * 0.35);
        const mid2 = new THREE.Vector3(p1.x * 0.35 + p2.x * 0.65, topY, p1.z * 0.35 + p2.z * 0.65);
        curvePts = [p1, stem1, mid1, mid2, stem2, p2];
      } else {
        // Test clean front/back perimeter lanes around chips before arching over tall bodies
        const laneOff = (laneIdx % 5) * 0.065;
        const zFront = -1.86 - laneOff;
        const zBack = 1.86 + laneOff;
        const pFront1 = new THREE.Vector3(p1.x, p1.y + 0.32 + laneOff * 0.5, zFront);
        const pFront2 = new THREE.Vector3(p2.x, p2.y + 0.32 + laneOff * 0.5, zFront);
        const pBack1 = new THREE.Vector3(p1.x, p1.y + 0.32 + laneOff * 0.5, zBack);
        const pBack2 = new THREE.Vector3(p2.x, p2.y + 0.32 + laneOff * 0.5, zBack);
        const fInfo = countHits([p1, pFront1, pFront2, p2]);
        const bInfo = countHits([p1, pBack1, pBack2, p2]);
        const fLen = p1.distanceTo(pFront1) + pFront1.distanceTo(pFront2) + pFront2.distanceTo(p2);
        const bLen = p1.distanceTo(pBack1) + pBack1.distanceTo(pBack2) + pBack2.distanceTo(p2);

        if (fInfo.hits === 0 && (bInfo.hits > 0 || fLen <= bLen)) {
          curvePts = [p1, stem1, pFront1, pFront2, stem2, p2];
        } else if (bInfo.hits === 0) {
          curvePts = [p1, stem1, pBack1, pBack2, stem2, p2];
        } else {
          // Clear bridge arc cleanly above the tallest chip/module in the path
          const bridgeY = Math.max(Math.max(p1.y, p2.y) + laneH, directInfo.maxObsY + 0.32 + (laneIdx % 4) * 0.06);
          const mid1 = new THREE.Vector3(p1.x * 0.65 + p2.x * 0.35, bridgeY, p1.z * 0.65 + p2.z * 0.35);
          const mid2 = new THREE.Vector3(p1.x * 0.35 + p2.x * 0.65, bridgeY, p1.z * 0.35 + p2.z * 0.65);
          curvePts = [p1, new THREE.Vector3(p1.x, Math.min(bridgeY, p1.y + 0.36), p1.z), mid1, mid2, new THREE.Vector3(p2.x, Math.min(bridgeY, p2.y + 0.36), p2.z), p2];
        }
      }

      const curve = new THREE.CatmullRomCurve3(curvePts);
      const geo = new THREE.TubeGeometry(curve, tubeSegs, 0.0135, isMobile ? 6 : 8, false);
      const mat = new THREE.MeshStandardMaterial({ color: wireCol, roughness: 0.32, metalness: 0.05 });
      this.wireGroup.add(new THREE.Mesh(geo, mat));

      const collarMat = new THREE.MeshStandardMaterial({ color: wireCol, roughness: 0.35 });
      [p1, p2].forEach((pt) => {
        const pinTip = new THREE.Mesh(pinTipGeo, pinTipMat);
        pinTip.position.set(pt.x, pt.y + 0.014, pt.z);
        const boot = new THREE.Mesh(bootGeo, bootMat);
        boot.position.set(pt.x, pt.y + 0.068, pt.z);
        const collar = new THREE.Mesh(collarGeo, collarMat);
        collar.position.set(pt.x, pt.y + 0.125, pt.z);
        this.wireGroup.add(pinTip, boot, collar);
      });

      const pulses = [];
      for (let i = 0; i < 3; i++) {
        const sp = new THREE.Mesh(
          pulseGeo,
          new THREE.MeshBasicMaterial({ color: "#38bdf8", transparent: true, opacity: 0 })
        );
        this.flowGroup.add(sp);
        pulses.push({ mesh: sp, offset: i / 3 });
      }
      this.wireEntries.push({ boardPinId, curve, pulses, active: false });
    });
  }

  updateLive(project, board) {
    if (!project || !board || this.fallbackMode) return;
    this.wake(450);
    const sim = window.circuitSim;

    board.pins.forEach((pin) => {
      if (pin.gpio === undefined) return;
      const tip = this.pinMeshes.get(`board:${pin.id}`);
      if (!tip) return;
      const st = sim.pinStates[String(pin.gpio)];
      if (st && st.pwm > 0 && st.pwm < 255) {
        tip.material.color.set("#f97316");
        tip.material.emissive.set("#f97316");
        tip.material.emissiveIntensity = 0.7;
      } else if (st && st.value > 0) {
        tip.material.color.set("#22c55e");
        tip.material.emissive.set("#22c55e");
        tip.material.emissiveIntensity = 0.9;
      } else {
        tip.material.color.set("#eab308");
        tip.material.emissive.set("#000000");
        tip.material.emissiveIntensity = 0;
      }
    });

    // Update current flow state for wires & onboard trace
    const defaultPinState = sim.pinStates[String(board.defaultLedPin)];
    const userLedOn = Boolean(defaultPinState && (defaultPinState.value > 0 || defaultPinState.pwm > 0));
    if (this.boardTraceFlow) {
      this.boardTraceFlow.active = userLedOn;
    }
    this.wireEntries.forEach((we) => {
      const pinObj = board.pins.find((p) => p.id === we.boardPinId);
      if (!pinObj) return;
      if (pinObj.type === "pwr") we.active = sim.isRunning;
      else if (pinObj.gpio !== undefined) {
        const st = sim.pinStates[String(pinObj.gpio)];
        we.active = Boolean(st && (st.value > 0 || st.pwm > 0));
      } else {
        we.active = false;
      }
    });

    this.microEntries.forEach((entry) => {
      if (entry.mc.shape === "led") {
        const isPowerLed = entry.mc.id.includes("pwr") || entry.mc.id.includes("on");
        const isActive = isPowerLed ? true : userLedOn;
        const light = entry.hitMesh.userData.ledLight;
        if (light) light.intensity = isActive ? 1.5 : 0;
        if (entry.mc.id !== this.selectedMicroId) {
          entry.mat.emissive.set(isActive ? entry.origColor : "#000000");
          entry.mat.emissiveIntensity = isActive ? 1.25 : 0;
        }
      }
    });

    project.components.forEach((comp) => {
      const entry = this.compMeshes.get(comp.id);
      if (!entry) return;
      const { parts } = entry;
      const p = comp.props;

      if (comp.type === "led" && parts.domeMat) {
        const b = (p.brightness || 0) / 255;
        const col = p.color || "#dc2626";
        parts.domeMat.color.set(col);
        parts.domeMat.emissive.set(b > 0 ? col : "#000000");
        parts.domeMat.emissiveIntensity = b * 1.65;
        parts.light.color.set(col);
        parts.light.intensity = b * 2.8;
      } else if (comp.type === "rgb_led" && parts.domeMat) {
        const col = `rgb(${p.r || 0},${p.g || 0},${p.b || 0})`;
        const on = p.r > 0 || p.g > 0 || p.b > 0;
        parts.domeMat.color.set(on ? col : "#f1f5f9");
        parts.domeMat.emissive.set(on ? col : "#000000");
        parts.domeMat.emissiveIntensity = on ? 1.4 : 0;
        parts.light.color.set(col);
        parts.light.intensity = on ? 2.2 : 0;
      } else if (comp.type === "pot" && parts.potKnob) {
        parts.potKnob.rotation.y = -((p.value / 100) * Math.PI * 1.5 - Math.PI * 0.75);
      } else if (comp.type === "encoder" && parts.encKnob) {
        parts.encKnob.rotation.y = -((p.steps || 0) * (Math.PI / 10));
        parts.encKnob.position.y = p.pressed ? 0.28 : 0.32;
      } else if (comp.type === "button" && parts.cap) {
        parts.cap.position.y = p.pressed ? 0.16 : 0.21;
      } else if (comp.type === "switch" && parts.cap) {
        parts.cap.position.x = p.on ? 0.08 : -0.08;
      } else if (comp.type === "relay" && parts.indMat) {
        parts.indMat.emissive.set(p.energized ? "#22c55e" : "#000000");
        parts.indMat.emissiveIntensity = p.energized ? 1.6 : 0;
      } else if (comp.type === "soil" && parts.waterJar?.waterFill) {
        const frac = Math.max(0.12, Math.min(0.92, (p.moisture || 35) / 100));
        parts.waterJar.waterFill.scale.y = frac / 0.35;
        parts.waterJar.waterFill.position.y = 0.03 + 0.18 * frac;
      } else if (comp.type === "pir" && parts.domeMat) {
        parts.domeMat.emissive.set(p.motion ? "#ef4444" : "#000000");
        parts.domeMat.emissiveIntensity = p.motion ? 0.55 : 0;
      } else if (comp.type === "ir_sensor" && parts.detLedMat) {
        parts.detLedMat.emissive.set(p.detected ? "#22c55e" : "#000000");
        parts.detLedMat.emissiveIntensity = p.detected ? 1.6 : 0;
      } else if (comp.type === "mpu6050" && parts.imuTilt) {
        parts.imuTilt.rotation.x = ((p.pitch || 0) * Math.PI) / 180;
        parts.imuTilt.rotation.z = -((p.roll || 0) * Math.PI) / 180;
      } else if ((comp.type === "servo" || comp.type === "stepper") && parts.hornPivot) {
        parts.hornPivot.userData.targetRot = -(((comp.type === "servo" ? (p.angle ?? 90) - 90 : p.angle || 0) * Math.PI) / 180);
      } else if (comp.type === "neopixel" && parts.pixels) {
        (p.pixels || []).forEach((c, idx) => {
          if (parts.pixels[idx]) {
            const off = c === "#0f172a" || c === "#1a1a1a";
            parts.pixels[idx].color.set(c);
            parts.pixels[idx].emissive.set(off ? "#000000" : c);
            parts.pixels[idx].emissiveIntensity = off ? 0 : 1.35;
          }
        });
      } else if (parts.screen) {
        const { ctx, tex } = parts.screen;
        ctx.fillStyle = parts.bg;
        ctx.fillRect(0, 0, 256, 128);
        ctx.fillStyle = parts.fg;
        if (comp.type === "oled") {
          const lines = p.lines || ["", "", ""];
          ctx.font = "bold 18px monospace";
          ctx.fillText(String(lines[0] || "").slice(0, 19), 12, 36);
          ctx.fillText(String(lines[1] || "").slice(0, 19), 12, 70);
          ctx.fillText(String(lines[2] || "").slice(0, 19), 12, 104);
        } else if (comp.type === "lcd1602") {
          ctx.font = "bold 18px monospace";
          ctx.fillText(String(p.row1 || "").slice(0, 16), 12, 48);
          ctx.fillText(String(p.row2 || "").slice(0, 16), 12, 92);
        } else if (comp.type === "sevenseg") {
          ctx.font = "bold 84px monospace";
          ctx.fillText(p.digit || "0", 96, 94);
        }
        tex.needsUpdate = true;
      }
    });
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    if (document.hidden || !this.container || this.container.offsetParent === null) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) * 0.001));
    this.lastFrameTime = now;

    const simRunning = Boolean(window.circuitSim?.isRunning);
    const camMoving =
      this.isDragging ||
      Math.abs(this.zoomVelocity) > 0.0005 ||
      Math.abs(this.velocity.theta) > 0.0002 ||
      Math.abs(this.velocity.phi) > 0.0002 ||
      Math.abs(this.panVelocity.x) > 0.0002 ||
      Math.abs(this.panVelocity.z) > 0.0002 ||
      Math.abs(this.camSpherical.theta - this.desiredSpherical.theta) > 0.0004 ||
      Math.abs(this.camSpherical.phi - this.desiredSpherical.phi) > 0.0004 ||
      Math.abs(this.camSpherical.logRadius - this.desiredSpherical.logRadius) > 0.0004 ||
      Math.abs(this.camTarget.x - this.desiredTarget.x) > 0.0004 ||
      Math.abs(this.camTarget.y - this.desiredTarget.y) > 0.0004 ||
      Math.abs(this.camTarget.z - this.desiredTarget.z) > 0.0004;

    const hasActiveCompAnim = !this.exploreOnly && this.currentProject?.components?.some((c) => {
      const entry = this.compMeshes.get(c.id);
      if (!entry) return false;
      if (c.type === "dcmotor" && (c.props?.speed || 0) > 0) return true;
      if (c.type === "buzzer" && c.props?.active) return true;
      if (entry.parts?.riskHalo) return true;
      if (entry.parts?.agarbatti) {
        const smk = entry.parts.agarbatti.standalone
          ? Boolean(c.props?.lit)
          : (Boolean(c.props?.agarbatti) || (c.props?.ppm || 120) > 220);
        if (smk) return true;
      }
      if (entry.parts?.lighter && (c.props?.flame || (c.props?.temp || 25) > 45 || (c.props?.heatLevel || 0) > 45)) return true;
      return false;
    });

    if (!camMoving && !simRunning && !hasActiveCompAnim && !this.selectedMicroId && now > this._wakeUntil && now > this.txFlashUntil) {
      return;
    }

    const t = (now - this.clockStart) * 0.001;
    const THREE = this.THREE;

    const minLog = Math.log(1.9);
    const maxLog = Math.log(16.0);

    if (Math.abs(this.zoomVelocity) > 0.0005) {
      this.desiredSpherical.logRadius = Math.max(
        minLog,
        Math.min(maxLog, this.desiredSpherical.logRadius + this.zoomVelocity * dt)
      );
      this.zoomVelocity *= Math.exp(-9.0 * dt);
    } else {
      this.zoomVelocity = 0;
    }

    if (this.isDragging) {
      const clampV = (v) => Math.max(-5.5, Math.min(5.5, v));
      this.velocity.theta = this.velocity.theta * 0.45 + clampV(this.dragAccum.theta / dt) * 0.55;
      this.velocity.phi = this.velocity.phi * 0.45 + clampV(this.dragAccum.phi / dt) * 0.55;
      this.panVelocity.x = this.panVelocity.x * 0.45 + clampV(this.dragAccum.panX / dt) * 0.55;
      this.panVelocity.z = this.panVelocity.z * 0.45 + clampV(this.dragAccum.panZ / dt) * 0.55;
      this.dragAccum = { theta: 0, phi: 0, panX: 0, panZ: 0 };
    } else {
      if (Math.abs(this.velocity.theta) > 0.0002 || Math.abs(this.velocity.phi) > 0.0002) {
        this.desiredSpherical.theta += this.velocity.theta * dt;
        this.desiredSpherical.phi = Math.max(0.16, Math.min(1.44, this.desiredSpherical.phi + this.velocity.phi * dt));
        const friction = Math.exp(-5.8 * dt);
        this.velocity.theta *= friction;
        this.velocity.phi *= friction;
      }
      if (Math.abs(this.panVelocity.x) > 0.0002 || Math.abs(this.panVelocity.z) > 0.0002) {
        this.desiredTarget.x += this.panVelocity.x * dt;
        this.desiredTarget.z += this.panVelocity.z * dt;
        const panFriction = Math.exp(-6.0 * dt);
        this.panVelocity.x *= panFriction;
        this.panVelocity.z *= panFriction;
      }
    }

    this.camSpherical.theta = this.damp(this.camSpherical.theta, this.desiredSpherical.theta, 7.5, dt);
    this.camSpherical.phi = this.damp(this.camSpherical.phi, this.desiredSpherical.phi, 7.5, dt);
    this.camSpherical.logRadius = this.damp(this.camSpherical.logRadius, this.desiredSpherical.logRadius, 7.5, dt);

    this.camTarget.x = this.damp(this.camTarget.x, this.desiredTarget.x, 7.5, dt);
    this.camTarget.y = this.damp(this.camTarget.y, this.desiredTarget.y, 7.5, dt);
    this.camTarget.z = this.damp(this.camTarget.z, this.desiredTarget.z, 7.5, dt);

    const r = Math.exp(this.camSpherical.logRadius);
    const sinPhi = Math.sin(this.camSpherical.phi);
    this.camera.position.set(
      this.camTarget.x + r * sinPhi * Math.sin(this.camSpherical.theta),
      this.camTarget.y + r * Math.cos(this.camSpherical.phi),
      this.camTarget.z + r * sinPhi * Math.cos(this.camSpherical.theta)
    );
    this.camera.lookAt(this.camTarget.x, this.camTarget.y, this.camTarget.z);

    // Flash TX LED on Serial traffic
    if (this.txLedMat) {
      const txActive = now < this.txFlashUntil;
      this.txLedMat.emissive.set(txActive ? "#f59e0b" : "#000000");
      this.txLedMat.emissiveIntensity = txActive ? 1.8 : 0;
    }

    // Animate Current Flow pulses on board & wires
    if (this.showFlow) {
      if (this.boardTraceFlow) {
        this.boardTraceFlow.spheres.forEach((sp) => {
          if (this.boardTraceFlow.active) {
            const u = (t * 0.9 + sp.phaseOffset) % 1;
            this.boardTraceFlow.curve.getPointAt(u, sp.mesh.position);
            sp.mesh.material.opacity = 0.9;
          } else {
            sp.mesh.material.opacity = 0;
          }
        });
      }
      this.wireEntries.forEach((we) => {
        we.pulses.forEach((p) => {
          if (we.active && this.showWires) {
            const u = (t * 0.75 + p.offset) % 1;
            we.curve.getPointAt(u, p.mesh.position);
            p.mesh.material.opacity = 0.85;
          } else {
            p.mesh.material.opacity = 0;
          }
        });
      });
    }

    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 600;
    const projVec = this._projVec || (this._projVec = new THREE.Vector3());

    this.microEntries.forEach((entry, id) => {
      const isSelected = id === this.selectedMicroId;
      const isHovered = id === this.hoveredMicroId;
      const lift = (this.exploded ? 0.56 : 0) + (isSelected ? 0.1 + Math.sin(t * 3.0) * 0.018 : isHovered ? 0.05 : 0);
      const targetY = entry.baseY + lift;
      entry.group.position.y = this.damp(entry.group.position.y, targetY, 8.5, dt);

      if (isSelected) {
        entry.mat.emissive.set("#f59e0b");
        entry.mat.emissiveIntensity = 0.42 + Math.sin(t * 3.8) * 0.16;
      } else if (isHovered) {
        entry.mat.emissive.set("#00878f");
        entry.mat.emissiveIntensity = 0.36;
      } else if (entry.mc.shape !== "led") {
        entry.mat.emissive.set("#000000");
        entry.mat.emissiveIntensity = 0;
      }

      const posAttr = entry.leaderLine.geometry.attributes.position;
      posAttr.setY(1, entry.group.position.y);
      posAttr.needsUpdate = true;
      entry.leaderLine.material.opacity = this.exploded || isSelected ? 0.8 : 0;

      if (entry.hotspotEl) {
        entry.group.getWorldPosition(projVec);
        projVec.y += Math.max(0.14, entry.mc.size[1] * 0.55);
        projVec.project(this.camera);
        // Show label when clicked OR when global Labels toggle is active
        const isActivePart = id === this.selectedMicroId || (this.exploreOnly && this.showLabels);
        entry.hotspotEl.classList.toggle("visible", Boolean(this.exploreOnly && this.showLabels));
        const disp = isActivePart && projVec.z < 1 ? "inline-flex" : "none";
        if (entry._lastDisplay !== disp) {
          entry.hotspotEl.style.display = disp;
          entry._lastDisplay = disp;
        }
        if (disp === "inline-flex") {
          const sx = Math.max(54, Math.min(w - 54, (projVec.x * 0.5 + 0.5) * w)).toFixed(1);
          const sy = Math.max(24, Math.min(h - 90, (-projVec.y * 0.5 + 0.5) * h)).toFixed(1);
          const xform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
          if (entry._lastTransform !== xform) {
            entry.hotspotEl.style.transform = xform;
            entry._lastTransform = xform;
          }
        }
      }
    });

    if (this.hotspotLayer && !this.compLabelEl) {
      this.compLabelEl = document.createElement("div");
      this.compLabelEl.className = "hotspot-pin active";
      this.compLabelEl.style.display = "none";
      this.compLabelEl.style.pointerEvents = "none";
      this.hotspotLayer.appendChild(this.compLabelEl);
    }

    // Component labels when global Labels toggle is enabled in 3D Circuit mode
    if (this.hotspotLayer) {
      const activeIds = new Set();
      if (!this.exploreOnly && this.showLabels) {
        this.compMeshes.forEach((ce, cid) => {
          activeIds.add(cid);
          let lbl = this.compLabelEls.get(cid);
          if (!lbl) {
            lbl = document.createElement("div");
            lbl.className = "hotspot-pin visible";
            lbl.style.pointerEvents = "auto";
            lbl.onclick = () => {
              this.setSelectedComp(cid);
              if (this.onSelectComp) this.onSelectComp(cid);
            };
            this.hotspotLayer.appendChild(lbl);
            this.compLabelEls.set(cid, lbl);
          }
          const def = window.CIRCUIT_COMPONENTS[ce.comp?.type];
          const extraVal = ce.comp?.type === "resistor"
            ? ` ${ce.comp.props?.ohms || 220}Ω`
            : ce.comp?.type === "agarbatti"
              ? (ce.comp.props?.lit ? " · LIT" : " · Off")
              : "";
          const labelTxt = `${def?.name || "Part"}${extraVal}`;
          if (lbl._lastText !== labelTxt) {
            lbl.innerHTML = `<span class="hotspot-dot"></span><span>${labelTxt}</span>`;
            lbl._lastText = labelTxt;
          }
          lbl.classList.toggle("active", cid === this.selectedCompId);
          ce.group.getWorldPosition(projVec);
          projVec.y += 0.52;
          projVec.project(this.camera);
          const disp = (projVec.z < 1 && cid !== this.selectedCompId) ? "inline-flex" : "none";
          if (lbl._lastDisplay !== disp) {
            lbl.style.display = disp;
            lbl._lastDisplay = disp;
          }
          if (disp === "inline-flex") {
            const sx = Math.max(60, Math.min(w - 60, (projVec.x * 0.5 + 0.5) * w)).toFixed(1);
            const sy = Math.max(24, Math.min(h - 90, (-projVec.y * 0.5 + 0.5) * h)).toFixed(1);
            const xform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
            if (lbl._lastTransform !== xform) {
              lbl.style.transform = xform;
              lbl._lastTransform = xform;
            }
          }
        });
      }
      this.compLabelEls.forEach((el, cid) => {
        if (!activeIds.has(cid)) {
          el.classList.remove("visible");
          if (el._lastDisplay !== "none") {
            el.style.display = "none";
            el._lastDisplay = "none";
          }
        }
      });
    }

    if (this.compLabelEl && !this.exploreOnly && this.selectedCompId && this.compMeshes.has(this.selectedCompId)) {
      const ce = this.compMeshes.get(this.selectedCompId);
      const def = window.CIRCUIT_COMPONENTS[ce.comp?.type];
      ce.group.getWorldPosition(projVec);
      projVec.y += 0.58;
      projVec.project(this.camera);
      if (projVec.z < 1) {
        const sx = Math.max(70, Math.min(w - 70, (projVec.x * 0.5 + 0.5) * w)).toFixed(1);
        const sy = Math.max(24, Math.min(h - 90, (-projVec.y * 0.5 + 0.5) * h)).toFixed(1);
        const detailTag = ce.comp?.type === "resistor"
          ? ` (${ce.comp.props?.ohms || 220} Ω)`
          : ce.comp?.type === "agarbatti"
            ? (ce.comp.props?.lit ? ` · LIT (${ce.comp.props?.smokePpm || 780} ppm)` : " · Extinguished")
            : "";
        const selTxt = `${def?.name || "Part"}${detailTag}`;
        if (this.compLabelEl._lastText !== selTxt) {
          this.compLabelEl.innerHTML = `<span class="hotspot-dot"></span><span>${selTxt}</span>`;
          this.compLabelEl._lastText = selTxt;
        }
        if (this.compLabelEl._lastDisplay !== "inline-flex") {
          this.compLabelEl.style.display = "inline-flex";
          this.compLabelEl._lastDisplay = "inline-flex";
        }
        const xform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
        if (this.compLabelEl._lastTransform !== xform) {
          this.compLabelEl.style.transform = xform;
          this.compLabelEl._lastTransform = xform;
        }
      } else if (this.compLabelEl._lastDisplay !== "none") {
        this.compLabelEl.style.display = "none";
        this.compLabelEl._lastDisplay = "none";
      }
    } else if (this.compLabelEl && this.compLabelEl._lastDisplay !== "none") {
      this.compLabelEl.style.display = "none";
      this.compLabelEl._lastDisplay = "none";
    }

    if (this.currentProject) {
      this.currentProject.components.forEach((comp) => {
        const entry = this.compMeshes.get(comp.id);
        if (!entry) return;
        if (comp.type === "dcmotor" && comp.props.speed > 0 && entry.parts?.blade) {
          entry.parts.blade.rotation.y += (comp.props.speed / 100) * 14 * dt * (comp.props.dir || 1);
        }
        if ((comp.type === "servo" || comp.type === "stepper") && entry.parts?.hornPivot) {
          const targetRot = entry.parts.hornPivot.userData.targetRot ?? 0;
          entry.parts.hornPivot.rotation.y = this.damp(entry.parts.hornPivot.rotation.y, targetRot, 9, dt);
        }
        if (comp.type === "buzzer" && entry.parts?.pulseRing) {
          if (comp.props.active) {
            const phase = (t * 2.4) % 1;
            const s = 1 + phase * 1.4;
            entry.parts.pulseRing.scale.set(s, s, 1);
            entry.parts.pulseRingMat.opacity = (1 - phase) * 0.75;
          } else {
            entry.parts.pulseRingMat.opacity = 0;
          }
        }
        // Animate 3D Agarbatti smoke plume when lit or PPM elevated
        if (entry.parts?.agarbatti) {
          const smoking = entry.parts.agarbatti.standalone
            ? Boolean(comp.props.lit)
            : (Boolean(comp.props.agarbatti) || (comp.props.ppm || 120) > 220 || (this.currentProject?.components?.some((c) => c.type === "agarbatti" && c.props?.lit)));
          const baseX = entry.parts.agarbatti.standalone ? -0.16 : -0.21;
          const baseY = entry.parts.agarbatti.standalone ? 0.82 : 0.7;
          entry.parts.agarbatti.emberMat.emissiveIntensity = smoking ? 1.9 + Math.sin(t * 9) * 0.5 : 0.08;
          entry.parts.agarbatti.smokePuffs.forEach((sp) => {
            if (!smoking) { sp.mat.opacity = 0; return; }
            const cyc = (t * 0.75 + sp.idx * 0.18) % 1;
            sp.mesh.position.y = baseY + cyc * 0.72;
            sp.mesh.position.x = baseX + Math.sin(t * 2.5 + sp.idx) * 0.06;
            sp.mat.opacity = (1 - cyc) * 0.58;
            sp.mesh.scale.setScalar(0.85 + cyc * 0.9);
          });
        }
        // Animate 3D Lighter flame flicker
        if (entry.parts?.lighter) {
          const lit = Boolean(comp.props.flame || (comp.props.temp || 25) > 45 || (comp.props.heatLevel || 0) > 45);
          entry.parts.lighter.flameMat.opacity = lit ? 0.88 + Math.sin(t * 18) * 0.1 : 0;
          if (lit) {
            entry.parts.lighter.flameMesh.scale.set(1 + Math.sin(t * 15) * 0.12, 1 + Math.cos(t * 19) * 0.18, 1);
          }
        }
        // Pulse Thermal / Fire Risk Halo
        if (entry.parts?.riskHalo) {
          const pulse = 1 + Math.sin(t * 6) * 0.12;
          entry.parts.riskHalo.scale.set(pulse, pulse, 1);
        }
      });
    }

    this.renderer.render(this.scene, this.camera);
  }

  buildFallbackHotspots(board) {
    if (!this.hotspotLayer) return;
    this.hotspotLayer.innerHTML = "";
    (board.microComponents || []).forEach((mc) => {
      const shortTag = mc.tag || mc.name.split("(")[0].trim().split(" ").slice(0, 2).join(" ");
      const btn = document.createElement("button");
      btn.className = "hotspot-pin";
      btn.innerHTML = `<span class="hotspot-dot"></span><span>${shortTag}</span>`;
      btn.title = mc.name;
      btn.onclick = () => {
        this.focusMicroComponent(mc.id);
        if (this.onSelectMicro) this.onSelectMicro(mc.id);
      };
      this.hotspotLayer.appendChild(btn);
      this.microEntries.set(mc.id, { mc, hotspotEl: btn });
    });
    this.refreshHotspotClasses();
  }

  animateFallback() {
    requestAnimationFrame(() => this.animateFallback());
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) * 0.001));
    this.lastFrameTime = now;

    if (this.isDragging) {
      this.velocity.theta = this.velocity.theta * 0.45 + (this.dragAccum.theta / dt) * 0.55;
      this.dragAccum.theta = 0;
    } else if (Math.abs(this.velocity.theta) > 0.0002) {
      this.desiredSpherical.theta += this.velocity.theta * dt;
      this.velocity.theta *= Math.exp(-5.8 * dt);
    }
    if (Math.abs(this.zoomVelocity) > 0.0005) {
      this.desiredSpherical.logRadius = Math.max(Math.log(1.9), Math.min(Math.log(16), this.desiredSpherical.logRadius + this.zoomVelocity * dt));
      this.zoomVelocity *= Math.exp(-9.0 * dt);
    }

    this.camSpherical.theta = this.damp(this.camSpherical.theta, this.desiredSpherical.theta, 7.5, dt);
    this.camSpherical.logRadius = this.damp(this.camSpherical.logRadius, this.desiredSpherical.logRadius, 7.5, dt);

    const canvas = this.fallbackCanvas;
    const board = this.currentBoard;
    if (!canvas || !board) return;
    if (!canvas.width) this.resize();
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    const t = (now - this.clockStart) * 0.001;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#f5f1e6";
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "#e3dcc9";
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 28) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += 28) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const radius = Math.exp(this.camSpherical.logRadius);
    const cx = w * 0.45;
    const cy = h * 0.54;
    const scale = Math.min(w, h) * 0.11 * (6 / radius);

    const projectIso = (x, y, z) => {
      const cos = Math.cos(this.camSpherical.theta);
      const sin = Math.sin(this.camSpherical.theta);
      const rx = x * cos - z * sin;
      const rz = x * sin + z * cos;
      return { x: cx + rx * scale, y: cy + rz * scale * 0.55 - y * scale * 0.85 };
    };

    const [pw, , pd] = board.pcbSize || [3.8, 0.12, 2.1];
    const corners = [
      projectIso(-pw / 2, 0, -pd / 2),
      projectIso(pw / 2, 0, -pd / 2),
      projectIso(pw / 2, 0, pd / 2),
      projectIso(-pw / 2, 0, pd / 2)
    ];
    ctx.beginPath();
    corners.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = board.pcbColor;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#1c1917";
    ctx.stroke();

    (board.microComponents || []).forEach((mc) => {
      const lift = (this.exploded ? 0.55 : 0) + (mc.id === this.selectedMicroId ? 0.14 + Math.sin(t * 3.5) * 0.03 : 0);
      const p = projectIso(mc.pos[0], mc.pos[1] + lift, mc.pos[2]);
      const bw = mc.size[0] * scale * 0.72;
      const bh = mc.size[2] * scale * 0.5;

      ctx.fillStyle = mc.id === this.selectedMicroId ? "#f59e0b" : mc.color;
      ctx.fillRect(p.x - bw / 2, p.y - bh / 2, bw, bh);
      ctx.strokeStyle = "#1c1917";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(p.x - bw / 2, p.y - bh / 2, bw, bh);

      const entry = this.microEntries.get(mc.id);
      if (entry?.hotspotEl) {
        entry.hotspotEl.style.transform = `translate3d(${p.x.toFixed(1)}px, ${(p.y - 16).toFixed(1)}px, 0) translate(-50%, -50%)`;
        entry.hotspotEl.style.display = (mc.id === this.selectedMicroId || this.showLabels) ? "inline-flex" : "none";
      }
    });

    // Enriched 2.5D Fallback Circuit Rendering when not in Explore mode
    if (!this.exploreOnly && this.currentProject) {
      const bb = projectIso(-1.2, 0.05, 0);
      const bbW = scale * 4.4;
      const bbH = scale * 2.3;
      ctx.fillStyle = "#fcfbf7";
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 2;
      ctx.fillRect(bb.x, bb.y - bbH * 0.5, bbW, bbH);
      ctx.strokeRect(bb.x, bb.y - bbH * 0.5, bbW, bbH);
      (this.currentProject.components || []).forEach((comp, idx) => {
        const pt = projectIso(-0.8 + (idx % 4) * 1.1, 0.25, -0.5 + Math.floor(idx / 4) * 0.9);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(9, scale * 0.22), 0, Math.PI * 2);
        ctx.fillStyle = comp.type === "agarbatti" ? (comp.props?.lit ? "#f97316" : "#b45309") : "#0284c7";
        ctx.fill();
        ctx.strokeStyle = "#0f172a";
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = "bold 10px monospace";
        ctx.fillText(window.CIRCUIT_COMPONENTS?.[comp.type]?.name || comp.type, pt.x + 12, pt.y + 4);
      });
    }
  }
}

window.circuit3D = new Circuit3DScene();
