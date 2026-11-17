import * as THREE from 'three'

// Sky / light state derived from the device clock + weather, run through a
// romantic "anime" filter: the real weather decides WHAT happens (clear, cloudy,
// rain, snow...) but never makes the scene dark, grey or heavy.
// One mutable object is shared by every world component (read in useFrame).

const col = (h: string) => new THREE.Color(h)
const sstep = THREE.MathUtils.smoothstep
const clamp = THREE.MathUtils.clamp

// keyframes by sun elevation (-1..1)
const STOPS = [
  { e: -0.3, top: col('#02040d'), bot: col('#0a1030'), sun: col('#9fb2ff'), amb: col('#4457a8'), gnd: col('#0a1020'), ambI: 0.5, sunI: 0.25 },
  { e: -0.06, top: col('#0d1236'), bot: col('#3a2a5c'), sun: col('#ff9f80'), amb: col('#6b5aa8'), gnd: col('#1a1530'), ambI: 0.5, sunI: 0.3 },
  { e: 0.04, top: col('#3a4a8f'), bot: col('#ff9d66'), sun: col('#ffae6b'), amb: col('#ffb99a'), gnd: col('#3a2a2a'), ambI: 0.6, sunI: 0.95 },
  { e: 0.25, top: col('#5b92e8'), bot: col('#ffe0b5'), sun: col('#ffe6bd'), amb: col('#fff0dc'), gnd: col('#3d5a3a'), ambI: 0.8, sunI: 1.3 },
  { e: 0.6, top: col('#3b82f6'), bot: col('#c4e6ff'), sun: col('#fffaf0'), amb: col('#ffffff'), gnd: col('#4a6a3a'), ambI: 0.95, sunI: 1.7 },
]
const SUNSET = col('#ff7e8a')
const MOON = col('#9db4ff')

// dreamy pastel sky for cloudy / rainy / snowy days
const PASTEL_TOP = col('#b9a8ee') // soft lavender
const PASTEL_MID = col('#b8d4f5') // pale blue
const PASTEL_BOT = col('#ffc6da') // blush pink
// warm golden-hour tint for clear days
const WARM_SUN = col('#ffd49a')
const WARM_AMB = col('#ffe3c4')
const WARM_BOT = col('#ffd2a6')

// ---- fixed key light --------------------------------------------------------
// One shadow-casting directional light that never moves: azimuth is measured clockwise
// from north (-Z, where gallery slot 0 sits), elevation up from the horizon. Time of day
// and weather still drive its colour and intensity (sun by day, moon at night).
export const SUN_AZIMUTH_DEG = 45
export const SUN_ELEVATION_DEG = 55
const _az = THREE.MathUtils.degToRad(SUN_AZIMUTH_DEG)
const _el = THREE.MathUtils.degToRad(SUN_ELEVATION_DEG)
// unit vector pointing from the scene towards the light
export const KEY_DIR = new THREE.Vector3(
  Math.sin(_az) * Math.cos(_el),
  Math.sin(_el),
  -Math.cos(_az) * Math.cos(_el)
)

export interface Env {
  top: THREE.Color
  mid: THREE.Color
  bot: THREE.Color
  sun: THREE.Color
  amb: THREE.Color
  gnd: THREE.Color
  fog: THREE.Color
  lightColor: THREE.Color
  sunDir: THREE.Vector3
  moonDir: THREE.Vector3
  lightDir: THREE.Vector3
  ambI: number
  sunI: number
  sunLightI: number
  moonLightI: number
  lightI: number
  keyI: number
  fill: number
  grey: number
  fogDen: number
  night: number
  overcast: number
  pastel: number
  warm: number
  mote: number
  wind: number
  cloud: number
  rain: number
  snow: number
  elev: number
}

export const createEnv = (): Env => ({
  top: new THREE.Color(),
  mid: new THREE.Color(),
  bot: new THREE.Color(),
  sun: new THREE.Color(),
  amb: new THREE.Color(),
  gnd: new THREE.Color(),
  fog: new THREE.Color(),
  lightColor: new THREE.Color(),
  sunDir: new THREE.Vector3(0, 1, 0),
  moonDir: new THREE.Vector3(0, -1, 0),
  lightDir: new THREE.Vector3(0, 1, 0),
  ambI: 1,
  sunI: 1,
  sunLightI: 1,
  moonLightI: 0,
  lightI: 1,
  keyI: 1,
  fill: 1,
  grey: 0,
  fogDen: 0.007,
  night: 0,
  overcast: 0,
  pastel: 0,
  warm: 0,
  mote: 0,
  wind: 1,
  cloud: 0.1,
  rain: 0,
  snow: 0,
  elev: 1,
})

