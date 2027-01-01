// valores que comparten los materiales en TSL; los pone al dia el cielo en cada fotograma
import * as THREE from 'three';
import { uniform } from 'three/tsl';
export const SOL = uniform(new THREE.Vector3(.4, .7, .5).normalize()), NOCHE = uniform(0), NIEBLA = uniform(new THREE.Color()), VIENTO = uniform(new THREE.Vector3(.2, 1, 0)), REL = uniform(0);
