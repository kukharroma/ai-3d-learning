import { useApp } from '../../store/app';
import { fly, type Pose } from '../../three/camera';
import { LEVEL_BY_ID, LEVEL_R, type LevelNode } from './levels';

/** Домашній ракурс: корінь ширший за решту рівнів */
export const levelHome = (id: string): Pose => (id === 'ai' ? { pos: [9, 7, 43], target: [0, 0, 0] } : id === 'neuron' ? { pos: [9, 6, 36], target: [2, 0, 0] } : { pos: [7, 6, 33], target: [0, 0, 0] });
/** Відстань до вузла в його радіусах, на якій він стає новим світом, і на якій світ стає вузлом */
export const ENTER = 2.9;
export const EXIT = 3.5;

/** Перетворення камери, яке треба застосувати разом зі зміною рівня. */
export const pending: { pose: Pose | null } = { pose: null };

export const portalNode = (parent: string, child: string): LevelNode | undefined => LEVEL_BY_ID[parent].nodes.find((n) => n.child === child);

/** Камера летить у вузол; поріг ENTER сам перемкне рівень. */
export function diveInto(node: LevelNode) {
  const [x, y, z] = node.pos;
  fly({ target: node.pos, pos: [x + node.r * 0.3, y + node.r * 0.25, z + node.r * 1.9] });
}
/** Повернення на рівень вище з тим самим ракурсом. */
export function climbPose(node: LevelNode, pose: Pose): Pose {
  const k = node.r / LEVEL_R;
  return { pos: pose.pos.map((v, i) => node.pos[i] + v * k) as Pose['pos'], target: pose.target.map((v, i) => node.pos[i] + v * k) as Pose['target'] };
}
export function enterPose(node: LevelNode, pose: Pose): Pose {
  const k = LEVEL_R / node.r;
  return { pos: pose.pos.map((v, i) => (v - node.pos[i]) * k) as Pose['pos'], target: pose.target.map((v, i) => (v - node.pos[i]) * k) as Pose['target'] };
}
export const goUp = () => { const { explore, setPath, select } = useApp.getState(); if (explore.path.length > 1) { select(null); setPath(explore.path.slice(0, -1)); } };
