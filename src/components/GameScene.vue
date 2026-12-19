<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'
import * as THREE from 'three'
import {
  LANE_WIDTH, ROAD_HALF_WIDTH, SPAWN_AHEAD,
  CAR_MAX_SPEED, CAR_ACCELERATION, CAR_BRAKE_FORCE, CAR_ROLLING_FRICTION,
  CAR_STEER_FORCE, CAR_LATERAL_DAMPING, CAR_MAX_LATERAL_SPEED,
  CYCLIST_MIN_SPEED, CYCLIST_MAX_SPEED, CYCLIST_SPAWN_MIN, CYCLIST_SPAWN_MAX,
  COIN_POINTS, COIN_CHANCE, ROAD_MARK_SPACING, ROAD_MARK_COUNT, MAX_LIVES, INVULNERABLE_TIME
} from '../game/constants.js'
import { loadRecord, saveRecord } from '../composables/useRecords.js'

// Cajas de colisión: la mitad de cada lado (x = ancho, y = alto, z = largo)
const CAR_HALF = { x: 0.6, y: 0.5, z: 1.0 }
const CYCLIST_HALF = { x: 0.4, y: 0.8, z: 0.5 }
const COIN_HALF = { x: 0.4, y: 0.4, z: 0.2 }

// Altura del origen de cada objeto (el centro de su caja)
const CAR_Y = 0.5
const CYCLIST_Y = 0.8
const COIN_Y = 0.8

// Colores posibles para la ropa de los ciclistas
const CYCLIST_COLORS = [0xf9a825, 0x43a047, 0x8e24aa, 0x1e88e5]

const container = ref(null)
const gameOver = ref(false)

// Marcadores visibles en pantalla
const score = ref(0)
const coinsCollected = ref(0)
const best = ref(0)
const displaySpeed = ref(0)
const lives = ref(MAX_LIVES)

// Variables de Three.js
let renderer, scene, camera, player, floor
let frameId
let lastTime = 0

// Rayas de los carriles
let roadMarks = []
let roadMarkGeo, roadMarkMat

// Materiales y geometrías compartidos (se crean una sola vez para no gastar memoria)
let wheelGeo, frameGeo, riderGeo, headGeo, coinGeo
let wheelMat, frameMat, skinMat, coinMat
let riderMats = []

// Teclas pulsadas en este momento
const keys = { up: false, down: false, left: false, right: false }
// Traduce el código de cada tecla a nuestro nombre de control
const KEY_MAP = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }

// Estado del coche
let speed = 0          // velocidad hacia delante
let lateralSpeed = 0   // velocidad hacia los lados

// Estado del juego
let gameTime = 0       // segundos de partida
let spawnTimer = 0     // cuenta atrás hasta el próximo ciclista
let invulnerableTimer = 0 // cuenta atrás de la invulnerabilidad tras un choque
let scoreValue = 0     // puntuación exacta; la pantalla muestra la parte entera
const cyclists = []
const coins = []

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

  // El asfalto cubre todo el ancho que puede recorrer el coche
  floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2, 300),
    new THREE.MeshStandardMaterial({ color: 0x555555 })
  )
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)

  createAssets()

  player = createCar()
  scene.add(player)

  window.addEventListener('resize', onResize)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  animate()
}

// Crea las geometrías y materiales que usan todos los ciclistas y monedas
function createAssets() {
  createRoadMarks()
  // Rueda: cilindro tumbado para que su eje quede a lo ancho de la bici
  wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.08, 12)
  wheelGeo.rotateZ(Math.PI / 2)
  wheelMat = new THREE.MeshStandardMaterial({ color: 0x222222 })

  // Cuadro: una barra larga en el eje Z
  frameGeo = new THREE.BoxGeometry(0.08, 0.08, 1.0)
  frameMat = new THREE.MeshStandardMaterial({ color: 0x444444 })

  // Cuerpo del ciclista: uno de los colores de la lista
  riderGeo = new THREE.BoxGeometry(0.4, 0.7, 0.3)
  riderMats = CYCLIST_COLORS.map(c => new THREE.MeshStandardMaterial({ color: c }))

  // Cabeza: una esfera de color piel
  headGeo = new THREE.SphereGeometry(0.18, 12, 8)
  skinMat = new THREE.MeshStandardMaterial({ color: 0xffcc99 })

  // Moneda: disco amarillo que mira hacia la cámara
  coinGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.1, 16)
  coinGeo.rotateX(Math.PI / 2)
  coinMat = new THREE.MeshStandardMaterial({ color: 0xffd700, emissive: 0x553300 })
}

