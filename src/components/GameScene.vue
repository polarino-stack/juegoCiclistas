<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'
import * as THREE from 'three'

const container = ref(null)
const gameOver = ref(false)

// Marcadores que se muestran en pantalla
const score = ref(0)
const coinsCollected = ref(0)
const best = ref(0)

// Constantes del juego
const LANE_WIDTH = 2
const PLAYER_SIZE = 1
const HITBOX = PLAYER_SIZE * 0.8
const BASE_SPEED = 12
const MAX_SPEED = 30
const SPEED_UP = 0.3
const SPAWN_GAP = 8
const SPAWN_AHEAD = 60
const LANE_CHANGE_SPEED = 10
const JUMP_FORCE = 8
const GRAVITY = 20
const GROUND_Y = PLAYER_SIZE / 2
const COIN_POINTS = 10
const COIN_CHANCE = 0.6        // probabilidad de que aparezca una moneda en cada tanda
const RECORD_KEY = 'juego-three-record'

// Variables de Three.js
let renderer, scene, camera, player, floor
let obstacleGeo, obstacleMat, coinGeo, coinMat
let frameId
let lastTime = 0

// Estado del personaje
let lane = 0
let velocityY = 0
let onGround = true

// Estado del juego
let speed = BASE_SPEED
let gameTime = 0
let distanceSinceSpawn = 0
let scoreValue = 0             // puntuación exacta (la pantalla muestra la parte entera)
const obstacles = []
const coins = []

// ---------- Récord (localStorage) ----------
function loadRecord() {
  try {
    return Number(localStorage.getItem(RECORD_KEY)) || 0
  } catch {
    return 0
  }
}

function saveRecord(value) {
  try {
    localStorage.setItem(RECORD_KEY, String(value))
  } catch {
    // Si el navegador bloquea localStorage, simplemente no se guarda
  }
}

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

  floor = new THREE.Mesh(
    new THREE.PlaneGeometry(LANE_WIDTH * 3, 300),
    new THREE.MeshStandardMaterial({ color: 0x555555 })
  )
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)

  obstacleGeo = new THREE.BoxGeometry(PLAYER_SIZE, PLAYER_SIZE, PLAYER_SIZE)
  obstacleMat = new THREE.MeshStandardMaterial({ color: 0xff4444 })

  // Moneda: disco amarillo que mira hacia la cámara
  coinGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.1, 16)
  coinGeo.rotateX(Math.PI / 2)
  coinMat = new THREE.MeshStandardMaterial({ color: 0xffd700, emissive: 0x553300 })

  player = new THREE.Mesh(
    new THREE.BoxGeometry(PLAYER_SIZE, PLAYER_SIZE, PLAYER_SIZE),
    new THREE.MeshStandardMaterial({ color: 0x00ff88 })
  )
  player.position.set(0, GROUND_Y, 0)
  scene.add(player)

  window.addEventListener('resize', onResize)
  window.addEventListener('keydown', onKeyDown)
  animate()
}

// ---------- Controles ----------
function onKeyDown(e) {
  if (gameOver.value) {
    if (e.code === 'Enter') restart()
    return
  }

  if (e.code === 'ArrowLeft') {
    lane = Math.max(-1, lane - 1)
  } else if (e.code === 'ArrowRight') {
    lane = Math.min(1, lane + 1)
  } else if (e.code === 'Space' && onGround) {
    velocityY = JUMP_FORCE
    onGround = false
  }

  if (['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault()
  }
}

// ---------- Generación de objetos ----------
function randomLane() {
  return Math.floor(Math.random() * 3) - 1
}

function spawnObstacle() {
  const mesh = new THREE.Mesh(obstacleGeo, obstacleMat)
  mesh.position.set(randomLane() * LANE_WIDTH, PLAYER_SIZE / 2, player.position.z - SPAWN_AHEAD)
  scene.add(mesh)
  obstacles.push(mesh)
}

function spawnCoin() {
  const mesh = new THREE.Mesh(coinGeo, coinMat)
  // Se coloca a mitad de la distancia entre obstáculos
  mesh.position.set(randomLane() * LANE_WIDTH, 0.8, player.position.z - SPAWN_AHEAD + SPAWN_GAP / 2)
  scene.add(mesh)
  coins.push(mesh)
}

// Colisión entre dos posiciones (AABB)
function collides(a, b) {
  return (
    Math.abs(a.x - b.x) < HITBOX &&
    Math.abs(a.y - b.y) < HITBOX &&
    Math.abs(a.z - b.z) < HITBOX
  )
}

// ---------- Lógica del juego ----------
function update(dt) {
  // 1. Velocidad
  gameTime += dt
  speed = Math.min(MAX_SPEED, BASE_SPEED + gameTime * SPEED_UP)

  // 2. Avance automático y puntuación por distancia (1 punto por unidad)
  const move = speed * dt
  player.position.z -= move
  scoreValue += move

  // 3. Generación por distancia: obstáculos y, a veces, monedas
  distanceSinceSpawn += move
  if (distanceSinceSpawn >= SPAWN_GAP) {
    distanceSinceSpawn -= SPAWN_GAP
    spawnObstacle()
    if (Math.random() < COIN_CHANCE) spawnCoin()
  }

  // 4. Eliminar obstáculos que quedaron detrás
  for (let i = obstacles.length - 1; i >= 0; i--) {
    if (obstacles[i].position.z > player.position.z + 5) {
      scene.remove(obstacles[i])
      obstacles.splice(i, 1)
    }
  }

  // 5. Monedas: recogerlas o eliminarlas si quedan atrás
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

  // 6. Movimiento lateral
  const targetX = lane * LANE_WIDTH
  player.position.x += (targetX - player.position.x) * Math.min(1, LANE_CHANGE_SPEED * dt)

  // 7. Salto con gravedad
  velocityY -= GRAVITY * dt
  player.position.y += velocityY * dt
  if (player.position.y <= GROUND_Y) {
    player.position.y = GROUND_Y
    velocityY = 0
    onGround = true
  }

  // 8. Colisión con obstáculos: fin de partida
  for (const obstacle of obstacles) {
    if (collides(player.position, obstacle.position)) {
      endGame()
      break
    }
  }

  // 9. Actualizar la puntuación visible
  score.value = Math.floor(scoreValue)

  // 10. Suelo y cámara
  floor.position.set(0, 0, player.position.z - 140)
  camera.position.set(player.position.x * 0.5, 4, player.position.z + 8)
  camera.lookAt(player.position.x * 0.5, 0.5, player.position.z - 10)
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

  player.position.set(0, GROUND_Y, 0)
  lane = 0
  velocityY = 0
  onGround = true

  speed = BASE_SPEED
  gameTime = 0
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
