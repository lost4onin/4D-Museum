import { describe, expect, it } from 'vitest';
import { splitStory } from './story';

describe('splitStory', () => {
  it('keeps a short story whole', () => {
    expect(splitStory('Un. Deux. Trois.')).toEqual(['Un. Deux. Trois.']);
  });

  it('cuts a long story in two paragraphs', () => {
    expect(splitStory('Un. Deux. Trois. Quatre. Cinq.')).toEqual(['Un. Deux. Trois.', 'Quatre. Cinq.']);
  });

  it('keeps text without a full stop', () => {
    expect(splitStory('Sans point')).toEqual(['Sans point']);
  });
});
