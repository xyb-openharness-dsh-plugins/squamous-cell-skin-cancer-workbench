// 版本唯一来源：根目录 VERSION。lib/client.js 顶栏 chip 与 health 接口都从这里读。
import { readFileSync } from 'node:fs'
const raw = readFileSync(new URL('../VERSION', import.meta.url), 'utf8').trim()
export const version = raw
export const versionDisplay = `v${raw}`
