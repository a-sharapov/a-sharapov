import { afterEach, describe, expect, test } from 'bun:test';
import { Group } from 'three';
import {
  CARD_LEAN,
  CARD_SIZE,
  CARD_SLOT,
} from '#lib/components/@Viewer/Scene/card-face.ts';
import {
  contactWeight,
  PLANE_FOOT,
} from '#lib/components/@Viewer/Scene/models/desk-contact.ts';
import { createPlaneFold } from '#lib/components/@Viewer/Scene/models/plane-fold.ts';
import {
  cardEdge,
  movers,
  resetMovers,
  trackMovers,
} from '#lib/components/@Viewer/Scene/movers.ts';

afterEach(resetMovers);

describe('контактные тени стола', () => {
  test('сдвиг комнаты и поворот предмета учитываются в одном кадре', () => {
    const room = new Group();
    const paper = new Group();
    paper.name = 'actor-resume';
    room.add(paper);
    const { position, right } = movers['actor-resume'];
    trackMovers(room, 1 / 60);
    room.position.set(1, 0, 3);
    room.rotation.y = Math.PI / 2;
    paper.position.set(3, 0, -2);
    paper.rotation.y = Math.PI / 4;
    trackMovers(room, 1 / 60);
    expect(position.x).toBeCloseTo(-1, 8);
    expect(position.z).toBeCloseTo(0, 8);
    expect(right.x).toBeCloseTo(-Math.SQRT1_2, 8);
    expect(right.y).toBeCloseTo(-Math.SQRT1_2, 8);
  });

  test('тень следует за нижней кромкой наклонной визитки и исчезает в полёте', () => {
    const room = new Group();
    const card = new Group();
    room.add(card);
    card.name = 'card';
    card.rotation.x = CARD_LEAN;
    card.position.fromArray(CARD_SLOT);
    card.translateY(CARD_SIZE[1] / 2);
    trackMovers(room, 1 / 60);
    CARD_SLOT.forEach(
      (v, i) => void expect(cardEdge.getComponent(i)).toBeCloseTo(v, 8)
    );
    card.position.y += 2;
    trackMovers(room, 1 / 60);
    expect(contactWeight(cardEdge.y)).toBe(0);
  });

  test('при подъёме или разворачивании листа контакт плавно исчезает', () => {
    expect(contactWeight(0)).toBe(1);
    expect(contactWeight(0.65)).toBeCloseTo(0.5);
    expect(contactWeight(0, 0.15)).toBeCloseTo(0.5);
    expect(contactWeight(1.3)).toBe(0);
    expect(contactWeight(0, 1)).toBe(0);
  });

  test('три угла тени на столе совпадают с опорами сложенного самолётика', async () => {
    const source = await Bun.file(
      new URL(
        '../../lib/components/@Viewer/Scene/models/svg/paper-plane.svg',
        import.meta.url
      )
    ).text();
    const floor = createPlaneFold(source)
      .pose(0, [29.7, 21])
      .filter(({ 1: y }) => y < 1e-3);
    const {
      nose: { 0: x, 1: z },
      width,
      length,
    } = PLANE_FOOT;
    const tail = z - length;
    for (const { 0: cx, 1: cz } of [
      [x, z],
      [x, tail],
      [x - width, tail],
    ] as const) {
      expect(
        floor.some(({ 0: px, 2: pz }) => Math.hypot(cx - px, cz - pz) < 0.01)
      ).toBe(true);
    }
  });
});
