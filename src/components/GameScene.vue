<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'
import * as THREE from 'three'

const container = ref(null)

// Constantes del juego
const LANE_WIDTH = 2
const PLAYER_SIZE = 1
const RUN_SPEED = 12          // unidades por segundo hacia -Z
const LANE_CHANGE_SPEED = 10  // suavizado del cambio de carril
const JUMP_FORCE = 8
const GRAVITY = 20
const GROUND_Y = PLAYER_SIZE / 2

// Variables de Three.js
let renderer, scene, camera, player, floor
let frameId
let lastTime = 0

// Estado del personaje
let lane = 0          // -1 izquierda, 0 centro, 1 derecha
let velocityY = 0
let onGround = true

function init() {
  lastTime = performance.now()

  // Escena, fondo y niebla
  scene = new THREE.Scene()
  scene.background = new THREE.Color(0x87ceeb)
  scene.fog = new THREE.Fog(0x87ceeb, 20, 60)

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

  // Suelo (se mueve con el personaje para que parezca infinito)
  floor = new THREE.Mesh(
    new THREE.PlaneGeometry(LANE_WIDTH * 3, 300),
    new THREE.MeshStandardMaterial({ color: 0x555555 })
  )
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)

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

  // Evita que las teclas desplacen la página
  if (['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault()
  }
}

function update(dt) {
  // 1. Avance automático hacia -Z
  player.position.z -= RUN_SPEED * dt

  // 2. Movimiento lateral suave hacia el carril objetivo
  const targetX = lane * LANE_WIDTH
  player.position.x += (targetX - player.position.x) * Math.min(1, LANE_CHANGE_SPEED * dt)

  // 3. Salto con gravedad
  velocityY -= GRAVITY * dt
  player.position.y += velocityY * dt
  if (player.position.y <= GROUND_Y) {
    player.position.y = GROUND_Y
    velocityY = 0
    onGround = true
  }

  // 4. El suelo y la cámara siguen al personaje
  floor.position.set(0, 0, player.position.z - 140)
  camera.position.set(player.position.x * 0.5, 4, player.position.z + 8)
  camera.lookAt(player.position.x * 0.5, 0.5, player.position.z - 10)
}

function animate() {
  frameId = requestAnimationFrame(animate)

  // Tiempo transcurrido desde el fotograma anterior, en segundos
  const now = performance.now()
  const dt = Math.min((now - lastTime) / 1000, 0.05) // limita el salto si la ventana se bloquea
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
  renderer.dispose()
  renderer.domElement.remove()
})
</script>

<template>
  <div ref="container"></div>
</template>
