import * as THREE from 'three';

/**
 * What a mirror's picture is drawn into. three.js draws to a texture with other shaders than to the window, so that everything in town would need
 * two of each: the second one was made when something first came into a mirror, with the whole game standing still for up to a quarter of a
 * second, and every material went from one to the other and back in every frame. This one says that it is a screen like the window (as the
 * ones in a headset do), and so holds the finished picture. `reflection` undoes that where it is shown.
 */
export function mirrorPicture(width: number, height: number): THREE.WebGLRenderTarget {
  const target = new THREE.WebGLRenderTarget(width, height, { colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' });
  return Object.assign(target, { isXRRenderTarget: true });
}
/** The glass that shows it, exactly as it was drawn. */
export function reflection(picture: THREE.WebGLRenderTarget): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ map: picture.texture, fog: false, toneMapped: false });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor *= sRGBTransferEOTF( texture2D( map, vMapUv ) );'); };
  m.customProgramCacheKey = () => 'reflection';
  return m;
}
