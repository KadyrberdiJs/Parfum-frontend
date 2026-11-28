import type { HomeSectionType, Image, OrderStatus, Translated } from '../lib/types'

export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'CASHIER' | 'COURIER' | 'CUSTOMER'

export type AdminVariant = { id: number; ml: number; price: string; finalPrice?: string; sku: string | null; available: boolean }

export type AdminProduct = {
  id: number
  name: string
  slug: string
  brand: string | null
  description: string | null
  isActive: boolean
  categoryId: number
  category?: { id: number; name: string; slug: string }
  shopId: number
  stockMl: number
  discountPercent?: number | null
  discountStartsAt?: string | null
  discountEndsAt?: string | null
  activeDiscountPercent?: number | null
  inStock?: boolean
  images: Image[]
  variants: AdminVariant[]
  createdAt: string
}

export type StockMovement = {
  id: number
  type: 'REFILL' | 'SALE' | 'RETURN' | 'SPILLAGE' | 'CORRECTION'
  deltaMl: number
  balanceMl: number
  note: string
  createdAt: string
}

export type AdminOrder = {
  id: number
  shopId: number
  shopName: string
  userId: number | null
  status: OrderStatus
  fullName: string
  phone: string
  address: string | null
  note: string | null
  fulfillmentType: 'DELIVERY' | 'PICKUP'
  itemsTotal: string
  discountTotal?: string
  deliveryFee: string
  giftFee: string
  giftPackageName: string | null
  giftRecipient: string | null
  giftMessage: string | null
  total: string
  createdAt: string
  updatedAt: string
  items: Array<{
    id: number
    productId: number
    productName: string
    brand: string | null
    imageUrl: string | null
    sku: string | null
    ml: number
    quantity: number
    unitPrice: string
    originalUnitPrice?: string | null
    discountPercent?: number | null
    lineTotal: string
  }>
}

export type AdminCategory = { id: number; name: string; slug: string; description: string | null; parentId: number | null; children?: AdminCategory[] } & Translated<'name' | 'description'>

export type AdminCollection = {
  id: number
  name: string
  slug: string
  description: string | null
  isActive: boolean
  _count: { products: number }
  products?: Array<{ productId: number; position: number }>
} & Translated<'name' | 'description'>

export type AdminGiftPackage = { id: number; name: string; description: string | null; price: string; position: number; isActive: boolean; image: Image | null } & Translated<'name' | 'description'>

export type Shop = { id: number; name: string; slug: string; status: string }

type Target = { id: number; name: string; slug: string } | null

export type AdminHomeItem = {
  id: number
  sectionId: number
  position: number
  isActive: boolean
  eyebrow: string | null
  title: string | null
  body: string | null
  linkLabel: string | null
  linkUrl: string | null
  categoryId: number | null
  collectionId: number | null
  category: Target
  collection: Target
  image: Image | null
  secondaryImage: Image | null
} & Translated<'eyebrow' | 'title' | 'body' | 'linkLabel'>

export type AdminHomeSection = Omit<AdminHomeItem, 'sectionId' | 'secondaryImage'> & { type: HomeSectionType; items: AdminHomeItem[] }

export type AdminAnnouncement = { id: number; text: string; linkUrl: string | null; position: number; isActive: boolean }

export type HomeManage = { announcements: AdminAnnouncement[]; sections: AdminHomeSection[] }
