import { describe, expect, it } from 'vitest';
import { STAGES } from './stage-keys';
import {
  stageKeys,
  stageMetadata,
  stageKeysLabel,
  stageColors,
  getStageColor,
  getStageResponsibility,
  getStageOrder,
  isStageAtOrAfter,
} from './stages';

describe('stage metadata', () => {
  it('defines metadata for every stage', () => {
    expect(Object.keys(stageMetadata).sort()).toEqual([...STAGES].sort());
  });

  it('preserves the canonical stage keys', () => {
    expect(stageKeys).toEqual(STAGES);
  });

  it('exposes consistent derived metadata', () => {
    for (const stage of STAGES) {
      expect(stageKeysLabel[stage]).toBe(stageMetadata[stage].label);
      expect(stageColors[stage]).toBe(stageMetadata[stage].color);
      expect(getStageColor(stage)).toBe(stageMetadata[stage].color);
      expect(getStageResponsibility(stage)).toBe(
        stageMetadata[stage].responsibility
      );
    }
  });

  it('assigns unique order values to regular stages', () => {
    const orders = STAGES.map(getStageOrder).filter(
      (order): order is number => order !== null
    );

    expect(new Set(orders).size).toBe(orders.length);
  });

  it('classifies stages by responsibility', () => {
    expect(
      STAGES.filter((stage) => getStageResponsibility(stage) === 'recruiter')
    ).toEqual(['a', 'c', 'd', 'e', 'f']);

    expect(getStageResponsibility('b')).toBe('candidate');
    expect(getStageResponsibility('z')).toBe('suspended');
    expect(getStageResponsibility('s')).toBe('completed');
    expect(getStageResponsibility('r')).toBe('completed');
  });
});

describe('stage ordering', () => {
  it('preserves the regular workflow order', () => {
    const ordered = STAGES.filter(
      (stage) => getStageOrder(stage) !== null
    ).sort((a, b) => getStageOrder(a)! - getStageOrder(b)!);

    expect(ordered).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 's']);
  });

  it('compares regular stages correctly', () => {
    expect(isStageAtOrAfter('a', 'b')).toBe(false);
    expect(isStageAtOrAfter('b', 'b')).toBe(true);
    expect(isStageAtOrAfter('c', 'b')).toBe(true);
    expect(isStageAtOrAfter('s', 'f')).toBe(true);
  });

  it('does not order special stages', () => {
    expect(getStageOrder('z')).toBeNull();
    expect(getStageOrder('r')).toBeNull();

    expect(isStageAtOrAfter('z', 'b')).toBe(false);
    expect(isStageAtOrAfter('r', 'b')).toBe(false);
    expect(isStageAtOrAfter('b', 'z')).toBe(false);
    expect(isStageAtOrAfter('z', 'z')).toBe(false);
  });
});
