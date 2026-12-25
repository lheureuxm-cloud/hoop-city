// The women's silhouette: a field of small moves around the body (blender/v2/shape.py). Skin, clothes, hair and jewels all go through it, so everything keeps fitting.
let N, LO, ST, D;
export function setWarp(P) {                                   // stored as steps along z, one component after the other
  const { n, lo, st, d } = P.warp, q = new Int16Array(P.buf, d[0], d[1]), c = n[0] * n[1] * n[2]; N = n; LO = lo; ST = st; D = new Float32Array(c * 3); for (let a = 0; a < 3; a++) for (let i = 0; i < c; i += n[2]) for (let k = 0, s = 0; k < n[2]; k++) { s += q[a * c + i + k]; D[(i + k) * 3 + a] = s * .00005; }
}
const o = [0, 0, 0];
function at(x, y, z) {
  const s = x < 0 ? -1 : 1, [nx, ny, nz] = N; let a = (x * s - LO[0]) / ST, b = (y - LO[1]) / ST, c = (z - LO[2]) / ST; o[0] = o[1] = o[2] = 0; if (b <= 0 || b >= ny - 1) return o; a = Math.min(nx - 1.001, a); c = Math.max(0, Math.min(nz - 1.001, c)); const i = a | 0, j = b | 0, k = c | 0, f = a - i, g = b - j, h = c - k, p = ((i * ny + j) * nz + k) * 3, X = ny * nz * 3, Y = nz * 3;
  const w0 = (1 - f) * (1 - g) * (1 - h), w1 = (1 - f) * (1 - g) * h, w2 = (1 - f) * g * (1 - h), w3 = (1 - f) * g * h, w4 = f * (1 - g) * (1 - h), w5 = f * (1 - g) * h, w6 = f * g * (1 - h), w7 = f * g * h; for (let e = 0; e < 3; e++) { const q = p + e; o[e] = D[q] * w0 + D[q + 3] * w1 + D[q + Y] * w2 + D[q + Y + 3] * w3 + D[q + X] * w4 + D[q + X + 3] * w5 + D[q + X + Y] * w6 + D[q + X + Y + 3] * w7; } o[0] *= s; return o;
}
// moves n points and turns their normals (inverse transpose of the local stretch)
export function warp(pos, nor, n) {
  const H = ST * .5, top = LO[1] + (N[1] - 1) * ST + H; for (let i = 0; i < n * 3; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2]; if (y > top || y < LO[1] - H) continue; let q = at(x + H, y, z), a = q[0], b = q[1], c = q[2]; q = at(x - H, y, z); a = 1 + (a - q[0]) / ST; b = (b - q[1]) / ST; c = (c - q[2]) / ST; q = at(x, y + H, z); let d = q[0], e = q[1], f = q[2]; q = at(x, y - H, z); d = (d - q[0]) / ST; e = 1 + (e - q[1]) / ST; f = (f - q[2]) / ST; q = at(x, y, z + H); let g = q[0], h = q[1], k = q[2]; q = at(x, y, z - H); g = (g - q[0]) / ST; h = (h - q[1]) / ST; k = 1 + (k - q[2]) / ST;
    const u = nor[i], v = nor[i + 1], w = nor[i + 2], X = u * (e * k - f * h) + v * (c * h - b * k) + w * (b * f - c * e), Y = u * (f * g - d * k) + v * (a * k - c * g) + w * (c * d - a * f), Z = u * (d * h - e * g) + v * (b * g - a * h) + w * (a * e - b * d), L = Math.hypot(X, Y, Z) || 1; nor[i] = X / L; nor[i + 1] = Y / L; nor[i + 2] = Z / L; q = at(x, y, z); pos[i] = x + q[0]; pos[i + 1] = y + q[1]; pos[i + 2] = z + q[2];
  }
}
