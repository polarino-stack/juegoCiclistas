<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'
import * as THREE from 'three'
import {
  LANE_WIDTH, PLAYER_SIZE, HITBOX, SPAWN_GAP, SPAWN_AHEAD, COIN_POINTS, COIN_CHANCE,
  CAR_MAX_SPEED, CAR_ACCELERATION, CAR_BRAKE_FORCE, CAR_ROLLING_FRICTION,
  CAR_STEER_FORCE, CAR_LATERAL_DAMPING, CAR_MAX_LATERAL_SPEED, ROAD_HALF_WIDTH
} from '../game/constants.js'
import { loadRecord, saveRecord } from '../composables/useRecords.js'

// Referencia al contenedor HTML donde se dibuja el canvas
const container = ref(null)
const gameOver = ref(false)

// Marcadores visibles en pantalla
const score = ref(0)
const coinsCollected = ref(0)
const best = ref(0)
const displaySpeed = ref(0)

// Variables de Three.js
let renderer, scene, camera, player, floor
let obstacleGeo, obstacleMat, coinGeo, coinMat
let frameId
let lastTime = 0

// Teclas pulsadas en este momento
const keys = { up: false, down: false, left: false, right: false }
// Traduce el código de cada tecla al nombre de nuestro control
const KEY_MAP = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }

// Estado del coche
let speed = 0          // velocidad hacia delante (unidades por segundo)
let lateralSpeed = 0   // velocidad hacia los lados (izquierda/derecha)

// Estado del juego
let distanceSinceSpawn = 0
let scoreValue = 0     // puntuación exacta; la pantalla muestra la parte entera
const obstacles = []
const coins = []

// ---------- Récord ----------
// (la lógica de localStorage está en useRecords.js)

// ---------- Inicialización ----------
function init() {
  lastTime = performance.now()
  best.value = loadRecord()

  scene = new THREE.Scene()
  scene.background = new THREE.Color(0x87ceeb)
  scene.fog = new THREE.Fog(0x87ceeb, 25, 80)

  camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200)

  renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(window.devicePixelRatio)
  renderer.setSize(window.innerWidth, window.innerHeight)
  container.value.appendChild(renderer.domElement)

  const sun = new THREE.DirectionalLight(0xffffff, 1)
  sun.position.set(5, 10, 5)
  scene.add(sun)
  scene.add(new THREE.AmbientLight(0xffffff, 0.5))

  // El asfalto ocupa todo el ancho que puede recorrer el coche
  floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2, 300),
    new THREE.MeshStandardMaterial({ color: 0x555555 })
  )
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)

  obstacleGeo = new THREE.BoxGeometry(PLAYER_SIZE, PLAYER_SIZE, PLAYER_SIZE)
  obstacleMat = new THREE.MeshStandardMaterial({ color: 0xff4444 })

  coinGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.1, 16)
  coinGeo.rotateX(Math.PI / 2)
  coinMat = new THREE.MeshStandardMaterial({ color: 0xffd700, emissive: 0x553300 })

  player = createCar()
  scene.add(player)

  window.addEventListener('resize', onResize)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  animate()
}

// ---------- Modelo del coche ----------
// Un coche sencillo hecho con cajas. El origen está a la altura 0.5,
// igual que los obstáculos, para que las colisiones funcionen en vertical.
function createCar() {
  const car = new THREE.Group()

  // Carrocería: una caja alargada en el eje Z
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.5, 2),
    new THREE.MeshStandardMaterial({ color: 0xe53935 })
  )
  body.position.y = 0

  // Cabina: la parte de arriba, un poco hacia atrás
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1, 0.45, 1),
    new THREE.MeshStandardMaterial({ color: 0x90caf9 })
  )
  cabin.position.set(0, 0.42, -0.1)

  car.add(body, cabin)

  // Ruedas: cilindros tumbados. Con y = -0.25 quedan apoyadas en el suelo
  const wheelGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.2, 12)
  wheelGeo.rotateZ(Math.PI / 2)
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x222222 })

  for (const [x, z] of [[-0.6, -0.7], [0.6, -0.7], [-0.6, 0.7], [0.6, 0.7]]) {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat)
    wheel.position.set(x, -0.25, z)
    car.add(wheel)
  }

  car.position.set(0, PLAYER_SIZE / 2, 0)
  return car
}

