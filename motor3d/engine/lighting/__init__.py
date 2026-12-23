import numpy as np

from ..core import unit, up

SUNS = {
    "dawn": ((-0.942, 0.255, 0.206), 1.0, 0.0),
    "noon": ((-0.697, 0.68, 0.221), 0.0, 0.0),
    "dusk": ((0.856, 0.24, -0.35), 0.86, 0.24),
    "night": ((0.45, 0.62, -0.64), 0.0, 0.94),
    "gelo": ((-0.62, 0.40, 0.67), 0.10, 0.36),
    "gelo_morro": ((-0.80, 0.42, -0.30), 0.10, 0.36),
    "medo": ((-0.80, 0.34, 0.50), 0.05, 0.62),
    "medo_morro": ((-0.72, 0.38, 0.58), 0.05, 0.62),
    "lembranca": ((-0.66, 0.36, 0.66), 1.0, 0.0),
    "lembranca_morro": ((-0.86, 0.34, -0.38), 1.0, 0.0),
    "sol": ((-0.55, 0.52, 0.65), 0.42, 0.0),
    "sol_morro": ((-0.75, 0.50, -0.42), 0.42, 0.0),
    "medo_costas": ((-0.62, 0.55, -0.56), 0.0, 0.50),
    "medo_alto": ((-0.62, 0.60, 0.50), 0.0, 0.50),
    "alpine": ((-0.824, 0.557, -0.105), 0.0, 0.0),
}


def sunlight(o, scale, z, snap=0):
    x = unit(np.cross(up, z))
    y = np.cross(z, x)
    matrix = np.eye(4)
    matrix[:3, :3] = np.vstack([x, y, -z]) / scale
    matrix[:3, 3] = -matrix[:3, :3] @ o
    if snap:
        matrix[:2, 3] = np.round(matrix[:2, 3] * snap / 2) * 2 / snap
    return matrix
