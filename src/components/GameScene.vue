<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'
import * as THREE from 'three'

const container = ref(null)

// Constantes del juego
const LANE_WIDTH = 2
const PLAYER_SIZE = 1
const BASE_SPEED = 12          // velocidad inicial (unidades/segundo)
const MAX_SPEED = 30           // velocidad máxima
const SPEED_UP = 0.3           // cuánto aumenta la velocidad cada segundo
const SPAWN_GAP = 8            // distancia recorrida entre obstáculos
const SPAWN_AHEAD = 60         // a qué distancia delante aparecen los obstáculos
const LANE_CHANGE_SPEED = 10
const JUMP_FORCE = 8
const GRAVITY = 20
const GROUND_Y = PLAYER_SIZE / 2

// Variables de Three.js
let renderer, scene, camera, player, floor
let obstacleGeo, obstacleMat
let frameId
let lastTime = 0

// Estado del personaje
let lane = 0          // -1 izquierda, 0 centro, 1 derecha
let velocityY = 0
let onGround = true

// Estado del juego
let speed = BASE_SPEED
let gameTime = 0
let distanceSinceSpawn = 0
const obstacles = []

function init() {
  lastTime = performance.now()

  // Escena, fondo y niebla
  scene = new THREE.Scene()
  scene.background = new THREE.Color(0x87ceeb)
  scene.fog = new THREE.Fog(0x87ceeb, 25, 80)

  // Cámara
  camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200)

  // Renderer
  renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(window.devicePixelRatio)
  renderer.setSize(window.innerWidth, window.innerHeight)
  container.value.appendChild(renderer.domElement)

  // Luces
  const sun = new THREE.DirectionalLight(0xffffff, 1)
  sun.position.set(5, 10, 5)
  scene.add(sun)
  scene.add(new THREE.AmbientLight(0xffffff, 0.5))

  // Suelo
  floor = new THREE.Mesh(
    new THREE.PlaneGeometry(LANE_WIDTH * 3, 300),
    new THREE.MeshStandardMaterial({ color: 0x555555 })
  )
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)

  // Material y geometría compartidos por todos los obstáculos
  obstacleGeo = new THREE.BoxGeometry(PLAYER_SIZE, PLAYER_SIZE, PLAYER_SIZE)
  obstacleMat = new THREE.MeshStandardMaterial({ color: 0xff4444 })

  // Personaje (de momento, un cubo)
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

function onKeyDown(e) {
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

function spawnObstacle() {
  const laneIndex = Math.floor(Math.random() * 3) - 1 // -1, 0 o 1
  const mesh = new THREE.Mesh(obstacleGeo, obstacleMat)
  mesh.position.set(laneIndex * LANE_WIDTH, PLAYER_SIZE / 2, player.position.z - SPAWN_AHEAD)
  scene.add(mesh)
  obstacles.push(mesh)
}

function update(dt) {
  // 1. Velocidad: aumenta con el tiempo de partida
  gameTime += dt
  speed = Math.min(MAX_SPEED, BASE_SPEED + gameTime * SPEED_UP)

  // 2. Avance automático hacia -Z
  const move = speed * dt
  player.position.z -= move

  // 3. Obstáculos según distancia recorrida (no por tiempo),
  //    así cuando la velocidad sube aparecen más seguidos
  distanceSinceSpawn += move
  if (distanceSinceSpawn >= SPAWN_GAP) {
    distanceSinceSpawn -= SPAWN_GAP
    spawnObstacle()
  }

  // 4. Eliminar obstáculos que ya quedaron detrás del personaje
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const obstacle = obstacles[i]
    if (obstacle.position.z > player.position.z + 5) {
      scene.remove(obstacle)
      obstacles.splice(i, 1)
    }
  }

  // 5. Movimiento lateral suave hacia el carril objetivo
  const targetX = lane * LANE_WIDTH
  player.position.x += (targetX - player.position.x) * Math.min(1, LANE_CHANGE_SPEED * dt)

  // 6. Salto con gravedad
  velocityY -= GRAVITY * dt
  player.position.y += velocityY * dt
  if (player.position.y <= GROUND_Y) {
    player.position.y = GROUND_Y
    velocityY = 0
    onGround = true
  }

  // 7. Suelo y cámara siguen al personaje
  floor.position.set(0, 0, player.position.z - 140)
  camera.position.set(player.position.x * 0.5, 4, player.position.z + 8)
  camera.lookAt(player.position.x * 0.5, 0.5, player.position.z - 10)
}

function animate() {
  frameId = requestAnimationFrame(animate)

  const now = performance.now()
  const dt = Math.min((now - lastTime) / 1000, 0.05)
  lastTime = now

  update(dt)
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
  obstacles.length = 0
  obstacleGeo.dispose()
  obstacleMat.dispose()

  renderer.dispose()
  renderer.domElement.remove()
})
</script>

<template>
  <div ref="container"></div>
</template>
