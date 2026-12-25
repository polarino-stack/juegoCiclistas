<template>
  <div class="pantalla">
    <div class="card">
      <h1>Mejores puntuaciones</h1>

      <table>
        <thead>
          <tr>
            <th>Puesto</th>
            <th>Jugador</th>
            <th>Puntos</th>
            <th>Fecha</th>
          </tr>
        </thead>
        <tbody>
          <!-- Datos de ejemplo: más adelante vendrán de localStorage -->
          <tr class="primero">
            <td>🥇 1</td>
            <td>Carlos</td>
            <td>1.250</td>
            <td>24/12</td>
          </tr>
          <tr>
            <td>🥈 2</td>
            <td>Lucía</td>
            <td>980</td>
            <td>22/12</td>
          </tr>
          <tr>
            <td>🥉 3</td>
            <td>Marcos</td>
            <td>740</td>
            <td>20/12</td>
          </tr>
          <tr>
            <td>4</td>
            <td>Ana</td>
            <td>615</td>
            <td>19/12</td>
          </tr>
          <tr>
            <td>5</td>
            <td>Pablo</td>
            <td>402</td>
            <td>15/12</td>
          </tr>
        </tbody>
      </table>

      <div class="botones">
        <button class="boton-principal">Jugar</button>
        <button class="boton-secundario">Volver</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pantalla {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: linear-gradient(to bottom, #87ceeb 0%, #b3e5fc 45%, #3a3a3a 45%, #2b2b2b 100%);
  font-family: system-ui, sans-serif;
  color: white;
}

.card {
  width: min(560px, 100%);
  padding: 2rem;
  background: rgba(0, 0, 0, 0.6);
  border-radius: 20px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(6px);
}

h1 {
  margin: 0 0 1.25rem;
  font-size: 2rem;
  text-align: center;
  color: #00ff88;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  padding: 0.6rem 0.5rem;
  text-align: left;
}

th {
  font-size: 0.85rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #00b4ff;
  border-bottom: 2px solid rgba(255, 255, 255, 0.2);
}

td {
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

tbody tr:hover {
  background: rgba(255, 255, 255, 0.06);
}

/* El primer puesto destaca con un fondo verde suave */
.primero td {
  background: rgba(0, 255, 136, 0.12);
  font-weight: 700;
}

.botones {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-top: 1.5rem;
}

.boton-principal,
.boton-secundario {
  padding: 0.9rem 1.5rem;
  font-size: 1.05rem;
  font-weight: 700;
  border-radius: 999px;
  cursor: pointer;
  transition: transform 0.15s ease, background 0.15s ease;
}

.boton-principal {
  border: none;
  background: #00ff88;
  color: #111;
}

.boton-principal:hover {
  transform: scale(1.04);
  background: #33ffa3;
}

.boton-secundario {
  border: 2px solid rgba(255, 255, 255, 0.6);
  background: transparent;
  color: white;
}

.boton-secundario:hover {
  transform: scale(1.04);
  background: rgba(255, 255, 255, 0.1);
}
</style>
