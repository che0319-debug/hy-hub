// 前端地標 id 與後端 life-log / wishlist location 的對照。
import { inferLandmark, resolveLandmarkId } from './landmarks.mjs'

export const LANDMARK_TO_LOCATION = {
  home: 'home',
  lab: 'tech_park',
  care: 'wellness',
  gym: 'gym',
  cafe: 'cafe',
  park: 'lake',
  dojo: 'city_hall',
  finance: 'finance',
  biz: 'biz',
  hall: 'city_hall',
}

export const LOCATION_TO_LANDMARK = {
  home: 'home',
  tech_park: 'lab',
  wellness: 'care',
  gym: 'gym',
  cafe: 'cafe',
  lake: 'park',
  finance: 'finance',
  biz: 'biz',
  city_hall: 'hall',
}

export const API_BOT_FROM_CITY = {
  p950157: '950157',
  hy: 'hy',
  xiaoyin: 'xiaoyin',
  sam: 'sam',
  wade: 'wade',
  vita: 'vita',
  ale: 'ale',
  emma: 'emma',
  buffett: 'buffett',
  jianxin: 'jianxin',
  nana: 'nana',
  user: 'user',
}

export const CITY_BOT_FROM_API = {
  '950157': 'p950157',
  hy: 'hy',
  xiaoyin: 'xiaoyin',
  sam: 'sam',
  wade: 'wade',
  vita: 'vita',
  ale: 'ale',
  emma: 'emma',
  buffett: 'buffett',
  jianxin: 'jianxin',
  nana: 'nana',
  user: 'hy',
}

export function locationOfLandmark(landmarkId) {
  const id = resolveLandmarkId(landmarkId)
  return LANDMARK_TO_LOCATION[id] || 'city_hall'
}

export function landmarkOfLocation(location) {
  return LOCATION_TO_LANDMARK[location] || 'hall'
}

export function apiBotId(botId) {
  return API_BOT_FROM_CITY[botId] || botId || 'user'
}

export function cityBotId(botId) {
  return CITY_BOT_FROM_API[botId] || botId || 'hy'
}

export function domainOfLandmark(landmarkId) {
  const id = resolveLandmarkId(landmarkId)
  if (id === 'lab') return 'work'
  if (id === 'home') return 'family'
  if (id === 'biz') return 'side'
  return 'personal'
}

export function clipTitle(text, max = 15) {
  return String(text || '').trim().slice(0, max)
}

export function clipNote(text, max = 60) {
  return String(text || '').trim().slice(0, max)
}

export function inferWishLocation(title, landmark) {
  return locationOfLandmark(landmark || inferLandmark(title))
}
