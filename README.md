# Carrera de Ciclistas

Juego 3D de conducción infinita hecho con Vue 3 y Three.js. Conduces un coche por una carretera y tienes que esquivar a los ciclistas mientras recoges monedas y corazones.

## Tecnologías

- **Vue 3** (`<script setup>`) para la interfaz y las pantallas.
- **Three.js** (0.187) para dibujar la escena en 3D.
- **Vite** (8) como servidor de desarrollo y para generar la visión final.
- **localStorage** del navegador para guardar el récord.

## Cómo ponerlo en marcha

Necesitas tener instalado Node.js.

```bash
npm install
npm run dev
```

Después abre `http://localhost:5173` en el navegador.

Para generar la versión final del proyecto:

```bash
npm run build
```

## Controles

| Tecla | Acción |
|-------|--------|
| ↑ | Acelerar |
| ↓ | Frenar |
| ← | Girar a la izquierda |
| → | Girar a la derecha |

Las flechas no desplanzan la página minetras juegas.

## Objetivo y reglas

- Conduce durante el máximo tiempo posible sin chocar con los ciclistas.
- Cada moneda suma **10 puntos** (`COIN_POINTS`).
- Tienes **3 vidas** al empezar (`MAX_LIVES`). Cuando un ciclista te choca, pierdes una vida.
- Después de un choque tienes **1,5 segundos** sin recibir daño (`INVULNERABLE_TIME`). Durante ese tiempo el coche parpadeo.
- Cuando te quedas sin vidas, aparece la pantalla de fin de partida con el botón **Jugar de nuevo**.

## Objetos del juego

| Objeto | Aspecto | Efecto |
|--------|---------|--------|
| Ciclista | Bicicleta con un ciclista encima | Es el obstáculo: si lo tocas, pierdes una vida. |
| Moneda | Disco dorado | Suma 10 puntos y cuenta como moneda recogida. |
| Corazón | Esfera roja | Recupera una vida, sin superar el máximo de 3. |
| Escudo | Diamante azul | Durante 5 segundos (`SHIELD_DURATION`) los choques no te quitan vida. |

Los ciclistas aparecen cada 1,2 a 2,5 segundos. Cada vez que aparece uno, hay un 60 % de posibilidades de que salga una moneda (`COIN_CHANCE`), un 15 % de que salga un corazón (`HEART_CHANCE`) y un 8 % de que salga un escudo (`SHIELD_CHANCE`).

## Récord

La mejor puntuación se guarda en el navegador con la clave `juego-three-record`, usando `localStorgae`. Se muestra en el marcador como **Récord**. Si el navegador bloquea `localStorage`, el juego sigue funcionando, pero el récord no se guarda.

## Pantallas

1. **Inicio:** título del juego y botones para empezar, ver cómo juegar o ver las mejores puntuaciones.
2. **Cómo jugar:** explicación de los controles y del objetivo.
3. **Mejores puntuaciones:** tabla de ranking. Por ahora muestra datos de ejemplo.
4. **Juego:** la partida en sí, con el marcador (velocidad, vidas, puntuación, monedas y récord).

La pantalla que se muestra la decide `App.vue` con una variable llamada `pantalla`.

## Estructura del proyecto

```
src/
├── App.vue                  Decide qué pantalla se muestra
├── main.js                  Arranca la aplicación Vue
├── style.css                Estilos globales
├── components/
│   └── GameScene.vue        Escena 3D, físicas, colisiones y marcador
├── composables/
│   └── useRecords.js        Lee y guarda el récord en localStorage
├── game/
│   └── constants.js         Valores del juego (velocidades, probabilidades, tiempos)
├── views/
│   ├── inicialView.vue      Pantalla de inicio
│   ├── comoJugarView.vue    Pantalla de cómo jugar
│   └── rankingView.vue      Pantalla de mejores puntuaciones
└── assets/                  Imágenes e iconos
```

## Próximos pasos

- Guarda el ranking con el nombre del jugador (top 10).
- Añadir más power-ups, como imán para monedas o doble puntuación, y objetos dañinos como baches o aceite.
- Sonidos y efectos.
- Modelos 3D descargados de Internet, con su autor y licencia.
## Créditos

Proyecto de la asignatura Entorno Cliente (Pol Ariño - 2 DAW)
