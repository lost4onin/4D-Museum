import * as THREE from 'three';

const domeVertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// Navy zenith → ice horizon → bright quartz below (the esplanade's bounce), with a warm glow low ahead (−Z).
const domeFragment = /* glsl */ `
varying vec3 vDir;
void main() {
  float y = vDir.y;
  vec3 zenith = vec3(0.012, 0.025, 0.09);
  vec3 sky = vec3(0.07, 0.17, 0.38);
  vec3 horizon = vec3(0.72, 0.86, 0.92);
  vec3 ground = vec3(0.78, 0.76, 0.72);
  vec3 col = y > 0.0 ? mix(horizon, mix(sky, zenith, smoothstep(0.35, 1.0, y)), smoothstep(0.0, 0.35, y))
                     : mix(horizon, ground, smoothstep(0.0, 0.12, -y));
  float ahead = max(0.0, -vDir.z);
  float sun = pow(ahead, 6.0) * exp(-abs(y - 0.04) * 9.0);
  col += vec3(1.0, 0.82, 0.58) * sun * 2.2;
  gl_FragColor = vec4(col, 1.0);
}`;

/**
 * A small procedural dusk world, only ever seen by the PMREM generator: a gradient dome, a warm low sun ahead, and a
 * white soft-box overhead. Gold, glass and lacquer reflect it, so they read as metal and glass instead of paint.
 */
export function duskEnvironmentScene(): THREE.Scene {
  const scene = new THREE.Scene();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(50, 32, 16),
    new THREE.ShaderMaterial({ vertexShader: domeVertex, fragmentShader: domeFragment, side: THREE.BackSide }),
  );
  dome.name = 'env-dome';
  scene.add(dome);

  const sun = new THREE.Mesh(new THREE.PlaneGeometry(14, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFD9A0').multiplyScalar(6) }));
  sun.name = 'env-sun';
  sun.position.set(-10, 4, -40);
  sun.lookAt(0, 0, 0);
  scene.add(sun);

  const box = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFFFFF').multiplyScalar(1.6) }));
  box.name = 'env-softbox';
  box.position.set(0, 40, 6);
  box.lookAt(0, 0, 0);
  scene.add(box);

  const front = new THREE.Mesh(new THREE.PlaneGeometry(40, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color('#EAF4F8').multiplyScalar(1.2) }));
  front.name = 'env-front';
  front.position.set(0, 8, 40);
  front.lookAt(0, 0, 0);
  scene.add(front);
  return scene;
}

/** Bakes the dusk environment once for a renderer; the caller assigns it to `scene.environment`. */
/** The cube size is small on purpose: the dusk world is soft, and the bake cost grows with the square of it. */
export function bakeDuskEnvironment(renderer: THREE.WebGLRenderer, size = 128): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const source = duskEnvironmentScene();
  const target = pmrem.fromScene(source, 0.04, 0.1, 100, { size });
  source.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
  pmrem.dispose();
  return target.texture;
}
