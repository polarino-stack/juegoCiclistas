<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'
import * as THREE from 'three'

const container = ref(null)

const LANE_WIDTH = 2
const PLAYER_SIZE = 1

let renderer, scene, camera, player
let frameId

function init() {
  // Escena, fondo y niebla
  scene = new THREE.Scene()
  scene.background = new THREE.Color(0x87ceeb)
  scene.fog = new THREE.Fog(0x87ceeb, 20, 60)

  // Cámara detrás del personaje, mirando hacia el eje -Z
  camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200)
  camera.position.set(0, 4, 8)
  camera.lookAt(0, 0.5, -10)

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
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(LANE_WIDTH * 3, 300),
    new THREE.MeshStandardMaterial({ color: 0x555555 })
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.z = -140
  scene.add(floor)

  // Personaje (de momento, un cubo)
  player = new THREE.Mesh(
    new THREE.BoxGeometry(PLAYER_SIZE, PLAYER_SIZE, PLAYER_SIZE),
    new THREE.MeshStandardMaterial({ color: 0x00ff88 })
  )
  player.position.set(0, PLAYER_SIZE / 2, 0)
  scene.add(player)

  window.addEventListener('resize', onResize)
  animate()
}

function animate() {
  frameId = requestAnimationFrame(animate)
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
  renderer.dispose()
  renderer.domElement.remove()
})
</script>

<template>
  <div ref="container"></div>
</template>
