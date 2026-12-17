const RECORD_KEY = 'juego-three-record'

export function loadRecord() {
  try {
    return Number(localStorage.getItem(RECORD_KEY)) || 0
  } catch {
    return 0
  }
}

export function saveRecord(value) {
  try {
    localStorage.setItem(RECORD_KEY, String(value))
  } catch {
    // Si el navegador bloquea localStorage, no se guarda
  }
}
