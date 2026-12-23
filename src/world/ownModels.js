// Blender 自製模型（scripts/build_hotel_props.py）的共用入口：建築開始蓋之前先 useModels(assets)，程序道具就改用真模型
import * as THREE from 'three';
let MODELS = null;
export function useModels(assets) { MODELS = assets; }
export const hasModels = () => !!MODELS;
export const own = (name) => { const g = new THREE.Group(); g.add(MODELS.clone(name)); return g; };
