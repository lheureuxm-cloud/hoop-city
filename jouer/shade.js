// Surface shaders: skin with light bleeding under it, cloth with trims and fuzz, fur shells, wet eyes.
import * as THREE from 'three';
import { weave } from './paint.js';

// cut-out hair writes no alpha of its own: drawn straight to the page, half-covered pixels would let the page shine through
const SOLID = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
export const Q = { high: true };                               // turned down on phones
const NOISE = `
float hs(vec3 p){ p = fract(p*.3183099+vec3(.1,.17,.13)); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fine(vec3 p, float f){ float k = 1. - smoothstep(.35, 1.2, length(fwidth(p))*f); return k <= 0. ? .5 : mix(.5, vn(p*f), k); }\n`;
const VD = `attribute vec4 aux; attribute vec4 aux2; attribute vec3 lid; varying vec4 vAux; varying vec4 vAux2; varying vec3 vRest; varying vec3 vRoot; uniform float uLid, uFat; uniform vec3 uSway;\n`;
const FD = `varying vec4 vAux; varying vec4 vAux2; varying vec3 vRest; varying vec3 vRoot;` + NOISE;
// a heavier or leaner body: skin and clothes move out together, hands, feet and face stay
const GIRTH = '\n{ float bx = abs( position.x ); vec3 bn = bx < .22 && position.y > 1.1 ? normalize( vec3( position.x, 0., position.z - .02 ) + normal * .15 ) : normal; transformed += bn * uFat * ( 1. - smoothstep( .44, .54, bx ) ) * ( 1. - smoothstep( 1.58, 1.70, position.y ) ) * smoothstep( .10, .32, position.y ); }';
const LIT = THREE.ShaderChunk.lights_physical_pars_fragment;
// light wraps a little round soft things; red goes furthest in skin
const wrap = v => { const a = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', b = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );'; if (!LIT.includes(a) || !LIT.includes(b)) throw new Error('three.js version'); return LIT.replace(b, `vec3 wr = ${v}; float ndl = dot( geometryNormal, directLight.direction ); vec3 irw = saturate( ( vec3( ndl ) + wr ) / ( 1. + wr ) ); reflectedLight.directDiffuse += irw * directLight.color * BRDF_Lambert( material.diffuseColor );`); };
const AO = `
float aoV = vAux2.w; reflectedLight.indirectDiffuse *= aoV; reflectedLight.indirectSpecular *= aoV * aoV; reflectedLight.directDiffuse *= mix( .72, 1., aoV ); reflectedLight.directSpecular *= mix( .5, 1., aoV );`;
function shader(m, key, U, { head = '', color = '', rough = '', light, end = '', vert = '', norm = '' }) {
  m.userData.u = U; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = VD + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAux = aux; vAux2 = aux2; vRest = position; vRoot = lid;' + (vert || 'transformed += lid * uLid;') + GIRTH).replace('#include <skinning_vertex>', '#include <skinning_vertex>\ntransformed += uSway * aux2.x * step( .5, aux2.y );');
    let f = FD + head + '\n' + s.fragmentShader; f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + color).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rough).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + norm).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + AO).replace('#include <opaque_fragment>', end + '\n#include <opaque_fragment>'); if (light) f = f.replace('#include <lights_physical_pars_fragment>', light); s.fragmentShader = f;
  }; m.customProgramCacheKey = () => 'hc' + key + Q.high; return m;
}
const u = v => ({ value: v }), C = c => u(new THREE.Color(c)), sway = () => ({ uLid: u(.16), uFat: u(0), uSway: u(new THREE.Vector3()) });
export function skinMat() {
  const U = { ...sway(), uTone: C('#fff'), uHair: C('#111'), uScalp: u(new THREE.Vector4(0, 0, 1, 0)), uWave: u(0), uBeard: u(new THREE.Vector4()), uBeard2: u(new THREE.Vector2()), uSweat: u(.25), uSkinK: u(0), uCa: C('#fff'), uCb: C('#fff') };
  return shader(new THREE.MeshStandardMaterial({ roughness: .5 }), 'skin', U, {
    head: `uniform vec3 uTone, uHair, uCa, uCb; uniform vec4 uScalp, uBeard; uniform vec2 uBeard2; uniform float uWave, uSweat, uSkinK; float gHair, gRel;
      // where along the limb, and on which side of it
      vec3 limb( vec3 p ) { vec3 q = vec3( abs( p.x ), p.yz ); if ( q.x > .165 && q.y > 1.02 ) { const vec3 S = vec3( .217, 1.61, .023 ), E = vec3( .417, 1.382, .027 ), H = vec3( .57, 1.231, .252 ); vec3 a = normalize( E - S ), b = normalize( H - E ); float t = dot( q - S, a ), v = dot( q - E, b ), l = length( E - S ); vec3 d = v > 0. ? b : a, r = q - ( v > 0. ? E + b * v : S + a * t ), e = normalize( cross( d, vec3( 0., 0., 1. ) ) ); return vec3( min( t, l ) + max( v, 0. ), atan( dot( r, cross( d, e ) ), dot( r, e ) ), .040 ); }
        if ( q.y < 1.12 ) return vec3( q.y, atan( q.z - .02, q.x - mix( .20, .125, smoothstep( .1, 1., q.y ) ) ), .058 ); return vec3( q.y, atan( p.z - .035, p.x ), .034 ); }
      vec4 band( float q, float s, float w ) { float id = floor( q ), f = q - id; return vec4( smoothstep( 0., .14 + w, f ) * smoothstep( 1.25, .7, f ), f, hs( vec3( id * 1.7, s, 4. ) ), hs( vec3( id * 3.1, s, 9. ) ) ); }`,
    color: `
      diffuseColor.rgb *= uTone; float n2 = fine( vRest, 240. ), n1 = fine( vRest * vec3( 1., .55, 1. ), 1100. );
      float sc = smoothstep( .38, .56, vAux.x + ( n2 - .5 ) * .10 ) * uScalp.x; sc *= mix( 1., smoothstep( uScalp.y, uScalp.z, vAux.y + ( n2 - .5 ) * .04 ), uScalp.w );
      vec3 hc = uHair; if ( uWave > 0. ) { float d = length( ( vRest - vec3( 0., 1.975, .005 ) ) * vec3( 1., 1.15, .9 ) ); hc *= .55 + .9 * smoothstep( -.4, .9, sin( d * 430. + 2.2 * vn( vRest * 32. ) ) ); }
      float bd = dot( vec4( vAux.zw, vAux2.xy ), uBeard ) + vAux2.z * uBeard2.x; bd = ( uBeard2.y < .5 ? smoothstep( 0., 1., bd + ( n2 - .5 ) * .3 ) : smoothstep( .22, .62, bd + ( n2 - .5 ) * .22 ) ) * uBeard2.y;
      gHair = max( sc, bd ); float hh = gHair * ( .90 + .40 * ( n1 - .5 ) * 2. * ( 1. - gHair * .6 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, sc > bd ? hc : uHair, clamp( hh, 0., .97 ) ); gRel = 0.;
      if ( uSkinK > .5 && uSkinK < 1.5 ) {                       // strips of old linen, a second pass crossing the first
        vec3 c = limb( vRest ); float wob = ( vn( vRest * 9. ) - .5 ) * 1.1, fr = ( fine( vRest, 170. ) - .5 ) * .09, tw = c.y / 6.28318, q1 = c.x / c.z + tw + wob + fr, q2 = c.x / ( c.z * 1.3 ) - 2. * tw + wob * .9 + fr + .4, w1 = min( .25, length( fwidth( vRest ) ) / c.z ); vec4 a = band( q1, 1., w1 ), b = band( q2, 2., w1 ); float over = step( .50, b.z ) * smoothstep( 0., .02 + w1, b.y ) * smoothstep( 1., .98 - w1, b.y );
        float f = mix( a.y, b.y, over ), v = mix( a.w, b.w, over ); gRel = mix( a.x, 1.3 + b.x, over ) * .0026; vec3 k = uCa * ( .58 + .62 * v ); k *= mix( .16, 1., smoothstep( - w1, .20 + w1, f ) ) * mix( .60, 1., smoothstep( 1.02, .80, f ) ); k *= .74 + .52 * fine( vRest * vec3( 1., .35, 1. ), 800. ); k *= .90 + .20 * fine( vRest * vec3( .4, 1.6, .4 ), 500. ); k = mix( k, k * vec3( .42, .30, .19 ), smoothstep( .42, .78, vn( vRest * 12. ) * .65 + vn( vRest * 41. ) * .35 ) * .85 );
        float gap = smoothstep( .84, .97, a.w ) * smoothstep( .55, .75, f ) * ( 1. - over ); k = mix( k, uCb * .6, gap ); float slit = smoothstep( .0185, .0135, abs( vRest.y - 1.868 + ( vn( vRest * 60. ) - .5 ) * .012 ) ) * smoothstep( .05, .085, vRest.z ) * smoothstep( .078, .062, abs( vRest.x ) ); k = mix( k, uCb * .30, slit ); diffuseColor.rgb = k; gHair = 1.;
      } else if ( uSkinK > 1.5 ) { vec3 c = limb( vRest ); diffuseColor.rgb = mix( uCa, uCb, step( c.x + .03 * sin( c.y * 7. ), .115 ) * step( .165, abs( vRest.x ) ) * step( 1.02, vRest.y ) ) * .45; gHair = 1.; }`,
    norm: `if ( uSkinK > .5 && uSkinK < 1.5 ) { vec3 px = - dFdx( vViewPosition ), py = - dFdy( vViewPosition ), r1 = cross( py, normal ), r2 = cross( normal, px ); float dt = dot( px, r1 ), lim = .42 * length( px ); vec3 gr = sign( dt ) * ( clamp( dFdx( gRel ), - lim, lim ) * r1 + clamp( dFdy( gRel ), - lim, lim ) * r2 ); normal = normalize( abs( dt ) * normal - gr ); }`,
    rough: `float oil = smoothstep( .10, .17, vRest.z ) * step( 1.72, vRest.y ); roughnessFactor = mix( .56, .47, oil ) - uSweat * ( .10 + .16 * vn( vRest * 55. ) ); roughnessFactor = mix( roughnessFactor, .95, gHair );`,
    light: wrap('( uSkinK > .5 ? vec3( .12 ) : vec3( .38, .13, .07 ) )'),
  });
}
let W; const weaves = () => W ||= { mesh: weave('mesh'), knit: weave('knit'), twill: weave('twill') };
export function clothMat(map) {
  const U = { ...sway(), uTa: C('#fff'), uTb: C('#fff'), uTw: u(new THREE.Vector4()), uRib: u(new THREE.Vector4()), uFuzz: u(.35), uQuilt: u(0), uTorn: u(0) };
  const m = shader(new THREE.MeshStandardMaterial({ map, roughness: .82, side: THREE.DoubleSide, normalMap: weaves().mesh, normalScale: new THREE.Vector2(.5, .5) }), 'cloth', U, {
    head: 'uniform vec3 uTa, uTb; uniform vec4 uTw, uRib; uniform float uFuzz, uQuilt, uTorn;',
    // aux: distances to neck, armhole, hem, cuff (12 cm = 1). uTw: trim widths, uRib: which of them are ribbed knit
    color: `
      { vec4 d = vAux * .12, w = max( fwidth( d ), 1e-5 ), a = 1. - smoothstep( uTw - w, uTw + w, d ); a *= step( .0001, uTw ); vec4 ln = ( 1. - smoothstep( uTw * .28 - w, uTw * .28 + w, abs( d - uTw * .52 ) ) ) * ( 1. - uRib );
      float t = max( max( a.x, a.y ), max( a.z, a.w ) ), l = max( max( a.x * ln.x, a.y * ln.y ), max( a.z * ln.z, a.w * ln.w ) ), r = max( max( a.x * uRib.x, a.y * uRib.y ), max( a.z * uRib.z, a.w * uRib.w ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, mix( uTa, uTb, l * .0 + ln.x * a.x * step( uRib.x, .5 ) * .0 ), t ); diffuseColor.rgb *= 1. - r * .34 * ( .5 + .5 * sin( vMapUv.x * 1500. ) ) * ( 1. - smoothstep( .3, 1., fwidth( vMapUv.x ) * 240. ) );
      vec4 e = 1. - smoothstep( vec4( 0. ), w * 1.5 + .0011, abs( d - uTw ) ); diffuseColor.rgb = mix( diffuseColor.rgb, uTb, dot( e * step( .0001, uTw ) * ( 1. - uRib ), vec4( .9 ) ) ); diffuseColor.rgb *= 1. - .5 * dot( e * step( .0001, uTw ) * uRib, vec4( 1. ) ); }
      if ( uQuilt > 0. ) { float q = abs( sin( ( vRest.y - 1.04 ) / .078 * 3.14159 ) ); diffuseColor.rgb *= .66 + .42 * smoothstep( 0., .55, q ); }
      if ( uTorn > 0. ) { float e = vn( vRest * vec3( 34., 2., 34. ) ) * .7 + vn( vRest * vec3( 120., 6., 120. ) ) * .3; if ( vAux.z * .12 < .045 * smoothstep( .42, .95, e ) ) discard; float d = smoothstep( .46, .80, vn( vRest * 9. ) * .6 + vn( vRest * 31. ) * .4 ); diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * .55 + vec3( .030, .021, .012 ), d * .8 ); }
      if ( ! gl_FrontFacing ) diffuseColor.rgb *= .45;`,
    light: wrap('vec3( .10 )'),
    end: `outgoingLight += pow( 1. - saturate( dot( normal, normalize( vViewPosition ) ) ), 3. ) * uFuzz * ( diffuseColor.rgb * .8 + .05 ) * ( reflectedLight.indirectDiffuse / max( diffuseColor.rgb, vec3( .02 ) ) * .8 + .02 );`,
  }); m.userData.fabric = (k, rep, s, r) => { m.normalMap = weaves()[k]; m.normalMap.repeat.set(1.41 * rep, .72 * rep); m.normalScale.set(s, s); m.roughness = r; }; return m;
}
export function miscMat() {                                    // shoes' laces, socks, straps, metal: roughness and metalness ride on the vertices
  return shader(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'misc', sway(), { color: `if ( vAux.z > .5 ) diffuseColor.rgb *= .86 + .22 * fine( vRest * vec3( 1., .35, 1. ), 620. ); if ( ! gl_FrontFacing ) diffuseColor.rgb *= .6;`, rough: 'roughnessFactor = vAux.x;', light: wrap('vec3( .05 )'), head: '', end: '' });
}
export const metal = m => { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vAux.y;'); }; return m; };
export function shoeMat(map) { return shader(new THREE.MeshStandardMaterial({ map, roughness: .55, side: THREE.DoubleSide, bumpMap: map, bumpScale: .6 }), 'shoe', sway(), { color: 'if ( vAux.x > .5 && vAux2.z < .5 ) diffuseColor.rgb *= .35; if ( ! gl_FrontFacing ) diffuseColor.rgb *= .3;', rough: 'roughnessFactor = mix( .50, .74, vAux2.z );' }); }
export function strandMat() {
  return shader(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62 }), 'strand', { ...sway(), uKind: u(0) }, {
    head: 'uniform float uKind; varying vec2 vSt;', vert: 'vSt = uv; transformed += lid * uLid;',
    color: `{ float v = vSt.y, uu = vSt.x; float br = uKind < .5 ? .62 + .5 * vn( vRest * 700. ) : .55 + .75 * smoothstep( .0, .5, abs( fract( v * 1.6 + abs( fract( uu * 2. ) - .5 ) * 1.2 ) - .5 ) ) * ( .8 + .4 * vn( vRest * 900. ) ); float k = smoothstep( .4, 1.4, length( fwidth( vRest ) ) * 500. ); diffuseColor.rgb *= mix( br, .85, k ); }`,
  });
}
strandMat.fix = m => { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.vertexShader = 'varying vec2 vSt;\n' + s.vertexShader; }; return m; };
export function furMat() {
  return shader(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, alphaTest: .5, alphaToCoverage: true, ...SOLID, side: THREE.DoubleSide }), 'fur', { ...sway(), uFur: u(new THREE.Vector4(420, .3, .25, .85)), uWave: u(0) }, {
    head: 'uniform vec4 uFur; uniform float uWave;', vert: ' ',
    // aux.x: height in the coat, aux.y: density at the hairline, aux.z: height above the solid core
    color: `{ float L = vAux.z, a = vn( vRoot * 60. ) * 6.28; vec3 q = vRoot + uFur.y * .01 * vec3( sin( L * 11. + a ), cos( L * 9. + a ) * .6, cos( L * 11. + a ) );
      float n = fine( q, uFur.x ) * .72 + fine( q, uFur.x * 2.3 ) * .28, th = mix( uFur.z, uFur.w, L ) + ( 1. - vAux.y ) * .5; diffuseColor.a = L < .001 && vAux2.x > .5 ? step( .12, vAux.y ) : smoothstep( th - .10, th + .10, n ); diffuseColor.rgb *= .30 + .85 * smoothstep( -.1, 1., vAux.x ) * ( .55 + .7 * n ); diffuseColor.rgb *= mix( 1., .58 + .72 * fine( vRest, 95. ) , min( 1., uFur.y * 2. ) );
      if ( uWave > 0. ) { float d = length( ( vRoot - vec3( 0., 1.975, .005 ) ) * vec3( 1., 1.15, .9 ) ); diffuseColor.rgb *= .5 + 1.1 * smoothstep( -.4, .9, sin( d * 430. + 2.2 * vn( vRoot * 32. ) ) ); } }`,
    light: wrap('vec3( .25 )'),
  });
}
export function cardMat(map, soft) { return shader(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .55, side: THREE.DoubleSide, ...(soft ? { transparent: true, depthWrite: false, alphaTest: .03 } : { alphaTest: .32, alphaToCoverage: true, ...SOLID }) }), 'card' + !!soft, sway(), { color: 'diffuseColor.a = sampledDiffuseColor.a * 1.15;' }); }
export function eyeMat(c, r) {
  return shader(new THREE.MeshStandardMaterial({ roughness: .10, envMapIntensity: .45 }), 'eye', { ...sway(), uIris: C('#4a2a14'), uEye: u(new THREE.Vector4(...c, r)), uGaze: u(new THREE.Vector2(0, -.13)), uGlow: u(0) }, {
    head: 'uniform vec3 uIris; uniform vec4 uEye; uniform vec2 uGaze; uniform float uGlow;', vert: ' ',
    color: `vec3 ed = normalize( vRest - vec3( sign( vRest.x ) * uEye.x, uEye.yz ) ); vec2 ep = ed.xy - uGaze; float er = length( ep ), ea = atan( ep.y, ep.x ), ew = max( fwidth( er ), .004 ), en = vn( vec3( ea * 9., er * 6., 3. ) ) * .6 + vn( vec3( ea * 26., er * 4., 9. ) ) * .4;
      vec3 scl = mix( vec3( .56, .51, .47 ), vec3( .46, .25, .20 ), smoothstep( .55, 1., abs( ed.x ) ) * .5 ); vec3 ir = uIris * ( .55 + 1.1 * en ) * ( .8 + .8 * smoothstep( .16, .36, er ) ); ir = mix( ir, uIris * .12, smoothstep( .385, .46, er ) ); ir = mix( vec3( .004 ), ir, smoothstep( .19 - ew, .19 + ew, er ) );
      diffuseColor.rgb = mix( ir, scl, smoothstep( .455 - ew, .465 + ew, er ) ); diffuseColor.rgb *= 1. - .6 * smoothstep( .10, .42, abs( ed.y + .13 ) );`,
    end: 'outgoingLight += uGlow * uIris * 5.;',
  });
}
