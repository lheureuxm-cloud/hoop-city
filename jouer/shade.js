// Surface shaders: skin with light bleeding under it, cloth with trims and fuzz, fur shells, wet eyes.
import * as THREE from 'three';
import { weave } from './paint.js';

// cut-out hair writes no alpha of its own: drawn straight to the page, half-covered pixels would let the page shine through
const SOLID = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
export const Q = { high: true };                               // turned down on phones
export const NOISE = `
float hs(vec3 p){ p = fract(p*.3183099+vec3(.1,.17,.13)); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fine(vec3 p, float f){ float k = 1. - smoothstep(.35, 1.2, length(fwidth(p))*f); return k <= 0. ? .5 : mix(.5, vn(p*f), k); }\n`;
const VD = `attribute vec4 aux; attribute vec4 aux2; attribute vec3 lid; varying vec4 vAux; varying vec4 vAux2; varying vec3 vRest; varying vec3 vRoot; uniform float uLid, uFat; uniform vec3 uSway, uHang;\n`;
export const TIME = { value: 0 };                             // one clock for everything that glows and moves
export const FILL = { value: 1 };                             // how much the light of the room fills the players, set by the court
export const DETAIL = { value: 1 };                           // 0: no folds in the cloth, for the slowest phones
// hair hangs from the head and lags behind it: nothing at the roots, all of it at the tips, and it slides round the skull instead of going through
const HANG = k => `
{ vec3 q = ( position - vec3( 0., 1.86, .035 ) ) / vec3( .084, .118, .104 ); float r = length( q ); vec3 n = q / max( r, .001 ), d = uHang * ( ${k} * smoothstep( .12, 1.7, r - 1. ) * step( .5, aux2.z ) ); transformed += d - n * min( dot( d, n ), 0. ) * .8; }`;
const FD = `uniform float uEm, uFill; varying vec4 vAux; varying vec4 vAux2; varying vec3 vRest; varying vec3 vRoot;` + NOISE;
// a heavier or leaner body: skin and clothes move out together, hands, feet and face stay
const GIRTH = '\n{ float bx = abs( position.x ); vec3 bn = bx < .22 && position.y > 1.1 ? normalize( vec3( position.x, 0., position.z - .02 ) + normal * .15 ) : normal; transformed += bn * uFat * ( 1. - smoothstep( .44, .54, bx ) ) * ( 1. - smoothstep( 1.58, 1.70, position.y ) ) * smoothstep( .10, .32, position.y ); }';
const LIT = THREE.ShaderChunk.lights_physical_pars_fragment;
// light wraps a little round soft things; red goes furthest in skin
const wrap = v => { const a = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', b = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );'; if (!LIT.includes(a) || !LIT.includes(b)) throw new Error('three.js version'); return LIT.replace(b, `vec3 wr = ${v}; float ndl = dot( geometryNormal, directLight.direction ); vec3 irw = saturate( ( vec3( ndl ) + wr ) / ( 1. + wr ) ); reflectedLight.directDiffuse += irw * directLight.color * BRDF_Lambert( material.diffuseColor );`); };
const AO = `
float aoV = vAux2.w; reflectedLight.indirectDiffuse *= aoV * uFill; reflectedLight.indirectSpecular *= aoV * aoV; reflectedLight.directDiffuse *= mix( .72, 1., aoV ); reflectedLight.directSpecular *= mix( .5, 1., aoV );`;
function shader(m, key, U, { head = '', color = '', rough = '', light, end = '', vert = '', norm = '', met = '' }) {
  m.userData.u = U; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { uFill: FILL, uDet: DETAIL });
    s.vertexShader = VD + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAux = aux; vAux2 = aux2; vRest = position; vRoot = lid;' + (vert || 'transformed += lid * uLid;') + GIRTH).replace('#include <skinning_vertex>', '#include <skinning_vertex>\ntransformed += uSway * aux2.x * step( .5, aux2.y );');
    let f = FD + head + '\n' + s.fragmentShader; f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + color).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rough).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + norm).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + met).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + AO).replace('#include <opaque_fragment>', end + '\nif ( uEm > 0. ) outgoingLight += diffuseColor.rgb * smoothstep( .05, .45, max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ) ) * uEm;\n#include <opaque_fragment>'); if (light) f = f.replace('#include <lights_physical_pars_fragment>', light); s.fragmentShader = f;
  }; m.customProgramCacheKey = () => 'hc' + key + Q.high; return m;
}
const u = v => ({ value: v }), C = c => u(new THREE.Color(c)), sway = () => ({ uEm: u(0), uLid: u(.16), uFat: u(0), uSway: u(new THREE.Vector3()), uHang: u(new THREE.Vector3()) });
const LIMB = `
      // where along the limb, and on which side of it
      vec3 limb( vec3 p ) { vec3 q = vec3( abs( p.x ), p.yz ); if ( q.x > .165 && q.y > 1.02 ) { const vec3 S = vec3( .217, 1.61, .023 ), E = vec3( .417, 1.382, .027 ), H = vec3( .57, 1.231, .252 ); vec3 a = normalize( E - S ), b = normalize( H - E ); float t = dot( q - S, a ), v = dot( q - E, b ), l = length( E - S ); vec3 d = v > 0. ? b : a, r = q - ( v > 0. ? E + b * v : S + a * t ), e = normalize( cross( d, vec3( 0., 0., 1. ) ) ); return vec3( min( t, l ) + max( v, 0. ), atan( dot( r, cross( d, e ) ), dot( r, e ) ), .040 ); }
        if ( q.y < 1.12 ) return vec3( q.y, atan( q.z - .02, q.x - mix( .20, .125, smoothstep( .1, 1., q.y ) ) ), .058 ); return vec3( q.y, atan( p.z - .035, p.x ), .034 ); }`;
