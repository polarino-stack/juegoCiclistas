<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'
import * as THREE from 'three'
import {
  LANE_WIDTH, ROAD_HALF_WIDTH, SPAWN_AHEAD,
  CAR_MAX_SPEED, CAR_ACCELERATION, CAR_BRAKE_FORCE, CAR_ROLLING_FRICTION,
  CAR_STEER_FORCE, CAR_LATERAL_DAMPING, CAR_MAX_LATERAL_SPEED,
  CYCLIST_MIN_SPEED, CYCLIST_MAX_SPEED, CYCLIST_SPAWN_MIN, CYCLIST_SPAWN_MAX,
  COIN_POINTS, COIN_CHANCE, ROAD_MARK_SPACING, ROAD_MARK_COUNT, MAX_LIVES, INVULNERABLE_TIME,
  HEART_CHANCE, SHIELD_CHANCE, SHIELD_DURATION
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

// Entorno visual
const RAIL_POST_SPACING = 5   // distancia entre postes del guardarraíl
const RAIL_POST_COUNT = 60    // postes por lado (60 × 5 = 300 unidades)
const TREE_SPACING = 12       // distancia entre árboles
const TREE_COUNT = 30         // árboles por lado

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

// Guardarraíles, árboles y hierba
let railPosts = []
let railBeams = []
let railPostGeo, railBeamGeo, railMat
let trees = []
let treeTrunkGeo, treeFoliageGeo, treeTrunkMat, treeFoliageMat
let grassMeshes = []
let grassGeo, grassMat

// Piezas compartidas de las bicis
let bikeTubeGeo, bikeStemGeo, bikeBarGeo, bikeSeatGeo
let bikeTorsoGeo, bikeArmGeo, bikeLegGeo
let bikeTubeMat, bikeDarkMat

// Materiales y geometrías compartidos (se crean una sola vez para no gastar memoria)
let wheelGeo, frameGeo, riderGeo, headGeo, coinGeo
let wheelMat, frameMat, skinMat, coinMat
let heartGeo, heartMat
let shieldGeo, shieldMat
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
let shieldTimer = 0 // cuenta atrás de invulnerabilidad con escudo
let scoreValue = 0     // puntuación exacta; la pantalla muestra la parte entera
const cyclists = []
const coins = []
const hearts = []
const shields = []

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
  createRails()
  createScenery()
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

  // Corazón: una esfera roja con un poco de brillo
  heartGeo = new THREE.SphereGeometry(0.3, 12, 8)
  heartMat = new THREE.MeshStandardMaterial({ color: 0xff2d55, emissive: 0x551122 })

  // Figura de diamante que así se destingue de las demas figuras
  shieldGeo = new THREE.OctahedronGeometry(0.35)
  shieldMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x004455 })

  // Piezas de la bici y del ciclista
  bikeTubeGeo = new THREE.BoxGeometry(0.06, 0.06, 0.7)
  bikeStemGeo = new THREE.BoxGeometry(0.04, 0.2, 0.04)
  bikeBarGeo = new THREE.BoxGeometry(0.5, 0.04, 0.04)
  bikeSeatGeo = new THREE.BoxGeometry(0.18, 0.05, 0.22)
  bikeTorsoGeo = new THREE.BoxGeometry(0.32, 0.5, 0.22)
  bikeArmGeo = new THREE.BoxGeometry(0.07, 0.4, 0.07)
  bikeLegGeo = new THREE.BoxGeometry(0.12, 0.45, 0.12)
  bikeTubeMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.5, roughness: 0.4 })
  bikeDarkMat = new THREE.MeshStandardMaterial({ color: 0x2c2c54 })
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

// ---------- Entorno ----------
// Guardarraíles: postes repetidos y una barra que sigue al coche
function createRails() {
  railPostGeo = new THREE.BoxGeometry(0.15, 0.8, 0.15)
  railBeamGeo = new THREE.BoxGeometry(0.1, 0.15, 300)
  railMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.6, roughness: 0.4 })

  for (const side of [-1, 1]) {
    const x = side * (ROAD_HALF_WIDTH + 0.3) // justo fuera del asfalto

    for (let i = 0; i < RAIL_POST_COUNT; i++) {
      const post = new THREE.Mesh(railPostGeo, railMat)
      post.position.set(x, 0.4, -i * RAIL_POST_SPACING)
      scene.add(post)
      railPosts.push(post)
    }

    const beam = new THREE.Mesh(railBeamGeo, railMat)
    beam.position.set(x, 0.75, 0)
    scene.add(beam)
    railBeams.push(beam)
  }
}

