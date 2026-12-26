<script setup>
// Avisos que esta pantalla envía a App.vue cuando se pulsa un botón
const emit = defineEmits(['empezar', 'como-jugar', 'ranking'])
</script>

<template>
  <div class="inicio">
    <div class="card">
      <h1>Carrera de Ciclistas</h1>
      <p class="subtitle">Esquiva a los ciclistas y llega lo más lejos posible</p>

      <div class="iconos">
        <span>🚗</span>
        <span>🚴</span>
        <span>💰</span>
      </div>

      <section class="como-jugar">
        <h2>Cómo jugar</h2>
        <ul>
          <li><kbd>↑</kbd> acelerar</li>
          <li><kbd>↓</kbd> frenar</li>
          <li><kbd>←</kbd> <kbd>→</kbd> girar</li>
          <li>Recoge monedas para sumar puntos</li>
          <li>Tienes 3 vidas: cada choque te quita una</li>
        </ul>
      </section>

      <div class="botones">
        <button class="boton-principal" @click="emit('empezar')">Empezar</button>
        <button class="boton-secundario" @click="emit('como-jugar')">Cómo jugar</button>
        <button class="boton-secundario" @click="emit('ranking')">Mejores puntuaciones</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Fondo a pantalla completa: asfalto abajo, cielo arriba */
.inicio {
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

/* Tarjeta central con efecto cristal */
.card {
  width: min(480px, 100%);
  padding: 2rem;
  text-align: center;
  background: rgba(0, 0, 0, 0.55);
  border-radius: 20px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(6px);
}

h1 {
  margin: 0;
  font-size: 2.4rem;
  font-weight: 800;
  background: linear-gradient(90deg, #00ff88, #00b4ff);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.subtitle {
  margin: 0.5rem 0 1.5rem;
  opacity: 0.85;
}

/* Iconos que flotan suavemente */
.iconos {
  display: flex;
  justify-content: center;
  gap: 1.5rem;
  font-size: 2.5rem;
}

.iconos span {
  animation: flotar 2.4s ease-in-out infinite;
}

.iconos span:nth-child(2) {
  animation-delay: 0.3s;
}

.iconos span:nth-child(3) {
  animation-delay: 0.6s;
}

@keyframes flotar {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-8px); }
}

.como-jugar {
  margin: 1.5rem 0;
  text-align: left;
}

.como-jugar h2 {
  margin: 0 0 0.5rem;
  font-size: 1.1rem;
  text-align: center;
}

.como-jugar ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.como-jugar li {
  padding: 0.4rem 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

/* Teclas con aspecto de tecla de teclado */
kbd {
  display: inline-block;
  min-width: 1.8rem;
  padding: 0.1rem 0.5rem;
  margin-right: 0.2rem;
  font-family: inherit;
  font-weight: 700;
  text-align: center;
  background: #f5f5f5;
  color: #111;
  border-radius: 6px;
  box-shadow: 0 2px 0 #888;
}

.botones {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.boton-principal,
.boton-secundario {
  padding: 0.9rem 1.5rem;
  font-size: 1.1rem;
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
