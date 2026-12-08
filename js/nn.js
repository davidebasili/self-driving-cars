// Rete neurale minima: un livello nascosto con tanh. Tutti i pesi stanno in un unico array (il "genoma").

export function gauss() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export class Brain {
  constructor(sizes, genome) {
    this.sizes = sizes;
    let n = 0;
    for (let l = 0; l < sizes.length - 1; l++) n += (sizes[l] + 1) * sizes[l + 1];
    this.genome = genome ? Float32Array.from(genome) : Float32Array.from({ length: n }, () => gauss() * 0.5);
    this.acts = sizes.map(s => new Float32Array(s));
  }

  forward(input) {
    this.acts[0].set(input);
    let o = 0;
    for (let l = 0; l < this.sizes.length - 1; l++) {
      const inp = this.acts[l], out = this.acts[l + 1];
      const nIn = this.sizes[l], nOut = this.sizes[l + 1];
      for (let j = 0; j < nOut; j++) {
        let sum = this.genome[o++]; // bias
        for (let i = 0; i < nIn; i++) sum += inp[i] * this.genome[o++];
        out[j] = Math.tanh(sum);
      }
    }
    return this.acts[this.acts.length - 1];
  }

  // Peso del collegamento i -> j nel livello l (per il disegno della rete).
  weight(l, i, j) {
    let o = 0;
    for (let k = 0; k < l; k++) o += (this.sizes[k] + 1) * this.sizes[k + 1];
    return this.genome[o + j * (this.sizes[l] + 1) + 1 + i];
  }

  clone() {
    return new Brain(this.sizes, this.genome);
  }

  // Copia con piccole modifiche casuali: ogni peso cambia con probabilità `rate` di un rumore gaussiano.
  mutated(strength, rate = 0.35) {
    const b = this.clone();
    for (let k = 0; k < b.genome.length; k++) {
      if (Math.random() < rate) b.genome[k] += gauss() * strength;
    }
    return b;
  }
}