// Hierba a los lados de la carretera y árboles que se reciclan
function createScenery() {
  grassGeo = new THREE.PlaneGeometry(40, 300)
  grassMat = new THREE.MeshStandardMaterial({ color: 0x4caf50 })
  for (const side of [-1, 1]) {
    const grass = new THREE.Mesh(grassGeo, grassMat)
    grass.rotation.x = -Math.PI / 2
    grass.position.set(side * (ROAD_HALF_WIDTH + 20), -0.01, -140)
    scene.add(grass)
    grassMeshes.push(grass)
  }

  treeTrunkGeo = new THREE.CylinderGeometry(0.2, 0.25, 1.2, 8)
  treeFoliageGeo = new THREE.ConeGeometry(0.9, 2.2, 8)
  treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41 })
  treeFoliageMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32 })

  for (const side of [-1, 1]) {
    for (let i = 0; i < TREE_COUNT; i++) {
      const tree = new THREE.Group()
      const trunk = new THREE.Mesh(treeTrunkGeo, treeTrunkMat)
      trunk.position.y = 0.6
      const foliage = new THREE.Mesh(treeFoliageGeo, treeFoliageMat)
      foliage.position.y = 1.9
      tree.add(trunk, foliage)
      // Distancia al borde algo distinta en cada árbol, para que no parezca una fila perfecta
      const offset = THREE.MathUtils.randFloat(0, 3)
      tree.position.set(side * (ROAD_HALF_WIDTH + 4 + offset), 0, -i * TREE_SPACING)
      scene.add(tree)
      trees.push(tree)
    }
  }
}

// Recicla postes y árboles, y mueve la hierba y las barras con el coche
function updateRails() {
  const total = RAIL_POST_COUNT * RAIL_POST_SPACING
  for (const post of railPosts) {
    if (post.position.z > player.position.z + 10) post.position.z -= total
  }
  for (const beam of railBeams) {
    beam.position.z = player.position.z - 140
  }
}

function updateScenery() {
  const treeTotal = TREE_COUNT * TREE_SPACING
  for (const tree of trees) {
    if (tree.position.z > player.position.z + 10) tree.position.z -= treeTotal
  }
  for (const grass of grassMeshes) {
    grass.position.z = player.position.z - 140
  }
}

// ---------- Modelos ----------
// Coche sencillo hecho con cajas. Su origen está a altura CAR_Y
function createCar() {
  const car = new THREE.Group()

  // Carrocería principal
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe53935, metalness: 0.3, roughness: 0.4 })
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 2), bodyMat)
  car.add(body)

  // Cabina con cristales oscuros
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, metalness: 0.8, roughness: 0.1 })
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.45, 1.0), glassMat)
  cabin.position.set(0, 0.42, -0.1)
  car.add(cabin)

  // Faros delanteros (el coche va hacia -Z)
  const lightGeo = new THREE.BoxGeometry(0.3, 0.12, 0.05)
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffcc, emissive: 0xffff88 })
  for (const x of [-0.4, 0.4]) {
    const light = new THREE.Mesh(lightGeo, headMat)
    light.position.set(x, 0.05, -1.02)
    car.add(light)
  }

  // Luces traseras (hacia +Z)
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0x550000 })
  for (const x of [-0.4, 0.4]) {
    const tail = new THREE.Mesh(lightGeo, tailMat)
    tail.position.set(x, 0.05, 1.02)
    car.add(tail)
  }

  // Alerón trasero
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.3), bodyMat)
  spoiler.position.set(0, 0.3, 0.9)
  car.add(spoiler)

  // Ruedas, apoyadas en el suelo
  const wheelGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.2, 12)
  wheelGeo.rotateZ(Math.PI / 2)
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x222222 })
  for (const [x, z] of [[-0.6, -0.7], [0.6, -0.7], [-0.6, 0.7], [0.6, 0.7]]) {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat)
    wheel.position.set(x, -0.25, z)
    car.add(wheel)
  }

  car.position.set(0, CAR_Y, 0)
  return car
}

