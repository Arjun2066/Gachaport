import { EFFECT_CONFIG } from './effectConfig'
import { publicAsset } from '../publicAsset'
import baizhiAvatar from '../../assets/characters/Baizhi_Sticker_Slice_of_Life_01_08.webp'

const imageSources = () => {
  const loot = EFFECT_CONFIG.loot.items
    .filter(item => item.enabled)
    .flatMap(item => [publicAsset(`assets/loot/${item.asset}-96.png`), publicAsset(`assets/loot/${item.asset}-192.png`)])
  return [...new Set([
    publicAsset('assets/characters/lobby_2.jpg'),
    baizhiAvatar,
    ...loot,
    publicAsset('assets/gems/astrite-256.webp'),
    EFFECT_CONFIG.creditsIcon.source96,
    EFFECT_CONFIG.creditsIcon.source192,
    publicAsset('assets/characters/arjun-portrait-320.webp'),
    publicAsset('assets/characters/arjun-portrait-640.webp'),
  ])]
}

const fontRequests = [
  '400 16px Inter', '500 16px Inter', '600 16px Inter', '700 16px Inter',
  '400 12px "JetBrains Mono"', '500 12px "JetBrains Mono"', '600 12px "JetBrains Mono"',
  '500 24px "Space Grotesk"', '600 24px "Space Grotesk"',
  '800 24px Orbitron',
  '600 12px Orbitron',
]

function loadImage(src: string) {
  return new Promise<void>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve()
    image.onerror = () => reject(new Error(`Image failed to preload: ${src}`))
    image.src = src
    if (image.complete && image.naturalWidth > 0) resolve()
  })
}

export async function preloadLobbyAssets(onProgress: (progress: number) => void) {
  const requests = [
    ...imageSources().map(src => loadImage(src)),
    ...fontRequests.map(font => document.fonts.load(font).then(() => undefined)),
  ]
  let completed = 0
  const settle = async (request: Promise<unknown>) => {
    try { await request } catch (error) { console.error('Lobby asset preload failed:', error) }
    completed += 1
    onProgress(Math.round(completed / requests.length * 100))
  }
  await Promise.all(requests.map(settle))
}
