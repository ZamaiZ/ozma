/**
 * O músculo num quadrado de `(2r + 1)²` pontos em volta do toque, desenhado com
 * R = número do músculo e B = tipo (só o tipo 0 é músculo; o tendão carrega o número do dono).
 */
export function nearestMuscle(pixels: Uint8Array, radius: number): number {
  const side = 2 * radius + 1
  let found = 0
  let nearest = radius * radius + 1
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const o = (y * side + x) * 4
      const distance = (x - radius) ** 2 + (y - radius) ** 2
      if (distance < nearest && pixels[o + 3] && pixels[o + 2] === 0 && pixels[o]) {
        found = pixels[o]
        nearest = distance
      }
    }
  return found
}