// The one env object, so components outside <World> (e.g. artwork frames) can read
// the night factor without prop drilling.
export const sharedEnv = createEnv()

// weather: { cloud, rain, snow, fog, wind(km/h), temp(°C) } (0..1 except wind / temp)
export function computeEnv(env: Env, date: Date, weather?: any): void {
  const hours = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600
  // a = 0 at 06:00 (sunrise, east), π/2 at noon, π at 18:00 (sunset, west)
  const a = ((hours - 6) / 24) * Math.PI * 2
  env.sunDir.set(Math.cos(a) * 0.9, Math.sin(a), -0.4).normalize()
  env.moonDir.set(-env.sunDir.x, -env.sunDir.y, 0.4).normalize()
  const e = env.sunDir.y
  env.elev = e

  let i = 0
  while (i < STOPS.length - 2 && e > STOPS[i + 1].e) i++
  const A = STOPS[i]
  const B = STOPS[i + 1]
  const t = clamp((e - A.e) / (B.e - A.e), 0, 1)
  env.top.copy(A.top).lerp(B.top, t)
  env.bot.copy(A.bot).lerp(B.bot, t)
  env.sun.copy(A.sun).lerp(B.sun, t)
  env.amb.copy(A.amb).lerp(B.amb, t)
  env.gnd.copy(A.gnd).lerp(B.gnd, t)
  env.ambI = A.ambI + (B.ambI - A.ambI) * t
  env.sunI = A.sunI + (B.sunI - A.sunI) * t

  // sunsets lean pink, sunrises stay golden
  const golden = Math.max(0, 1 - Math.abs(e - 0.06) / 0.22)
  if (hours > 12) env.bot.lerp(SUNSET, golden * 0.55)

  env.mid.copy(env.bot).lerp(env.top, 0.5)
  env.night = sstep(-e, -0.05, 0.2)
  const day = sstep(e, -0.04, 0.22)

  // ---- real weather -> scene parameters
  const w = weather || {}
  const cloud = w.cloud ?? 0.1
  const rain = w.rain ?? 0
  const fog = w.fog ?? 0
  // freezing air with no rain: a little glittering "diamond dust" snow
  const cold = typeof w.temp === 'number' && w.temp <= 1 && rain < 0.02
  const snow = Math.max(w.snow ?? 0, cold ? 0.25 : 0)

  // how "weathery" the sky is; clear = its opposite
  const grey = clamp(cloud * 0.8 + rain * 0.6 + fog * 0.5 + snow * 0.5, 0, 1)
  const clear = 1 - grey
  env.grey = grey

  // ---- romantic overrides
  // cloudy / rain / snow by day: lavender -> pale blue -> blush instead of grey
  const pastel = grey * day
  env.top.lerp(PASTEL_TOP, pastel * 0.85)
  env.mid.lerp(PASTEL_MID, pastel * 0.85)
  env.bot.lerp(PASTEL_BOT, pastel * 0.85)
  // clear by day: warm golden-hour light, soft glare
  const warm = clear * day
  env.sun.lerp(WARM_SUN, warm * 0.6)
  env.amb.lerp(WARM_AMB, warm * 0.5)
  env.bot.lerp(WARM_BOT, warm * 0.4)
  env.pastel = pastel
  env.warm = warm
  env.mote = clamp(1 - grey * 1.2, 0, 1) * day

  // the sky itself never hides the night: stars and moon stay readable in any weather
  const skyOver = grey * (1 - env.night * 0.9)
  env.overcast = skyOver
  env.cloud = cloud
  env.rain = rain
  env.snow = snow

  // never dark or heavy: weather only dims the light a little
  env.ambI *= 1 - grey * 0.05
  env.sunLightI = env.sunI * sstep(e, -0.06, 0.04) * (1 - grey * 0.35) * (1 - warm * 0.12)
  env.moonLightI = 0.55 * env.night * (1 - skyOver * 0.3)

  // sun by day, moon at night: both are lit from the same fixed direction, so the
  // shadows never swing around. Grass reads lightDir too, so its tree shadows match.
  env.lightDir.copy(KEY_DIR)
  if (env.sunLightI >= env.moonLightI) {
    env.lightColor.copy(env.sun)
    env.lightI = env.sunLightI
  } else {
    env.lightColor.copy(MOON)
    env.lightI = env.moonLightI
  }
  // drizzle / snow: the key light gets a little softer, the shadows fill in a little more
  env.keyI = env.lightI * (1 - rain * 0.2 - snow * 0.1)
  env.fill = 1 + grey * 0.15

  // thin, pastel haze: artworks stay crisp in every weather
  env.fog.copy(env.bot)
  env.fogDen = 0.006 + fog * 0.012 + rain * 0.002
  env.wind = clamp((w.wind ?? 10) / 12, 0.45, 2.4)
}