const NOINK = new THREE.DataTexture(new Uint8Array(4), 1, 1); NOINK.needsUpdate = true;
export function skinMat() {
  const U = { ...sway(), uTone: C('#fff'), uHair: C('#111'), uScalp: u(new THREE.Vector4(0, 0, 1, 0)), uWave: u(0), uBeard: u(new THREE.Vector4()), uBeard2: u(new THREE.Vector2()), uSweat: u(.25), uSkinK: u(0), uCa: C('#fff'), uCb: C('#fff'), uInk: u(NOINK), uTat: u(new THREE.Vector4()) };
  return shader(new THREE.MeshStandardMaterial({ roughness: .5, vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1.2, polygonOffsetUnits: 2 }), 'skin', U, {   // skin gives way to whatever is worn over it
    head: `uniform sampler2D uInk; uniform vec4 uTat; uniform vec3 uTone, uHair, uCa, uCb; uniform vec4 uScalp, uBeard; uniform vec2 uBeard2; uniform float uWave, uSweat, uSkinK; float gHair, gRel;
${LIMB}
      vec4 band( float q, float s, float w ) { float id = floor( q ), f = q - id; return vec4( smoothstep( 0., .14 + w, f ) * smoothstep( 1.25, .7, f ), f, hs( vec3( id * 1.7, s, 4. ) ), hs( vec3( id * 3.1, s, 9. ) ) ); }`,
    color: `
      diffuseColor.rgb *= uTone; float n2 = fine( vRest, 240. ), n1 = fine( vRest * vec3( 1., .55, 1. ), 1100. );
      float iw = length( fwidth( vRest ) ); if ( uTat.x + uTat.y + uTat.z + uTat.w > 0. ) {      // tattoos and face paint: arms and legs unrolled, the face seen from the front
        vec2 q = vec2( -1. ), o = vec2( 0. ), z = vec2( .496, .625 ); float px = 1200., k = .95; vec3 r = vRest;
        if ( r.y > 1.725 ) { if ( mod( uTat.w, 2. ) > .5 ) { q = vec2( r.x / .18 + .5, ( 1.965 - r.y ) / .19 ); o = vec2( 0., .6328 ); z = vec2( .496, .3672 ); px = 2600.; k = .88 * smoothstep( .028, .062, r.z ); } }
        else if ( abs( r.x ) > .165 && r.y > 1.02 ) { if ( ( r.x > 0. ? uTat.x : uTat.y ) > .5 ) { vec3 c = limb( r ); q = vec2( c.y / 6.28318 + .5, ( c.x - .02 ) / .56 ); if ( r.x > 0. ) q.x = 1. - q.x; k *= smoothstep( .585, .555, c.x ); } }
        else if ( r.y < .98 ) { if ( uTat.z > .5 ) { vec3 c = limb( r ); q = vec2( c.y / 6.28318 + .5, ( .97 - r.y ) / .88 ); if ( r.x > 0. ) q.x = 1. - q.x; o = vec2( .504, 0. ); k *= smoothstep( .10, .13, r.y ); } }
        else if ( uTat.w > 1.5 && r.y > 1.56 ) { q = vec2( atan( r.x, r.z - .02 ) / 6.28318 + .5, ( 1.725 - r.y ) / .165 ); o = vec2( .504, .6328 ); z = vec2( .496, .3672 ); k *= smoothstep( 1.725, 1.71, r.y ); }
        if ( q.x >= 0. && q.x <= 1. && q.y >= 0. && q.y <= 1. ) { q = o + q * z; vec4 t = textureLod( uInk, vec2( q.x, 1. - q.y ), log2( max( 1., px * iw * float( textureSize( uInk, 0 ).x ) / 1024. ) ) ); diffuseColor.rgb = mix( diffuseColor.rgb, t.rgb * .92 + diffuseColor.rgb * .10, t.a * k ); } }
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
// folds of loose cloth, from the shape at rest: long ones that hang and widen to the hem, short ones pulled from the armholes, cloth piling up at the waist, the elbow, the knee and the ankle.
// uFold: depth, how many round the body, sleeves or long legs, 1 for shorts and trousers. They drift with the lag of the cloth, so they are never frozen
const FOLDS = `uniform float uDet; uniform vec4 uFold; uniform vec3 uSway; float gH, gK;
${LIMB}
      float crest( float v ) { v = .5 + .5 * sin( v ); return v * v * ( 3. - 2. * v ); }
      float folds( vec3 p ) { float H, n = vn( p * vec3( 6., 2.6, 6. ) + uSway * 14. ), ax = abs( p.x );
        if ( uFold.w < .5 ) { float a = atan( p.z - .02, p.x ), low = 1. - smoothstep( 1.02, 1.46, p.y ); H = crest( a * uFold.y + n * 9. + uSway.x * 24. ) * .015 * ( .14 + .86 * low );
          H += crest( ( p.y * .72 + ax * .9 ) * 62. + vn( p * 7. + 3. ) * 6. ) * .0062 * smoothstep( .03, .16, ax ) * smoothstep( 1.16, 1.34, p.y ) * ( 1. - smoothstep( 1.50, 1.58, p.y ) ); H += vn( p * vec3( 8., 24., 8. ) + vec3( 0., uSway.y * 30., 4. ) ) * .015 * smoothstep( 1.34, 1.12, p.y );
          if ( ax > .2 ) { vec3 c = limb( p ); H = mix( H, vn( vec3( c.x * 26. + cos( c.y - 1. ) * 1.6, cos( c.y ) * 1.3, sin( c.y ) * 1.3 ) ) * .017 * uFold.z, smoothstep( .2, .26, ax ) ); } }
        else { float a = atan( p.z - .02, ax - .11 ), low = smoothstep( .98, .60, p.y ); H = crest( a * uFold.y + n * 9. + uSway.x * 24. ) * .017 * ( .22 + .78 * low ) * ( 1. - .6 * uFold.z ); H += crest( ( p.y * .9 - ax * .8 ) * 55. + vn( p * 8. ) * 6. ) * .007 * smoothstep( .62, .80, p.y ) * smoothstep( 1.02, .9, p.y );
          if ( uFold.z > 0. ) H += vn( vec3( cos( a ) * 1.4, p.y * 25. + sin( a ) * 1.2, sin( a ) * 1.4 + p.x * 3. ) ) * .020 * uFold.z * ( smoothstep( .36, .12, p.y ) + .55 * exp( - pow( ( p.y - .52 ) / .10, 2. ) ) + .18 ); }
        return H * uFold.x; }`;
export function clothMat(map) {
  const U = { ...sway(), uTa: C('#fff'), uTb: C('#fff'), uTw: u(new THREE.Vector4()), uRib: u(new THREE.Vector4()), uFuzz: u(.35), uQuilt: u(0), uTorn: u(0), uFold: u(new THREE.Vector4(0, 7, 0, 0)) };
  const m = shader(new THREE.MeshStandardMaterial({ map, roughness: .82, side: THREE.DoubleSide, normalMap: weaves().mesh, normalScale: new THREE.Vector2(.5, .5) }), 'cloth', U, {
    head: 'uniform vec3 uTa, uTb; uniform vec4 uTw, uRib; uniform float uFuzz, uQuilt, uTorn;\n' + FOLDS,
    // aux: distances to neck, armhole, hem, cuff (12 cm = 1). uTw: trim widths, uRib: which of them are ribbed knit
    color: `
      { vec4 d = vAux * .12, w = max( fwidth( d ), 1e-5 ), a = 1. - smoothstep( uTw - w, uTw + w, d ); a *= step( .0001, uTw ); vec4 ln = ( 1. - smoothstep( uTw * .28 - w, uTw * .28 + w, abs( d - uTw * .52 ) ) ) * ( 1. - uRib );
      float t = max( max( a.x, a.y ), max( a.z, a.w ) ), l = max( max( a.x * ln.x, a.y * ln.y ), max( a.z * ln.z, a.w * ln.w ) ), r = max( max( a.x * uRib.x, a.y * uRib.y ), max( a.z * uRib.z, a.w * uRib.w ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, mix( uTa, uTb, l * .0 + ln.x * a.x * step( uRib.x, .5 ) * .0 ), t ); diffuseColor.rgb *= 1. - r * .34 * ( .5 + .5 * sin( vMapUv.x * 1500. ) ) * ( 1. - smoothstep( .3, 1., fwidth( vMapUv.x ) * 240. ) );
      vec4 e = 1. - smoothstep( vec4( 0. ), w * 1.5 + .0011, abs( d - uTw ) ); diffuseColor.rgb = mix( diffuseColor.rgb, uTb, dot( e * step( .0001, uTw ) * ( 1. - uRib ), vec4( .9 ) ) ); diffuseColor.rgb *= 1. - .5 * dot( e * step( .0001, uTw ) * uRib, vec4( 1. ) ); }
      if ( uQuilt > 0. ) { float q = abs( sin( ( vRest.y - 1.04 ) / .078 * 3.14159 ) ); diffuseColor.rgb *= .66 + .42 * smoothstep( 0., .55, q ); }
      if ( uTorn > 0. ) { float e = vn( vRest * vec3( 34., 2., 34. ) ) * .7 + vn( vRest * vec3( 120., 6., 120. ) ) * .3; if ( vAux.z * .12 < .045 * smoothstep( .42, .95, e ) ) discard; float d = smoothstep( .46, .80, vn( vRest * 9. ) * .6 + vn( vRest * 31. ) * .4 ); diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * .55 + vec3( .030, .021, .012 ), d * .8 ); }
      gH = 0.; gK = 0.; if ( uFold.x * uDet > 0. ) { gK = 1. - smoothstep( .010, .030, length( fwidth( vRest ) ) ); if ( gK > 0. ) { gH = folds( vRest ); diffuseColor.rgb *= mix( 1., .72 + .31 * smoothstep( .1, 1., gH / ( .017 * uFold.x ) ), gK * min( 1., uFold.x ) ); } } diffuseColor.rgb = diffuseColor.rgb * .986 + .014;   // no cloth is perfectly black
      if ( ! gl_FrontFacing ) diffuseColor.rgb *= .45;`,
    norm: `if ( gK > 0. ) { vec3 px = - dFdx( vViewPosition ), py = - dFdy( vViewPosition ), r1 = cross( py, normal ), r2 = cross( normal, px ); float dt = dot( px, r1 ) * faceDirection; normal = normalize( abs( dt ) * normal - sign( dt ) * ( dFdx( gH ) * r1 + dFdy( gH ) * r2 ) * gK ); }`,
    light: wrap('vec3( .10 )'),
    end: `outgoingLight += pow( 1. - saturate( dot( normal, normalize( vViewPosition ) ) ), 3. ) * uFuzz * ( diffuseColor.rgb * .8 + .05 ) * ( reflectedLight.indirectDiffuse / max( diffuseColor.rgb, vec3( .02 ) ) * .8 + .02 );`,
  }); m.userData.fabric = (k, rep, s, r) => { m.normalMap = weaves()[k]; m.normalMap.repeat.set(1.41 * rep, .72 * rep); m.normalScale.set(s, s); m.roughness = r; }; return m;
}
export function miscMat() {                                    // shoes' laces, socks, straps, metal: roughness and metalness ride on the vertices
  return shader(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'misc', { ...sway(), uSb: C('#fff'), uSy: u(.262) }, { color: `if ( vAux.w > .1 ) { float d = uSy - vRest.y, e = max( fwidth( d ), 1e-4 ), k = vAux.w < .4 ? smoothstep( e, - e, abs( d - .036 ) - .013 ) : vAux.w < .6 ? smoothstep( e, - e, abs( abs( d - .036 ) - .013 ) - .0055 ) : smoothstep( - e, e, abs( fract( d / .034 ) - .5 ) * .034 - .0085 ); diffuseColor.rgb = mix( diffuseColor.rgb, uSb, k ); }
      if ( vAux.z > .5 ) diffuseColor.rgb *= .86 + .22 * fine( vRest * vec3( 1., .35, 1. ), 620. ); if ( ! gl_FrontFacing ) diffuseColor.rgb *= .6;`, rough: 'roughnessFactor = vAux.x;', vert: 'transformed += lid * uLid;' + HANG('1.'), light: wrap('vec3( .05 )'), head: 'uniform vec3 uSb; uniform float uSy;', end: '' });
}
export const metal = m => { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vAux.y;'); }; return m; };
export function shoeMat(map) { return shader(new THREE.MeshStandardMaterial({ map, roughness: .55, side: THREE.DoubleSide, bumpMap: map, bumpScale: .6 }), 'shoe', { ...sway(), uSole: u(new THREE.Vector4()), uTime: TIME }, { head: 'uniform vec4 uSole; uniform float uTime;', color: 'if ( vAux.x > .5 && vAux2.z < .5 ) diffuseColor.rgb *= .35; if ( ! gl_FrontFacing ) diffuseColor.rgb *= .3;', rough: 'roughnessFactor = mix( .50, .74, vAux2.z );',
  end: 'if ( uSole.w > .5 && vAux2.z > .5 ) { vec3 c = uSole.w > 1.5 ? .5 + .5 * cos( 6.28318 * ( vRest.z * 2.2 - uTime * .35 + vec3( 0., .33, .67 ) ) ) : uSole.rgb; outgoingLight = outgoingLight * .25 + c * ( 1.7 + .25 * sin( uTime * 3. ) ); }' }); }
export function strandMat() {
  return shader(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62 }), 'strand', { ...sway(), uKind: u(0) }, {
    head: 'uniform float uKind; varying vec2 vSt;', vert: 'vSt = uv; transformed += lid * uLid;' + HANG('1.'),
    color: `{ float v = vSt.y, uu = vSt.x; float br = uKind < .5 ? .62 + .5 * vn( vRest * 700. ) : .55 + .75 * smoothstep( .0, .5, abs( fract( v * 1.6 + abs( fract( uu * 2. ) - .5 ) * 1.2 ) - .5 ) ) * ( .8 + .4 * vn( vRest * 900. ) ); float k = smoothstep( .4, 1.4, length( fwidth( vRest ) ) * 500. ); diffuseColor.rgb *= mix( br, .85, k ); }`,
  });
}
strandMat.fix = m => { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.vertexShader = 'varying vec2 vSt;\n' + s.vertexShader; }; return m; };
export function furMat() {
  return shader(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, alphaTest: .5, alphaToCoverage: true, ...SOLID, side: THREE.DoubleSide }), 'fur', { ...sway(), uFur: u(new THREE.Vector4(420, .3, .25, .85)), uWave: u(0) }, {
    head: 'uniform vec4 uFur; uniform float uWave;', vert: HANG('.4'),
    // aux.x: height in the coat, aux.y: density at the hairline, aux.z: height above the solid core
    color: `{ float L = vAux.z, a = vn( vRoot * 60. ) * 6.28; vec3 q = vRoot + uFur.y * .01 * vec3( sin( L * 11. + a ), cos( L * 9. + a ) * .6, cos( L * 11. + a ) );
      float n = fine( q, uFur.x ) * .72 + fine( q, uFur.x * 2.3 ) * .28, th = mix( uFur.z, uFur.w, L ) + ( 1. - vAux.y ) * .5; diffuseColor.a = L < .001 && vAux2.x > .5 ? step( .12, vAux.y ) : smoothstep( th - .10, th + .10, n ); diffuseColor.rgb *= .30 + .85 * smoothstep( -.1, 1., vAux.x ) * ( .55 + .7 * n ); diffuseColor.rgb *= mix( 1., .58 + .72 * fine( vRest, 95. ) , min( 1., uFur.y * 2. ) );
      if ( uWave > 0. ) { float d = length( ( vRoot - vec3( 0., 1.975, .005 ) ) * vec3( 1., 1.15, .9 ) ); diffuseColor.rgb *= .5 + 1.1 * smoothstep( -.4, .9, sin( d * 430. + 2.2 * vn( vRoot * 32. ) ) ); } }`,
    light: wrap('vec3( .25 )'),
  });
}
export function cardMat(map, soft) { return shader(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .55, side: THREE.DoubleSide, ...(soft ? { transparent: true, depthWrite: false, alphaTest: .03 } : { alphaTest: .32, alphaToCoverage: true, ...SOLID }) }), 'card' + !!soft, sway(), { vert: 'transformed += lid * uLid;' + HANG('1.'), color: 'diffuseColor.a = sampledDiffuseColor.a * 1.15;' }); }
export function eyeMat(c, r) {
  return shader(new THREE.MeshStandardMaterial({ roughness: .10, envMapIntensity: .45 }), 'eye', { ...sway(), uIris: C('#4a2a14'), uEye: u(new THREE.Vector4(...c, r)), uGaze: u(new THREE.Vector2(0, -.13)), uGlow: u(0) }, {
    head: 'uniform vec3 uIris; uniform vec4 uEye; uniform vec2 uGaze; uniform float uGlow;', vert: ' ',
    color: `vec3 ed = normalize( vRest - vec3( sign( vRest.x ) * uEye.x, uEye.yz ) ); vec2 ep = ed.xy - uGaze; float er = length( ep ), ea = atan( ep.y, ep.x ), ew = max( fwidth( er ), .004 ), en = vn( vec3( ea * 9., er * 6., 3. ) ) * .6 + vn( vec3( ea * 26., er * 4., 9. ) ) * .4;
      vec3 scl = mix( vec3( .56, .51, .47 ), vec3( .46, .25, .20 ), smoothstep( .55, 1., abs( ed.x ) ) * .5 ); vec3 ir = uIris * ( .55 + 1.1 * en ) * ( .8 + .8 * smoothstep( .16, .36, er ) ); ir = mix( ir, uIris * .12, smoothstep( .385, .46, er ) ); ir = mix( vec3( .004 ), ir, smoothstep( .19 - ew, .19 + ew, er ) );
      diffuseColor.rgb = mix( ir, scl, smoothstep( .455 - ew, .465 + ew, er ) ); diffuseColor.rgb *= 1. - .6 * smoothstep( .10, .42, abs( ed.y + .13 ) );`,
    end: 'outgoingLight += uGlow * uIris * 5.;',
  });
}

// ------------------------------------------------------------------ bodies made of something else: lava, lightning, deep space, ice, gold, light, slime, rainbow
// each writes diffuseColor, gEm (its own light), gRo and gMe (roughness, metalness) and gRel (relief). q: rest position, c: place along the limb
export const VEIN = `float ridge( vec3 p ) { return abs( vn( p ) - .5 ) * 2.; }
      vec3 vor( vec3 p ) { vec3 b = floor( p - .5 ), f = p - b; float a = 9., d = 9., id = 0.; for ( int i = 0; i < 8; i ++ ) { vec3 g = vec3( float( i & 1 ), float( ( i >> 1 ) & 1 ), float( ( i >> 2 ) & 1 ) ), h = vec3( hs( b + g ), hs( b + g + 7.3 ), hs( b + g + 13.7 ) ), r = g + .15 + .7 * h - f; float l = dot( r, r ); if ( l < a ) { d = a; a = l; id = h.x; } else if ( l < d ) d = l; } return vec3( sqrt( a ), sqrt( d ), id ); }`;
export const FX = {
  lava: `vec3 w = q + ( vn( q * 7. ) - .5 ) * .06; float a = vn( w * 5. + vec3( 0., - uT * .10, 0. ) ), v1 = ridge( w * 13. ), v2 = ridge( w * 31. + 4. ), crack = max( smoothstep( .30, .02, v1 ), smoothstep( .16, .0, v2 ) * .75 ), heat = smoothstep( .28, .75, a + .16 * sin( uT * 1.7 + q.y * 5. ) );
        float hot = crack * ( .25 + 1.1 * heat ); diffuseColor.rgb = mix( vec3( .030, .022, .020 ), vec3( .11, .035, .018 ), heat * .6 ) * ( .6 + .8 * fine( q, 260. ) ); gEm = mix( uCa * 1.6, uCb * 3.2, smoothstep( .35, 1.1, hot ) ) * hot + uCa * pow( heat, 3. ) * .22; gRo = .78; gRel = - crack * .0035 + vn( w * 60. ) * .0012;`,
  volt: `float k = floor( uT * 9. ), z = fract( uT * 9. ), l1 = ridge( q * 9. + vec3( k * 3.7, - uT * .9, k * 1.3 ) ), l2 = ridge( q * 19. + vec3( - k * 2.1, uT * 1.2, k ) ), b = smoothstep( .13, .0, l1 ) + smoothstep( .08, .0, l2 ) * .7, on = smoothstep( .38, .62, vn( q * 4. + vec3( k * .7 ) ) ); b *= on * ( 1. - z * .55 );
        float base = smoothstep( .20, .0, ridge( q * 8. + 2. ) ) * .38; diffuseColor.rgb = mix( vec3( .012, .022, .070 ), vec3( .03, .06, .20 ), vn( q * 11. ) ); gEm = uCa * ( b * 2.4 + base * ( .7 + .3 * sin( uT * 5. + q.y * 8. ) ) ) + uCb * pow( b, 3. ) * 2.6; gRo = .28; gMe = .35; gFr = uCa * 1.5;`,
  cosmos: `vec3 e = vec3( vViewPosition.xy * vec2( 1., 1. ), 0. ) + vec3( uT * .015, uT * .008, uT * .02 ); float n = vn( e * 3.1 ) * .6 + vn( e * 7.3 + 5. ) * .4, m = vn( e * 4.3 + 19. ) * .6 + vn( e * 10. + 3. ) * .4; vec3 s = mix( vec3( .012, .008, .045 ), uCa * .55, smoothstep( .38, .78, n ) ); s = mix( s, uCb * .75, smoothstep( .50, .85, m ) * .85 ); s += vec3( 1., .75, .55 ) * pow( smoothstep( .55, .95, n * m * 2. ), 3. ) * .5;
        float st = 0.; for ( int i = 0; i < 2; i ++ ) { float f = i == 0 ? 34. : 70.; vec3 g = vec3( e.xy * f, float( i ) * 7. ), j = floor( g ); float h = hs( j ); vec2 o = fract( g.xy ) - .5 - ( vec2( hs( j + 3. ), hs( j + 9. ) ) - .5 ) * .6; st += step( .80, h ) * smoothstep( .20, .0, length( o ) ) * ( .45 + .55 * sin( uT * ( 2. + 5. * h ) + h * 60. ) ) * ( i == 0 ? 2.2 : 1.1 ); } diffuseColor.rgb = vec3( .01, .008, .03 ); gEm = s * 1.5 + st * vec3( .9, .95, 1. ); gRo = .35; gFr = mix( uCb, uCc, .5 + .5 * sin( q.y * 4. + uT ) ) * 1.7;`,
  crystal: `vec3 v = vor( q * vec3( 17., 13., 17. ) ); float ed = smoothstep( .10, .0, v.y - v.x ); vec3 tl = vec3( v.z, fract( v.z * 7.31 ), fract( v.z * 3.77 ) ) - .5; normal = normalize( normal + tl * .75 ); float fr = 1. - saturate( dot( normal, normalize( vViewPosition ) ) ), up = smoothstep( .35, .85, vUp + ( vn( q * 40. ) - .5 ) * .5 );
        diffuseColor.rgb = mix( uCa * .30, uCb * .75, v.z * .7 + .3 * fr ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .92, .97, 1. ), max( up * .85, ed * .55 ) ); gEm = uCa * ( .16 + .55 * pow( fr, 2. ) ) * ( .7 + .6 * v.z ) + uCc * pow( max( 0., sin( uT * 1.6 + v.z * 40. ) ), 30. ) * .9 * ( 1. - up ); gRo = mix( .06, .75, up ); gMe = .12; gFr = uCa * .5;`,
  gold: `float b = vn( q * 6. + vec3( 0., - uT * .22, 0. ) ) * .6 + vn( q * 15. + vec3( 0., - uT * .4, 3. ) ) * .4, sw = fract( uT * .22 ) * 3.4 - .6, sh = exp( - pow( ( q.y + q.x * .35 - sw ) * 9., 2. ) ); diffuseColor.rgb = mix( uCa, uCb, smoothstep( .3, .75, b ) ); gRel = b * .010; gRo = .20 + .16 * fine( q, 300. ); gMe = 1.; gEm = uCa * ( .10 + .05 * b ) + uCc * sh * .85 + uCc * step( .985, hs( floor( q * 190. ) ) ) * pow( max( 0., sin( uT * 3. + hs( floor( q * 190. ) + 5. ) * 60. ) ), 14. ) * 2.;`,
  royal: `vec3 w = q + ( vn( q * 6. + uT * .06 ) - .5 ) * .10; float v1 = ridge( w * 8.5 ), v2 = ridge( w * 18. + 3. ), v3 = ridge( w * 41. + 9. ), vein = saturate( smoothstep( .052, .010, v1 ) * .95 + smoothstep( .046, .006, v2 ) * .55 + smoothstep( .050, .0, v3 ) * .16 ), run = pow( .5 + .5 * sin( q.y * 6.5 - uT * 2.4 + vn( q * 4. ) * 7. ), 4. ), fr = 1. - saturate( dot( normal, normalize( vViewPosition ) ) );
        vec3 ir = .5 + .5 * cos( 6.28318 * ( vec3( fr * .8 + q.y * .7 + uT * .08 ) + vec3( 0., .33, .67 ) ) ); float sw = exp( - pow( ( q.y + q.x * .3 - fract( uT * .20 ) * 3.4 + .6 ) * 8., 2. ) ), gl = step( .982, hs( floor( q * 170. ) ) ) * pow( max( 0., sin( uT * 2.6 + hs( floor( q * 170. ) + 5. ) * 60. ) ), 16. );
        diffuseColor.rgb = mix( vec3( .012, .010, .020 ) + ir * .02, uCa, vein ); gRo = mix( .13, .24, vein ); gMe = mix( .35, 1., vein ); gEm = uCa * vein * ( .10 + .34 * run ) + uCb * sw * .07 + uCc * gl * .7; gFr = uCa * .16; gRel = vein * .0022;`,
  neon: `vec3 g = vec3( c.x * 15., ( c.y + 3.14159 ) * 1.273, 0. ), w = max( fwidth( q ) , 1e-5 ); float aw = length( w ) * 15.; vec2 id = floor( g.xy ), f = fract( g.xy ); float h = hs( vec3( id, 3. ) ), h2 = hs( vec3( id.x, id.y + 1., 3. ) ), lx = smoothstep( .055 + aw, .02, min( f.x, 1. - f.x ) ) * step( .42, h ), ly = smoothstep( .05 + aw * .5, .01, min( f.y, 1. - f.y ) ) * step( .38, hs( vec3( id.x, floor( g.y + .5 ), 8. ) ) ), ln = max( lx, ly ), nd = smoothstep( .20, .10, length( ( f - .5 ) * vec2( 1., .8 ) ) ) * step( .86, h2 );
        float run = pow( .5 + .5 * sin( q.y * 9. - uT * 4.5 + h * 1.5 ), 6. ), sc = exp( - pow( ( q.y - ( fract( uT * .35 ) * 2.6 - .3 ) ) * 16., 2. ) ); vec3 cc = mix( uCa, uCb, smoothstep( .7, 1.5, q.y + .25 * sin( uT * .8 ) ) ); diffuseColor.rgb = vec3( .012, .013, .020 ) * ( .7 + .6 * h ); gEm = cc * ( ln * ( .55 + 2.2 * run ) + nd * 1.6 + sc * .55 ); gRo = .20; gMe = .75; gFr = cc * .75; gRel = - ln * .0016;`,
  toxic: `float dr = vn( vec3( q.x * 26., q.y * 5. + uT * .30, q.z * 26. ) ), n = vn( q * 9. + vec3( 0., uT * .18, 0. ) ); vec3 v = vor( q * 21. + vec3( 0., - uT * .22, 0. ) ); float bub = smoothstep( .34, .12, v.x ) * step( .45, v.z ), rim = smoothstep( .36, .28, v.x ) * smoothstep( .20, .28, v.x ) * step( .45, v.z ); diffuseColor.rgb = mix( uCa * .20, uCa * .75, smoothstep( .3, .75, dr ) ); diffuseColor.rgb = mix( diffuseColor.rgb, uCb * .6, bub * .6 );
        gEm = uCa * ( .07 + .42 * pow( n, 2. ) + .34 * smoothstep( .55, .8, dr ) ) + uCb * ( rim * .8 + bub * .18 ); gRel = dr * .006 + sqrt( max( 0., .12 - v.x * v.x ) ) * .012 * step( .45, v.z ); gRo = .10; gFr = uCb * .8;`,
  prism: `float fr = 1. - saturate( dot( normal, normalize( vViewPosition ) ) ), h = fr * 1.15 + q.y * .55 + vn( q * 3.4 + uT * .15 ) * .9 + uT * .10; vec3 ir = .5 + .5 * cos( 6.28318 * ( vec3( h ) + vec3( 0., .33, .67 ) ) ); ir = ir * ir * ( 3. - 2. * ir ); diffuseColor.rgb = mix( ir, vec3( .95 ), .18 ); float sw = exp( - pow( ( fract( q.y * .5 - uT * .28 ) - .5 ) * 16., 2. ) ); gEm = ir * ( .20 + .55 * pow( fr, 2. ) ) + sw * ( ir * .7 + .25 ); gRo = .16; gMe = .85; gRel = vn( q * 24. ) * .0012;`,
};
export function fxMat() {
  const U = { ...sway(), uT: TIME, uCa: C('#fff'), uCb: C('#fff'), uCc: C('#fff') }, cache = {}, m = new THREE.MeshStandardMaterial({ roughness: .4 }); m.userData.kind = 'lava';
  const make = k => cache[k] ??= shader({ userData: {} }, 'fx' + k, U, {
    head: `uniform float uT; uniform vec3 uCa, uCb, uCc; varying float vUp; vec3 gEm, gFr; float gRo, gMe, gRel; ${LIMB} ${VEIN}`, vert: 'vUp = normal.y; transformed += lid * uLid;',
    norm: `vec3 q = vRest, c = limb( vRest ); gEm = gFr = vec3( 0. ); gRo = .5; gMe = 0.; gRel = 0.; { ${FX[k]} }
      if ( gRel != 0. ) { vec3 px = - dFdx( vViewPosition ), py = - dFdy( vViewPosition ), r1 = cross( py, normal ), r2 = cross( normal, px ); float dt = dot( px, r1 ), lim = .5 * length( px ); vec3 gr = sign( dt ) * ( clamp( dFdx( gRel ), - lim, lim ) * r1 + clamp( dFdy( gRel ), - lim, lim ) * r2 ); normal = normalize( abs( dt ) * normal - gr ); }`,
    end: 'outgoingLight += gEm + gFr * pow( 1. - saturate( dot( normal, normalize( vViewPosition ) ) ), 3. );', light: wrap('vec3( .10 )'),
  });
  // roughness and metalness are read after the pattern has been worked out
  m.onBeforeCompile = s => { make(m.userData.kind).onBeforeCompile(s); s.vertexShader = 'varying float vUp;\n' + s.vertexShader; s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', 'roughnessFactor = gRo; metalnessFactor = gMe;\n#include <lights_physical_fragment>'); }; m.customProgramCacheKey = () => 'hcfx' + m.userData.kind + Q.high; m.userData.u = U; m.userData.set = (k, a, b, c) => { if (m.userData.kind !== k) { m.userData.kind = k; m.needsUpdate = true; } U.uCa.value.set(a); U.uCb.value.set(b); U.uCc.value.set(c); }; return m;
}
