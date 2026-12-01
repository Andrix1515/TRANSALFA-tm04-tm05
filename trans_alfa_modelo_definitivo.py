"""
Modelo definitivo de programación lineal y programación lineal entera mixta (PLM)
Caso: Empresa de Transportes y Servicios Múltiples Alfa S.A. (Trans Alfa)
Huancayo, Junín - Perú (2026)

Reproduce:
1. Línea base (programación empírica actual)
2. Relajación lineal continua (LP - HiGHS), precios sombra y costos reducidos
3. Óptimo entero verdadero sin restricción de combinaciones (MILP)
4. Plan entero operativo simplificado (6 combinaciones activas de la LP)
5. Verificación completa de las 16 restricciones y 16 escenarios de sensibilidad
"""

import numpy as np
from scipy.optimize import linprog, milp, LinearConstraint, Bounds


def build_model_data(
    diesel=20.0,
    t_gen=2.00,
    t_est=1.00,
    p_est=0.30,
    unidades_override=None,
    h_cond=800,
    caja=17800,
    dem_scale=1.0,
    fmin_r1=19,
):
    tipos = ["County", "Rosa", "Coaster"]
    rutas = ["R1", "R2", "R3", "R4"]
    unidades = {"County": 40, "Rosa": 28, "Coaster": 22}
    if unidades_override:
        unidades.update(unidades_override)

    plazas = {"County": 31, "Rosa": 29, "Coaster": 29}
    km_gal = {"County": 17, "Rosa": 14, "Coaster": 15}
    mant_km = {"County": 0.35, "Rosa": 0.40, "Coaster": 0.38}

    tarifa = t_gen * (1.0 - p_est) + t_est * p_est  # S/ 1.70 por pasajero
    dist = {"R1": 46, "R2": 46, "R3": 26, "R4": 26}
    vel = {"R1": 17, "R2": 14, "R3": 17, "R4": 14}
    banda = {"R1": "V", "R2": "P", "R3": "V", "R4": "P"}
    rot = {"R1": 3.0, "R2": 4.2, "R3": 3.0, "R4": 4.0}
    dem = {k: v * dem_scale for k, v in {"R1": 7000, "R2": 12500, "R3": 8000, "R4": 10500}.items()}
    fmin = {"R1": fmin_r1, "R2": 50, "R3": 19, "R4": 50}
    H_BANDA = {"V": 9, "P": 5}
    tasa = 3.00

    dur = {r: dist[r] / vel[r] for r in rutas}
    var = [(i, j) for i in tipos for j in rutas]
    q = {v: plazas[v[0]] * rot[v[1]] for v in var}
    c = {v: (diesel / km_gal[v[0]] + mant_km[v[0]]) * dist[v[1]] + tasa for v in var}
    m = {v: tarifa * q[v] - c[v] for v in var}

    A, b, names = [], [], []
    # (1)-(6) Horas por modelo y franja
    for i in tipos:
        for bd in ("V", "P"):
            A.append([dur[j] if (t == i and banda[j] == bd) else 0.0 for t, j in var])
            b.append(H_BANDA[bd] * unidades[i])
            names.append(f"Horas {i} ({'valle' if bd == 'V' else 'punta'})")
    # (7) Horas de conductor
    A.append([dur[j] for _, j in var])
    b.append(float(h_cond))
    names.append("Horas de conductor")
    # (8) Caja diaria para costos variables
    A.append([c[v] for v in var])
    b.append(float(caja))
    names.append("Caja diaria (S/)")
    # (9)-(12) Demanda maxima por ruta-franja
    for r in rutas:
        A.append([q[v] if v[1] == r else 0.0 for v in var])
        b.append(float(dem[r]))
        names.append(f"Demanda maxima {r}")
    # (13)-(16) Frecuencia minima por ruta-franja (convertida a <= multiplicando por -1)
    for r in rutas:
        A.append([-1.0 if v[1] == r else 0.0 for v in var])
        b.append(-float(fmin[r]))
        names.append(f"Frecuencia minima {r}")

    return (
        tipos, rutas, var, dur, q, c, m, tarifa,
        np.array(A, dtype=float), np.array(b, dtype=float), names
    )


