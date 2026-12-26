<script setup>
import {ref} from 'vue'
import GameScene from './components/GameScene.vue'
import InicialView from './views/inicialView.vue';
import ComoJugarView from './views/comoJugarView.vue';
import RankingView from './views/rankingView.vue'

// Pantalla actual: inicio, como-jugar, ranking o juego
const pantalla = ref('inicio')
</script>

<template>
  <InicialView
    v-if="pantalla === 'inicio'"
    @empezar="pantalla = 'juego'"
    @como-jugar="pantalla = 'como-jugar'"
    @ranking="pantalla = 'ranking'"
  />
  <ComoJugarView
    v-else-if="pantalla === 'como-jugar'"
    @jugar="pantalla = 'juego'"
    @volver="pantalla = 'inicio'"
  />
  <RankingView
    v-else-if="pantalla === 'ranking'"
    @jugar="pantalla = 'juego'"
    @volver="pantalla = 'inicio'"
  />
  <GameScene v-else />
</template>