// Ciclista: bici con ruedas, cuadro, cuerpo y cabeza. Su origen está a altura CYCLIST_Y
function createCyclist() {
  const group = new THREE.Group()

  // Ruedas, delante y detrás
  for (const z of [-0.5, 0.5]) {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat)
    wheel.position.set(0, -0.45, z)
    group.add(wheel)
  }

  // Cuadro: tubo superior e inferior, potencia, manillar y sillín
  const topTube = new THREE.Mesh(bikeTubeGeo, bikeTubeMat)
  topTube.position.set(0, -0.12, -0.1)
  const downTube = new THREE.Mesh(bikeTubeGeo, bikeTubeMat)
  downTube.position.set(0, -0.3, -0.1)
  downTube.rotation.x = 0.4
  const stem = new THREE.Mesh(bikeStemGeo, bikeTubeMat)
  stem.position.set(0, -0.02, -0.42)
  const bar = new THREE.Mesh(bikeBarGeo, bikeTubeMat)
  bar.position.set(0, 0.06, -0.42)
  const seat = new THREE.Mesh(bikeSeatGeo, bikeTubeMat)
  seat.position.set(0, -0.1, 0.2)
  const seatPost = new THREE.Mesh(bikeStemGeo, bikeTubeMat)
  seatPost.position.set(0, -0.2, 0.2)
  group.add(topTube, downTube, stem, bar, seat, seatPost)

  // Ciclista: torso inclinado hacia delante, cabeza, brazos y piernas
  const torsoMat = riderMats[Math.floor(Math.random() * riderMats.length)]
  const torso = new THREE.Mesh(bikeTorsoGeo, torsoMat)
  torso.position.set(0, 0.22, -0.1)
  torso.rotation.x = 0.7
  const head = new THREE.Mesh(headGeo, skinMat)
  head.position.set(0, 0.62, -0.28)
  group.add(torso, head)

  for (const x of [-0.17, 0.17]) {
    const arm = new THREE.Mesh(bikeArmGeo, skinMat)
    arm.position.set(x, 0.12, -0.3)
    arm.rotation.x = -0.9
    const leg = new THREE.Mesh(bikeLegGeo, bikeDarkMat)
    leg.position.set(x * 0.7, -0.22, 0.05)
    leg.rotation.x = 0.4
    group.add(arm, leg)
  }

  // Velocidad propia del ciclista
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

function spawnHeart() {
  const heart = new THREE.Mesh(heartGeo, heartMat)
  heart.position.set(randomLane() * LANE_WIDTH, COIN_Y, player.position.z - SPAWN_AHEAD)
  scene.add(heart)
  hearts.push(heart)
}

// Función casi identica a la de los corazones pero para los escudos
function spawnShield() {
  const shield = new THREE.Mesh(shieldGeo, shieldMat)
  shield.position.set(randomLane() * LANE_WIDTH, COIN_Y, player.position.z - SPAWN_AHEAD)
  scene.add(shield)
  shields.push(shield)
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
  shieldTimer = Math.max(0, shieldTimer - dt)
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
  updateRails()
  updateScenery()

  // 7. Aparición de ciclistas. Pasado un minuto, aparecen el doble de seguidos
  spawnTimer -= dt
  if (spawnTimer <= 0) {
    spawnCyclist()
    if (Math.random() < COIN_CHANCE) spawnCoin()
    if (Math.random() < HEART_CHANCE) spawnHeart()
    if (Math.random() < SHIELD_CHANCE) spawnShield()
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
    } else if (overlaps(player.position, CAR_HALF, cyclist.position, CYCLIST_HALF) && invulnerableTimer <= 0 && shieldTimer <= 0) {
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

  // 9b. Corazones: suman una vida, sin pasar del máximo
  for (let i = hearts.length - 1; i >= 0; i--) {
    const heart = hearts[i]
    if (heart.position.z > player.position.z + 5) {
      // Ya quedó detrás del coche: lo quitamos
      scene.remove(heart)
      hearts.splice(i, 1)
    } else if (overlaps(player.position, CAR_HALF, heart.position, COIN_HALF)) {
      // El coche lo ha tocado: lo quitamos y sumamos una vida
      scene.remove(heart)
      hearts.splice(i, 1)
      lives.value = Math.min(MAX_LIVES, lives.value + 1)
    }
  }

  // 9c. Escudos: el coche lo recoge y queda protegido unos segundos
  for (let i = shields.length - 1; i >= 0; i--) {
    const shield = shields[i]
    if (shield.position.z > player.position.z + 5) {
      scene.remove(shield)
      shields.splice(i, 1)
    } else if (overlaps(player.position, CAR_HALF, shield.position, COIN_HALF)) {
      scene.remove(shield)
      shields.splice(i, 1)
      shieldTimer = SHIELD_DURATION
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
  clearObjects(hearts)
  clearObjects(shields)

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
  shieldTimer = 0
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

  clearObjects(hearts)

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

  railPostGeo.dispose()
  railBeamGeo.dispose()
  railMat.dispose()
  grassGeo.dispose()
  grassMat.dispose()
  treeTrunkGeo.dispose()
  treeFoliageGeo.dispose()
  treeTrunkMat.dispose()
  treeFoliageMat.dispose()
  bikeTubeGeo.dispose()
  bikeStemGeo.dispose()
  bikeBarGeo.dispose()
  bikeSeatGeo.dispose()
  bikeTorsoGeo.dispose()
  bikeArmGeo.dispose()
  bikeLegGeo.dispose()
  bikeTubeMat.dispose()
  bikeDarkMat.dispose()

  renderer.dispose()
  renderer.domElement.remove()

  heartGeo.dispose()
  heartMat.dispose()

  shieldGeo.dispose()
  shieldMat.dispose()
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