// ---------- Controles ----------
function onKeyDown(e) {
  // Con la partida terminada, solo Enter reinicia
  if (gameOver.value) {
    if (e.code === 'Enter') restart()
    return
  }

  // Si la tecla es uno de nuestros controles, la marcamos como pulsada
  const control = KEY_MAP[e.code]
  if (control) {
    keys[control] = true
    e.preventDefault() // evita que las flechas muevan la página
  }
}

function onKeyUp(e) {
  // Al soltar la tecla, la marcamos como no pulsada
  const control = KEY_MAP[e.code]
  if (control) keys[control] = false
}

// ---------- Generación de objetos ----------
function randomLane() {
  return Math.floor(Math.random() * 3) - 1 // -1, 0 o 1
}

function spawnObstacle() {
  const mesh = new THREE.Mesh(obstacleGeo, obstacleMat)
  mesh.position.set(randomLane() * LANE_WIDTH, PLAYER_SIZE / 2, player.position.z - SPAWN_AHEAD)
  scene.add(mesh)
  obstacles.push(mesh)
}

function spawnCoin() {
  const mesh = new THREE.Mesh(coinGeo, coinMat)
  mesh.position.set(randomLane() * LANE_WIDTH, 0.8, player.position.z - SPAWN_AHEAD + SPAWN_GAP / 2)
  scene.add(mesh)
  coins.push(mesh)
}

// Colisión entre dos posiciones (cajas alineadas)
function collides(a, b) {
  return (
    Math.abs(a.x - b.x) < HITBOX &&
    Math.abs(a.y - b.y) < HITBOX &&
    Math.abs(a.z - b.z) < HITBOX
  )
}

// ---------- Lógica del juego ----------
function update(dt) {
  // 1. Pedales: acelerar con ↑, frenar con ↓, o dejar que el coche se frene solo
  if (keys.up) {
    speed += CAR_ACCELERATION * dt
  } else if (keys.down) {
    speed -= CAR_BRAKE_FORCE * dt
  } else {
    speed -= CAR_ROLLING_FRICTION * dt
  }
  // Limitamos la velocidad entre 0 (parado) y la máxima
  speed = Math.min(CAR_MAX_SPEED, Math.max(0, speed))

  // 2. Volante: la fuerza de giro depende de la velocidad.
  //    Parado no giras; a máxima velocidad giras con todo.
  const steerPower = speed / CAR_MAX_SPEED // número entre 0 y 1
  if (keys.left) lateralSpeed -= CAR_STEER_FORCE * steerPower * dt
  if (keys.right) lateralSpeed += CAR_STEER_FORCE * steerPower * dt

  // 3. Inercia: si no giras, la velocidad lateral se apaga poco a poco
  if (!keys.left && !keys.right) {
    lateralSpeed *= Math.exp(-CAR_LATERAL_DAMPING * dt)
  }
  // Limitamos la velocidad lateral máxima
  lateralSpeed = Math.max(-CAR_MAX_LATERAL_SPEED, Math.min(CAR_MAX_LATERAL_SPEED, lateralSpeed))

  // 4. Movimiento: avanzamos hacia -Z y nos desplazamos a los lados
  const move = speed * dt
  player.position.z -= move
  player.position.x += lateralSpeed * dt
  scoreValue += move // la distancia recorrida da puntos

  // 5. Bordes de la carretera: si llegamos al borde, nos paramos
  if (Math.abs(player.position.x) > ROAD_HALF_WIDTH) {
    player.position.x = Math.sign(player.position.x) * ROAD_HALF_WIDTH
    lateralSpeed = 0
  }

  // 6. Inclinación visual: el coche se ladea al girar
  //    (si lo ves inclinado al revés, cambia el signo del -)
  player.rotation.z = -lateralSpeed * 0.03

  // 7. Obstáculos y monedas según la distancia recorrida
  distanceSinceSpawn += move
  if (distanceSinceSpawn >= SPAWN_GAP) {
    distanceSinceSpawn -= SPAWN_GAP
    spawnObstacle()
    if (Math.random() < COIN_CHANCE) spawnCoin()
  }

  // 8. Eliminar obstáculos que quedaron detrás del coche
  for (let i = obstacles.length - 1; i >= 0; i--) {
    if (obstacles[i].position.z > player.position.z + 5) {
      scene.remove(obstacles[i])
      obstacles.splice(i, 1)
    }
  }

  // 9. Monedas: recogerlas o eliminarlas si quedan atrás
  for (let i = coins.length - 1; i >= 0; i--) {
    const coin = coins[i]
    if (coin.position.z > player.position.z + 5) {
      scene.remove(coin)
      coins.splice(i, 1)
    } else if (collides(player.position, coin.position)) {
      scene.remove(coin)
      coins.splice(i, 1)
      coinsCollected.value++
      scoreValue += COIN_POINTS
    }
  }

  // 10. Colisión con obstáculos: fin de partida
  for (const obstacle of obstacles) {
    if (collides(player.position, obstacle.position)) {
      endGame()
      break
    }
  }

  // 11. Marcadores visibles en el HUD
  score.value = Math.floor(scoreValue)
  displaySpeed.value = Math.round(speed * 3.6) // unidades/s convertidas a "km/h" para mostrar

  // 12. La cámara sigue al coche por detrás
  camera.position.set(player.position.x * 0.5, 4, player.position.z + 8)
  camera.lookAt(player.position.x * 0.5, 0.5, player.position.z - 10)
  floor.position.set(0, 0, player.position.z - 140)
}