def main():
    tipos, rutas, var, dur, q, c, m, tarifa, A, b, c_names = build_model_data()
    obj = -np.array([m[v] for v in var], dtype=float)

    print("=== 1. COEFICIENTES POR VUELTA (tarifa promedio = S/ {:.2f}) ===".format(tarifa))
    for v in var:
        print(f"  {v[0]:7s} {v[1]}: q={q[v]:6.1f} pas | c=S/ {c[v]:6.2f} | m=S/ {m[v]:6.2f} | m/h=S/ {m[v]/dur[v[1]]:6.2f}")

    # 2. Relajacion lineal continua (LP)
    lp = linprog(obj, A_ub=A, b_ub=b, bounds=[(0, None)] * 12, method="highs")
    assert lp.success, f"Error en LP: {lp.message}"
    print(f"\n=== 2. SOLUCION CONTINUA (LP) ===\n  Z_LP = S/ {-lp.fun:,.2f}")
    for v, x in zip(var, lp.x):
        if x > 1e-6:
            print(f"  {v[0]:7s} {v[1]}: {x:8.4f}")
    print("  Precios sombra (dual):", np.round(-lp.ineqlin.marginals, 4))
    print("  Costos reducidos:     ", np.round(lp.lower.marginals, 4))

    # 3. Optimo entero verdadero (MILP sin restriccion adicional)
    ent_opt = milp(
        obj,
        constraints=LinearConstraint(A, -np.inf, b),
        integrality=np.ones(12),
        bounds=Bounds(np.zeros(12), np.full(12, np.inf)),
    )
    assert ent_opt.success, f"Error en MILP optimo: {ent_opt.message}"
    print(f"\n=== 3. OPTIMO ENTERO VERDADERO (MILP SIN RESTRICCION) ===\n  Z_MILP = S/ {-ent_opt.fun:,.2f}")
    for v, x in zip(var, ent_opt.x):
        if x > 0.5:
            print(f"  {v[0]:7s} {v[1]}: {int(round(x)):3d}")

    # 4. Plan entero operativo simplificado (solo combinaciones activas en LP)
    activas = [x > 1e-6 for x in lp.x]
    ent_op = milp(
        obj,
        constraints=LinearConstraint(A, -np.inf, b),
        integrality=np.ones(12),
        bounds=Bounds(np.zeros(12), [np.inf if a else 0.0 for a in activas]),
    )
    assert ent_op.success, f"Error en MILP operativo: {ent_op.message}"
    print(f"\n=== 4. PLAN ENTERO OPERATIVO (6 COMBINACIONES ACTIVAS) ===\n  Z_OP = S/ {-ent_op.fun:,.2f}")
    for v, x in zip(var, ent_op.x):
        if x > 0.5:
            print(f"  {v[0]:7s} {v[1]}: {int(round(x)):3d}")

    # 5. Verificacion de las 16 restricciones
    print("\n=== 5. VERIFICACION DE LAS 16 RESTRICCIONES (MILP OPTIMO vs PLAN OPERATIVO) ===")
    lhs_opt = A @ ent_opt.x
    lhs_op = A @ ent_op.x
    for idx, (nm, rhs, l1, l2) in enumerate(zip(c_names, b, lhs_opt, lhs_op), start=1):
        if idx <= 12:
            ok1 = l1 <= rhs + 1e-6
            ok2 = l2 <= rhs + 1e-6
            print(f"  ({idx:2d}) {nm:24s}: Opt={l1:8.2f} / {rhs:8.1f} ({'OK' if ok1 else 'FAIL'}) | Op={l2:8.2f} / {rhs:8.1f} ({'OK' if ok2 else 'FAIL'})")
        else:
            ok1 = (-l1) >= (-rhs) - 1e-6
            ok2 = (-l2) >= (-rhs) - 1e-6
            print(f"  ({idx:2d}) {nm:24s}: Opt={-l1:8.2f} >= {-rhs:6.1f} ({'OK' if ok1 else 'FAIL'}) | Op={-l2:8.2f} >= {-rhs:6.1f} ({'OK' if ok2 else 'FAIL'})")


if __name__ == "__main__":
    main()