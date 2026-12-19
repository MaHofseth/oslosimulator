import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { rooms } from '../src/shade/rooms';

const compiled = (m: THREE.MeshStandardMaterial) => {
  const s = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  m.onBeforeCompile(s as never, undefined as never);
  return s;
};
describe('Lit windows', () => {
  it('finds its places in the shaders of three.js, and needs the night to light anything', () => {
    const { vertexShader, fragmentShader } = compiled(rooms(new THREE.MeshStandardMaterial()));
    expect(vertexShader).toContain('vRoom = (modelMatrix');
    expect(fragmentShader).toMatch(/#ifdef airNight\s+if \(airNight > \.01\)[\s\S]*totalEmissiveRadiance \+=/);
    expect(fragmentShader.indexOf('diffuseColor *= ')).toBeLessThan(fragmentShader.indexOf('roomLight(vRoom)'));
  });
  it('keeps what the material did before, and shares no program with another kind of glass', () => {
    const plain = rooms(new THREE.MeshStandardMaterial()), own = new THREE.MeshStandardMaterial();
    own.onBeforeCompile = (s) => { s.fragmentShader = `// mine\n${s.fragmentShader}`; };
    expect(compiled(rooms(own, { pane: 'pane' })).fragmentShader.startsWith('// mine')).toBe(true);
    expect(own.customProgramCacheKey()).not.toBe(plain.customProgramCacheKey());
    expect(rooms(new THREE.MeshStandardMaterial()).customProgramCacheKey()).toBe(plain.customProgramCacheKey());
  });
});