//Crear las rayas blancas discontinuas entre comillas
function createRoadMarks() {
  //Cada raya es una caja plana y fina, tumbada sobre el asfalto
  roadMarkGeo = new THREE.BoxGeometry(0.15, 0.02, 3)
  roadMarkMat = new THREE.MeshStandardMaterial({color: 0xffffff})

  // Las líneas separadas los carriles: en x = -1 y x = 1 (entre -2, 0 y 2)
  const lineX = [-LANE_WIDTH / 2, LANE_WIDTH / 2]

  for (const x of lineX) {
    for (let i = 0; i < ROAD_MARK_COUNT; i++) {
      const mark = new THREE.Mesh(roadMarkGeo, roadMarkMat)
      // Cada raya queda en la misma distancia de la anterior
      mark.position.set(x, 0.01, -i * ROAD_MARK_SPACING)
      scene.add(mark)
      roadMarks.push(mark)
    }
  }
}

// Si una raya queda detrás del coche, la movemos al final de la carretera
function updateRoadMarks() {
  const total = ROAD_MARK_COUNT * ROAD_MARK_SPACING // longitud de la carretera
  for (const mark of roadMarks) {
    //Si la raya queda 10 unidades detrás del coche, la mandamos 300 unidades hacia delante
    if (mark.position.z > player.position.z + 10) {
      mark.position.z -= total
    }
  }
}

// ---------- Modelos ----------
// Coche sencillo hecho con cajas. Su origen está a altura CAR_Y
function createCar() {
  const car = new THREE.Group()

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.5, 2),
    new THREE.MeshStandardMaterial({ color: 0xe53935 })
  )

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1, 0.45, 1),
    new THREE.MeshStandardMaterial({ color: 0x90caf9 })
  )
  cabin.position.set(0, 0.42, -0.1)

  car.add(body, cabin)

  // Ruedas del coche, apoyadas en el suelo
  const carWheelGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.2, 12)
  carWheelGeo.rotateZ(Math.PI / 2)
  const carWheelMat = new THREE.MeshStandardMaterial({ color: 0x222222 })

  for (const [x, z] of [[-0.6, -0.7], [0.6, -0.7], [-0.6, 0.7], [0.6, 0.7]]) {
    const wheel = new THREE.Mesh(carWheelGeo, carWheelMat)
    wheel.position.set(x, -0.25, z)
    car.add(wheel)
  }

  car.position.set(0, CAR_Y, 0)
  return car
}

// Ciclista: bici con ruedas, cuadro, cuerpo y cabeza. Su origen está a altura CYCLIST_Y
function createCyclist() {
  const group = new THREE.Group()

  // Dos ruedas, una delante y otra detrás
  for (const z of [-0.5, 0.5]) {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat)
    wheel.position.set(0, -0.45, z)
    group.add(wheel)
  }

  // Cuadro de la bici
  const frame = new THREE.Mesh(frameGeo, frameMat)
  frame.position.set(0, -0.25, 0)

  // Cuerpo del ciclista, con un color al azar
  const rider = new THREE.Mesh(riderGeo, riderMats[Math.floor(Math.random() * riderMats.length)])
  rider.position.set(0, 0.2, 0)

  // Cabeza encima del cuerpo
  const head = new THREE.Mesh(headGeo, skinMat)
  head.position.set(0, 0.7, 0)

  group.add(frame, rider, head)

  // Cada ciclista va a su propia velocidad, aleatoria dentro del rango
  group.userData.speed = THREE.MathUtils.randFloat(CYCLIST_MIN_SPEED, CYCLIST_MAX_SPEED)
  return group
}

// ---------- Controles ----------
function onKeyDown(e) {
  // Con la partida terminada, solo Enter reinicia
  if (gameOver.value) {
    if (e.code === 'Enter') restart()
    return
  }

  const control = KEY_MAP[e.code]
  if (control) {
    keys[control] = true
    e.preventDefault() // evita que las flechas muevan la página
  }
}

function onKeyUp(e) {
  const control = KEY_MAP[e.code]
  if (control) keys[control] = false
}

// ---------- Generación de objetos ----------
function randomLane() {
  return Math.floor(Math.random() * 3) - 1 // -1, 0 o 1
}

