// ---------- Carretera ----------
export const LANE_WIDTH = 2            // ancho de cada carril
export const ROAD_HALF_WIDTH = 4       // distancia del centro de la carretera a cada borde
export const SPAWN_AHEAD = 60          // a qué distancia delante aparecen los ciclistas

// ---------- Coche ----------
export const CAR_MAX_SPEED = 100        // velocidad máxima (unidades por segundo)
export const CAR_ACCELERATION = 6      // aceleración mientras mantienes ↑
export const CAR_BRAKE_FORCE = 6       // frenado mientras mantienes ↓
export const CAR_ROLLING_FRICTION = 5   // frenado natural cuando no pulsas nada
export const CAR_STEER_FORCE = 8       // fuerza con la que giras con ← y →
export const CAR_LATERAL_DAMPING = 4    // cuánto se estabiliza el volante al soltarlo
export const CAR_MAX_LATERAL_SPEED = 9  // velocidad lateral máxima

// ---------- Ciclistas ----------
export const CYCLIST_MIN_SPEED = 6      // velocidad mínima de un ciclista
export const CYCLIST_MAX_SPEED = 12     // velocidad máxima de un ciclista
export const CYCLIST_SPAWN_MIN = 1.2    // segundos mínimos entre un ciclista y el siguiente
export const CYCLIST_SPAWN_MAX = 2.5    // segundos máximos entre un ciclista y el siguiente

// ---------- Monedas ----------
export const COIN_POINTS = 10
export const COIN_CHANCE = 0.6          // probabilidad de que aparezca una moneda con cada ciclista

// ---------- Rayas de la carretera ----------
export const ROAD_MARK_SPACING = 10 //distancia entre una raya y la siguiente
export const ROAD_MARK_COUNT = 30 // rayas por línea (30 x 10 = 300 unidades de carretera)

// --------- Vidas --------
export const MAX_LIVES = 3 // vidas al empezar
export const INVULNERABLE_TIME = 1.5 // segundos sin recibir daño después de un choque

// -------- Corazones -------
export const HEART_CHANCE = 0.15 //probabilidad de que aparezca un corazón con cada ciclista

// Escudo: power-up que protege de un choque durante unos segundos
export const SHIELD_CHANCE = 0.08 // probabilidad de que aparezca uno en cada spawn
export const SHIELD_DURATION = 5 // segundos que dura el escudo
