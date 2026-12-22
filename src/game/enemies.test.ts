import { expect, test } from 'vitest';
import { BlockWorld } from './blocks';
import { EYE_HEIGHT } from './config';
import { Enemies } from './enemies';
import { generateMaze } from './maze';
import { collides } from './player';
import { raycast } from './raycast';
import { inside } from './state';

test('seeded enemies occupy distinct distant rooms', () => {
  const maze = generateMaze(12);
  expect(maze.enemies).toEqual(generateMaze(12).enemies);
  expect(maze.enemies).toHaveLength(20);
  const occupied = new Set();
  const startRoom = maze.rooms.find((room) => inside(maze.start.x, maze.start.z, room));
  for (const enemy of maze.enemies) {
    const dx = enemy.x - maze.start.x,
      dz = enemy.z - maze.start.z;
    const distance = Math.hypot(dx, dz);
    expect(distance).toBeGreaterThanOrEqual(60);
    expect(collides(maze.world, enemy.x, enemy.z)).toBe(false);
    expect(
      raycast(maze.world, maze.start.x, EYE_HEIGHT, maze.start.z, dx, 0, dz, undefined, distance),
    ).toBeTruthy();
    const room = maze.rooms.find((room) => inside(enemy.x, enemy.z, room));
    expect(room).toBeDefined();
    expect(room).not.toBe(startRoom);
    occupied.add(room);
  }
  expect(occupied.size).toBe(20);
});

test('enemy windup and attack cadence are consistent at different frame rates', () => {
  for (const fps of [30, 60, 120]) {
    const enemies = new Enemies(new BlockWorld(), [{ x: 16, z: 10 }]);
    let damage = 0;
    for (let i = 0; i < fps * 0.7; i++) damage += enemies.update(1 / fps, 10, 10);
    expect(damage).toBe(0);
    for (let i = 0; i < fps * 1.6; i++) damage += enemies.update(1 / fps, 10, 10);
    expect(damage).toBe(20);
    expect(enemies.units[0].x).toBe(16);
  }
});

test('nearest enemy absorbs the attack until removed', () => {
  const enemies = new Enemies(new BlockWorld(), [
    { x: 18, z: 10 },
    { x: 15, z: 10 },
  ]);
  for (let i = 0; i < 4; i++) {
    expect(enemies.attack(10, 10, 1, 0, 0)).toBe(true);
    for (let j = 0; j < 3; j++) enemies.update(0.1, 10, 10);
  }
  expect(enemies.units[1].hp).toBe(0);
  expect(enemies.units[0].hp).toBe(100);
  expect(enemies.attack(10, 10, 1, 0, 0)).toBe(true);
  expect(enemies.units[0].hp).toBe(70);
});
