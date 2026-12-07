"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { ITEM_KINDS } from "@/lib/labels";
import type { Season } from "@/lib/types";
import { SUN_ELEVATION, footprint, northVector } from "../_lib/geometry";
import type { PlanItem } from "../_lib/types";

type Props = {
  items: PlanItem[];
  width: number;
  length: number;
  northRotation: number;
  season: Season;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
};

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch {
    return false;
  }
}

type Ctx = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  objects: THREE.Group;
  ground: THREE.Group;
  sun: THREE.DirectionalLight;
};

function disposeGroup(g: THREE.Object3D) {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
    else mat?.dispose();
  });
  g.clear();
}

/** three.js view: extruded boxes / cylinders with heights from ITEM_KINDS, sun from the south. */
export default function Planner3D(p: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const ctxRef = useRef<Ctx | null>(null);
  const onSelectRef = useRef(p.onSelect);
  const sizeKey = useRef("");
  const [failed, setFailed] = useState(() => !webglAvailable());
  const { items, width, length, northRotation, season, selectedId } = p;

  useEffect(() => {
    onSelectRef.current = p.onSelect;
  }, [p.onSelect]);

  // Renderer, camera, controls: created once.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    if (failed) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      queueMicrotask(() => setFailed(true));
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.touchAction = "none";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#EAF3EB");
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 2000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI / 2.15;
    controls.minDistance = 2;
    controls.maxDistance = 400;

    scene.add(new THREE.HemisphereLight(0xffffff, 0x88aa88, 0.9));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    scene.add(sun);
    scene.add(sun.target);

    const ground = new THREE.Group();
    const objects = new THREE.Group();
    scene.add(ground, objects);
    ctxRef.current = { renderer, scene, camera, controls, objects, ground, sun };

    const resize = () => {
      const w = host.clientWidth || 600;
      const h = host.clientHeight || 400;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    // Click (not drag) selects an object.
    const ray = new THREE.Raycaster();
    let down: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => (down = { x: e.clientX, y: e.clientY });
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
      const r = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      const hit = ray.intersectObjects(objects.children, true)[0];
      let o: THREE.Object3D | null = hit?.object ?? null;
      while (o && !o.userData.itemId) o = o.parent;
      onSelectRef.current((o?.userData.itemId as string | undefined) ?? null);
    };
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointerup", onUp);

    let raf = 0;
    const loop = () => {
      controls.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointerup", onUp);
      controls.dispose();
      disposeGroup(objects);
      disposeGroup(ground);
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      ctxRef.current = null;
    };
  }, [failed]);

  // Ground, camera target and sun follow the garden size / season.
  useEffect(() => {
    const c = ctxRef.current;
    if (!c) return;
    const W = width;
    const L = length;
    disposeGroup(c.ground);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(W, L), new THREE.MeshStandardMaterial({ color: "#CFE5CF" }));
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(W / 2, 0, L / 2);
    plane.receiveShadow = true;
    c.ground.add(plane);
    const grid = new THREE.GridHelper(Math.max(W, L), Math.max(1, Math.round(Math.max(W, L))), 0xb9d3bc, 0xdfeae0);
    grid.position.set(Math.max(W, L) / 2, 0.005, Math.max(W, L) / 2);
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.7;
    c.ground.add(grid);

    const center = new THREE.Vector3(W / 2, 0, L / 2);
    const span = Math.max(W, L);
    const key = `${W}x${L}`;
    if (sizeKey.current !== key) {
      sizeKey.current = key;
      c.controls.target.copy(center);
      c.camera.position.set(W / 2 + span * 0.55, span * 0.75, L / 2 + span * 1.0);
      c.controls.update();
    }

    const n = northVector(northRotation);
    const elev = (SUN_ELEVATION[season] * Math.PI) / 180;
    const dist = span * 2;
    // Sun at noon from the south (opposite of north).
    c.sun.position.set(center.x - n.x * Math.cos(elev) * dist, Math.sin(elev) * dist, center.z - n.y * Math.cos(elev) * dist);
    c.sun.target.position.copy(center);
    const cam = c.sun.shadow.camera;
    cam.left = -span;
    cam.right = span;
    cam.top = span;
    cam.bottom = -span;
    cam.near = 0.5;
    cam.far = dist * 3;
    cam.updateProjectionMatrix();
  }, [width, length, northRotation, season]);

  // Objects.
  useEffect(() => {
    const c = ctxRef.current;
    if (!c) return;
    disposeGroup(c.objects);
    for (const it of items) {
      const def = ITEM_KINDS[it.kind];
      const fp = footprint(it);
      // meshes use the own size; the group turns them (clockwise on the plan = -y in 3D)
      const f = { w: it.width, h: it.length };
      const h = Math.max(0.03, def.height);
      const sel = it.id === selectedId;
      const group = new THREE.Group();
      group.userData.itemId = it.id;
      group.position.set(it.x + fp.w / 2, 0, it.y + fp.h / 2);
      group.rotation.y = (-it.rotation * Math.PI) / 180;
      const mat = new THREE.MeshStandardMaterial({
        color: def.fill,
        transparent: it.kind === "greenhouse",
        opacity: it.kind === "greenhouse" ? 0.55 : 1,
        emissive: sel ? new THREE.Color("#2E7D32") : new THREE.Color("#000000"),
        emissiveIntensity: sel ? 0.35 : 0,
      });
      if (it.kind === "fruit_tree") {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, h * 0.45, 12), new THREE.MeshStandardMaterial({ color: "#7A5A3A" }));
        trunk.position.y = (h * 0.45) / 2;
        trunk.castShadow = true;
        const crown = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14), mat);
        crown.scale.set(f.w, h * 0.6, f.h);
        crown.position.y = h * 0.45 + h * 0.25;
        crown.castShadow = true;
        group.add(trunk, crown);
      } else if (def.round) {
        const geo = new THREE.CylinderGeometry(0.5, 0.5, h, 32);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.scale.set(f.w, 1, f.h);
        mesh.position.y = h / 2;
        mesh.castShadow = h > 0.2;
        mesh.receiveShadow = true;
        group.add(mesh);
      } else if (it.kind === "house" || it.kind === "shed" || it.kind === "gazebo") {
        const wallH = h * 0.7;
        const body = new THREE.Mesh(new THREE.BoxGeometry(f.w, wallH, f.h), mat);
        body.position.y = wallH / 2;
        body.castShadow = true;
        body.receiveShadow = true;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(f.w, f.h) / 2, h - wallH, 4), new THREE.MeshStandardMaterial({ color: "#8A5A44" }));
        roof.rotation.y = Math.PI / 4;
        roof.scale.set(f.w / Math.hypot(f.w, f.h) * Math.SQRT2, 1, f.h / Math.hypot(f.w, f.h) * Math.SQRT2);
        roof.position.y = wallH + (h - wallH) / 2;
        roof.castShadow = true;
        group.add(body, roof);
      } else {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(f.w, h, f.h), mat);
        mesh.position.y = h / 2;
        mesh.castShadow = h > 0.2;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
      if (sel) {
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(f.w + 0.1, h + 0.1, f.h + 0.1)), new THREE.LineBasicMaterial({ color: "#1F5F24" }));
        edges.position.y = h / 2;
        group.add(edges);
      }
      c.objects.add(group);
    }
  }, [items, selectedId]);

  if (failed) {
    return (
      <div role="alert" className="flex h-full items-center justify-center p-6 text-center text-sm text-muted">
        3D zobrazení tento prohlížeč nepodporuje (WebGL není dostupné). Použijte 2D mapu.
      </div>
    );
  }
  return <div ref={hostRef} className="h-full w-full" aria-label="3D náhled zahrady. Tažením otáčíte, kolečkem přibližujete, klepnutím vyberete objekt." role="img" />;
}