function endGame() {
  gameOver.value = true
  const finalScore = Math.floor(scoreValue)
  score.value = finalScore
  if (finalScore > best.value) {
    best.value = finalScore
    saveRecord(finalScore)
  }
}

function restart() {
  obstacles.forEach(o => scene.remove(o))
  obstacles.length = 0
  coins.forEach(c => scene.remove(c))
  coins.length = 0

  player.position.set(0, PLAYER_SIZE / 2, 0)
  player.rotation.z = 0
  speed = 0
  lateralSpeed = 0
  distanceSinceSpawn = 0
  scoreValue = 0
  score.value = 0
  coinsCollected.value = 0
  lastTime = performance.now()

  gameOver.value = false
}

// ---------- Bucle principal ----------
function animate() {
  frameId = requestAnimationFrame(animate)

  // Tiempo transcurrido desde el fotograma anterior, en segundos
  const now = performance.now()
  const dt = Math.min((now - lastTime) / 1000, 0.05)
  lastTime = now

  if (!gameOver.value) update(dt)
  renderer.render(scene, camera)
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
}

onMounted(init)

onBeforeUnmount(() => {
  cancelAnimationFrame(frameId)
  window.removeEventListener('resize', onResize)
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)

  obstacles.forEach(o => scene.remove(o))
  coins.forEach(c => scene.remove(c))
  obstacleGeo.dispose()
  obstacleMat.dispose()
  coinGeo.dispose()
  coinMat.dispose()

  renderer.dispose()
  renderer.domElement.remove()
})
</script>

<template>
  <div>
    <div ref="container"></div>

    <div class="hud">
      <p>Velocidad: {{ displaySpeed }} km/h</p>
      <p>Puntuación: {{ score }}</p>
      <p>Monedas: {{ coinsCollected }}</p>
      <p>Récord: {{ best }}</p>
    </div>

    <div v-if="gameOver" class="overlay">
      <h1>¡Has perdido!</h1>
      <p>Puntuación final: {{ score }}</p>
      <button @click="restart">Jugar de nuevo</button>
      <p>También puedes pulsar Enter</p>
    </div>
  </div>
</template>

<style scoped>
.hud {
  position: fixed;
  top: 1rem;
  left: 1rem;
  color: white;
  font-family: sans-serif;
  font-size: 1.2rem;
  text-shadow: 0 0 4px black;
  pointer-events: none;
}

.hud p {
  margin: 0.2rem 0;
}

.overlay {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  background: rgba(0, 0, 0, 0.6);
  color: white;
  font-family: sans-serif;
}

.overlay button {
  padding: 0.75rem 1.5rem;
  font-size: 1.1rem;
  cursor: pointer;
  border: none;
  border-radius: 8px;
  background: #00ff88;
  color: #111;
}
</style>