function spawnCyclist() {
  const cyclist = createCyclist()
  cyclist.position.set(randomLane() * LANE_WIDTH, CYCLIST_Y, player.position.z - SPAWN_AHEAD)
  scene.add(cyclist)
  cyclists.push(cyclist)
}

function spawnCoin() {
  const coin = new THREE.Mesh(coinGeo, coinMat)
  coin.position.set(randomLane() * LANE_WIDTH, COIN_Y, player.position.z - SPAWN_AHEAD)
  scene.add(coin)
  coins.push(coin)
}

// Colisión entre dos cajas: se tocan si se solapan en X, Y y Z a la vez
function overlaps(a, boxA, b, boxB) {
  return (
    Math.abs(a.x - b.x) < boxA.x + boxB.x &&
    Math.abs(a.y - b.y) < boxA.y + boxB.y &&
    Math.abs(a.z - b.z) < boxA.z + boxB.z
  )
}

// ---------- Lógica del juego ----------
function update(dt) {
  gameTime += dt

  // Cuenta atrás de la invulnerabilidad y parpadeo del coche mientras durante
  invulnerableTimer = Math.max(0, invulnerableTimer - dt)
  player.visible = invulnerableTimer <= 0 || Math.floor(invulnerableTimer * 10) % 2 === 0

  // 1. Pedales
  if (keys.up) {
    speed += CAR_ACCELERATION * dt
  } else if (keys.down) {
    speed -= CAR_BRAKE_FORCE * dt
  } else {
    speed -= CAR_ROLLING_FRICTION * dt
  }
  speed = Math.min(CAR_MAX_SPEED, Math.max(0, speed))

  // 2. Volante: cuanto más rápido vas, más responde
  const steerPower = speed / CAR_MAX_SPEED
  if (keys.left) lateralSpeed -= CAR_STEER_FORCE * steerPower * dt
  if (keys.right) lateralSpeed += CAR_STEER_FORCE * steerPower * dt

  // 3. Inercia: sin volante, el giro se apaga poco a poco
  if (!keys.left && !keys.right) {
    lateralSpeed *= Math.exp(-CAR_LATERAL_DAMPING * dt)
  }
  lateralSpeed = Math.max(-CAR_MAX_LATERAL_SPEED, Math.min(CAR_MAX_LATERAL_SPEED, lateralSpeed))

  // 4. Movimiento del coche
  const move = speed * dt
  player.position.z -= move
  player.position.x += lateralSpeed * dt
  scoreValue += move

  // 5. Bordes de la carretera
  if (Math.abs(player.position.x) > ROAD_HALF_WIDTH) {
    player.position.x = Math.sign(player.position.x) * ROAD_HALF_WIDTH
    lateralSpeed = 0
  }

  // 6. Inclinación al girar
  player.rotation.z = -lateralSpeed * 0.03
  updateRoadMarks ()

  // 7. Aparición de ciclistas. Pasado un minuto, aparecen el doble de seguidos
  spawnTimer -= dt
  if (spawnTimer <= 0) {
    spawnCyclist()
    if (Math.random() < COIN_CHANCE) spawnCoin()
    const difficulty = Math.min(1, gameTime / 60) // va de 0 a 1 durante el primer minuto
    spawnTimer = THREE.MathUtils.randFloat(CYCLIST_SPAWN_MIN, CYCLIST_SPAWN_MAX) * (1 - 0.5 * difficulty)
  }

  // 8. Ciclistas: se mueven hacia -Z a su propia velocidad
  for (let i = cyclists.length - 1; i >= 0; i--) {
    const cyclist = cyclists[i]
    cyclist.position.z -= cyclist.userData.speed * dt

    if (cyclist.position.z > player.position.z + 5 || cyclist.position.z < player.position.z - 120) {
      // Lo hemos dejado atrás o está demasiado lejos delante: lo quitamos
      scene.remove(cyclist)
      cyclists.splice(i, 1)
    } else if (overlaps(player.position, CAR_HALF, cyclist.position, CYCLIST_HALF) && invulnerableTimer <= 0) {
        loseLife()
        if (gameOver.value) return // si no quedan vidas, paramos aquí
    }
  }

  // 9. Monedas: recogerlas o quitarlas si quedan atrás
  for (let i = coins.length - 1; i >= 0; i--) {
    const coin = coins[i]
    if (coin.position.z > player.position.z + 5) {
      scene.remove(coin)
      coins.splice(i, 1)
    } else if (overlaps(player.position, CAR_HALF, coin.position, COIN_HALF)) {
      scene.remove(coin)
      coins.splice(i, 1)
      coinsCollected.value++
      scoreValue += COIN_POINTS
    }
  }

  // 10. Marcadores del HUD
  score.value = Math.floor(scoreValue)
  displaySpeed.value = Math.round(speed * 3.6)

  // 11. Cámara y suelo
  // Cuanto más rápido vas, más abierto es el ángulo de la cámara
  camera.fov = 60 + (speed / CAR_MAX_SPEED) * 15
  camera.updateProjectionMatrix()
  camera.position.set(player.position.x * 0.5, 4, player.position.z + 8)
  camera.lookAt(player.position.x * 0.5, 0.5, player.position.z - 10)
  floor.position.set(0, 0, player.position.z - 140)
}

