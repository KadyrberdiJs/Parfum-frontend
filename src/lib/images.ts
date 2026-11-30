import type { Image } from './types'

// The smaller versions appear a few seconds after upload, and older external images never get them.
export const cardSrc = (image: Image) => image.cardUrl ?? image.url
export const detailSrc = (image: Image) => image.detailUrl ?? image.url

// For full-width banners: phones download the 1200px version, large screens the 1920px original.
export function bannerSrcSet(image: Image) {
  if (!image.detailUrl) return undefined
  return `${image.detailUrl} 1200w, ${image.url} 1920w`
}
