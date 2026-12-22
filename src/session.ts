import {
  Group,
  InstancedMesh,
  Mesh,
  LineSegments,
  Scene,
  type DataArrayTexture,
  type Material,
  type Object3D,
  type PerspectiveCamera,
} from 'three';
import { Enemies } from './game/enemies';
import { Exploration } from './game/exploration';
import { generateMaze } from './game/maze';
import { Mining } from './game/mining';
import { Player } from './game/player';
import { GameState } from './game/state';
import { WalkCycle } from './game/walkCycle';
import { createBlockMaterial } from './render/blockMaterial';
import { Debris } from './render/debris';
import { EnemyView } from './render/enemyView';
import { Hand } from './render/hand';
import { MazeView } from './render/mazeView';
import { MiningOverlay } from './render/miningOverlay';

export class Session {
  readonly state = new GameState();
  readonly exploration = new Exploration();
  readonly walk = new WalkCycle();
  readonly hand = new Hand();
  readonly debris = new Debris();
  readonly maze;
  readonly player;
  readonly enemies;
  readonly mining;
  readonly view;
  readonly outline;
  readonly robots;
  readonly generation;
  readonly meshing;
  mapDelay = 0;
  hurt = 0;
  private readonly group = new Group();

  constructor(
    readonly seed: number,
    scene: Scene,
    camera: PerspectiveCamera,
    texture: DataArrayTexture,
  ) {
    const start = performance.now();
    this.maze = generateMaze(seed);
    const generated = performance.now();
    this.view = new MazeView(this.maze, createBlockMaterial(texture));
    this.generation = generated - start;
    this.meshing = performance.now() - generated;
    const { world } = this.maze;
    this.player = new Player(world, this.maze.start.x, this.maze.start.z);
    this.enemies = new Enemies(world, this.maze.enemies);
    this.robots = new EnemyView(this.enemies);
    this.mining = new Mining(world, this.state);
    this.outline = new MiningOverlay(world);
    this.outline.update(this.mining);
    this.group.add(this.view, this.outline, this.robots, this.debris);
    this.hand.layout(camera);
    this.hand.update(0, this.walk, -1, false);
    camera.add(this.hand);
    scene.add(this.group);
  }

  dispose() {
    const materials = new Set<Material>();
    const release = (object: Object3D) => {
      if (object instanceof Mesh || object instanceof LineSegments) {
        object.geometry.dispose();
        const material = object.material;
        if (!Array.isArray(material)) materials.add(material);
      }
      if (object instanceof InstancedMesh) object.dispose();
    };
    this.group.traverse(release);
    this.hand.traverse(release);
    for (const material of materials) material.dispose();
    this.outline.disposeTextures();
    this.group.removeFromParent();
    this.hand.removeFromParent();
  }
}
