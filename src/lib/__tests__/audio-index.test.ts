import { beforeEach, describe, expect, it } from 'vitest';

import { getAudioEntry, resetAudioIndexCache } from '../audio-index';

beforeEach(() => resetAudioIndexCache());

describe('index audio AzuraCast', () => {
  it('sert uniquement les clés présentes dans l’index', async () => {
    const arabic = await getAudioEntry('ar', '001001');
    expect(arabic?.uid).toBeTypeOf('string');
    expect(arabic?.fileId).toBeTypeOf('number');
    expect(await getAudioEntry('fr', '001001')).not.toBeNull();
    expect(await getAudioEntry('full', '001')).not.toBeNull();
    expect(await getAudioEntry('ar', '001001.mp3')).toBeNull();
    expect(await getAudioEntry('ar', '../../etc/passwd')).toBeNull();
    expect(await getAudioEntry('xx', '001001')).toBeNull();
    expect(await getAudioEntry('ar', '999999')).toBeNull();
  });
});
