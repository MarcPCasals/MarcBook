import {test} from 'node:test';
import assert from 'node:assert/strict';
import {maxCardPhoto,validCardPhoto,prepareCardPhoto} from '../../Personal/compra/card-photo.js';

test('Només accepta dades JPEG acotades, sense URL extern ni contingut executable', () => {
  assert.equal(validCardPhoto('data:image/jpeg;base64,AAAA'),true);
  for (const value of [null,'https://example.test/card.jpg','javascript:alert(1)','data:text/html;base64,AAAA','data:image/svg+xml;base64,AAAA','data:image/jpeg;base64,AA%20AA','data:image/jpeg;base64,'+'A'.repeat(maxCardPhoto)]) {
    assert.equal(validCardPhoto(value),false);
  }
});

test('Refusa un fitxer massa gran abans de carregar-lo en memòria', async () => {
  await assert.rejects(prepareCardPhoto({size:26*1024*1024}),/menys de 25 MB/);
});
