// WebGPU: la luz horneada (y con ella el suelo mojado y la luz de farolas) esta pendiente de reescribir en TSL
import * as THREE from 'three';
export const HORNO = { hLuz: { value: null }, hArea: { value: new THREE.Vector4(0, 0, 1, 0) } };
export function creaHornero() { return { paso() {}, apaga() {} }; }
