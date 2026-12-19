# Icosaedro: 12 vértices (0, ±1, ±φ) y sus permutaciones cíclicas; las 20 caras son los tríos a distancia 2 entre sí.
import numpy as np, itertools
phi = (1 + 5 ** .5) / 2
V = np.array([p for s1 in (1, -1) for s2 in (1, -1) for p in ((0, s1, s2 * phi), (s1, s2 * phi, 0), (s2 * phi, 0, s1))], float)
F = [f for f in itertools.combinations(range(12), 3) if all(abs(np.linalg.norm(V[a] - V[b]) - 2) < 1e-6 for a, b in itertools.combinations(f, 2))]
assert len(F) == 20