// Quitar una vida y activa la invulnerabilidad. Si no quedan vidas, termina la partida
function loseLife() {
  lives.value--
  invulnerableTimer = INVULNERABLE_TIME
  if (lives.value <= 0) endGame()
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

function clearObjects(list) {
  list.forEach(o => scene.remove(o))
  list.length = 0
}

function restart() {
  clearObjects(cyclists)
  clearObjects(coins)

  player.position.set(0, CAR_Y, 0)
  player.rotation.z = 0
  speed = 0
  lateralSpeed = 0
  gameTime = 0
  spawnTimer = 0
  scoreValue = 0
  score.value = 0
  coinsCollected.value = 0
  lastTime = performance.now()

  lives.value = MAX_LIVES
  invulnerableTimer = 0
  player.visible = true

  gameOver.value = false
}

// ---------- Bucle principal ----------
function animate() {
  frameId = requestAnimationFrame(animate)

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

  clearObjects(cyclists)
  clearObjects(coins)

  wheelGeo.dispose()
  frameGeo.dispose()
  riderGeo.dispose()
  headGeo.dispose()
  coinGeo.dispose()
  wheelMat.dispose()
  frameMat.dispose()
  skinMat.dispose()
  coinMat.dispose()
  riderMats.forEach(m => m.dispose())

  renderer.dispose()
  renderer.domElement.remove()
})
</script>

<template>
  <div>
    <div ref="container"></div>

    <div class="hud">
      <div class="speed">{{ displaySpeed }} <span>km/h</span></div>
      <div class="lives">{{ '❤️'.repeat(lives) }}</div>
      <p>Puntuación: <strong>{{ score }}</strong></p>
      <p>Monedas: <strong>{{ coinsCollected }}</strong></p>
      <p>Récord: <strong>{{ best }}</strong></p>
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
/* Panel del HUD: arriba a la izquierda, con fondo translúcido */
.hud {
  position: fixed;
  top: 1rem;
  left: 1rem;
  padding: 0.8rem 1rem;
  min-width: 180px;
  color: white;
  font-family: system-ui, sans-serif;
  background: rgba(0, 0, 0, 0.35);
  border-radius: 12px;
  backdrop-filter: blur(4px);
  pointer-events: none;
}

/* Velocidad grande, como en un cuadro de mandos */
.speed {
  font-size: 2.2rem;
  font-weight: 700;
  line-height: 1;
}

.speed span {
  font-size: 0.9rem;
  font-weight: 400;
  opacity: 0.8;
}

.lives {
  margin: 0.5rem 0;
  font-size: 1.2rem;
}

.hud p {
  margin: 0.25rem 0;
  font-size: 0.95rem;
  opacity: 0.9;
}

.hud strong {
  font-weight: 700;
}

/* Pantalla de fin de partida: aparece con un desvanecimiento suave */
.overlay {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.8rem;
  background: rgba(0, 0, 0, 0.65);
  color: white;
  font-family: system-ui, sans-serif;
  animation: fade-in 0.4s ease-out;
}

.overlay h1 {
  margin: 0;
  font-size: 3rem;
  letter-spacing: 0.05em;
}

.overlay p {
  margin: 0;
  opacity: 0.85;
}

.overlay button {
  margin-top: 1rem;
  padding: 0.8rem 2rem;
  font-size: 1.1rem;
  font-weight: 700;
  cursor: pointer;
  border: none;
  border-radius: 999px;
  background: #00ff88;
  color: #111;
  transition: transform 0.15s ease, background 0.15s ease;
}

.overlay button:hover {
  transform: scale(1.05);
  background: #33ffa3;
}

@keyframes fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
</style>
