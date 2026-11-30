// Shapes returned by the NestJS API. Money arrives as decimal strings ("360.00").

export type Image = { id: number; url: string; detailUrl: string | null; cardUrl: string | null }

// Turkmen and Russian versions of text fields (nameTk, nameRu…). The plain field is the English text,
// shown when a translation is empty; read them through useI18n().tr(item, 'name'). Perfume products
// are not translated: their names and descriptions are shown as entered.
export type Translated<K extends string> = { [P in `${K}Tk` | `${K}Ru`]?: string | null }

export type Category = {
  id: number
  name: string
  slug: string
  description?: string | null
  children?: Category[]
} & Translated<'name' | 'description'>

export type Collection = {
  id: number
  name: string
  slug: string
  description: string | null
  _count?: { products: number }
} & Translated<'name' | 'description'>

export type Variant = {
  id: number
  ml: number
  price: string
  finalPrice?: string
  sku: string | null
  available: boolean
  maxQuantity: number
}

export type Product = {
  id: number
  name: string
  slug: string
  brand: string | null
  description: string | null
  stockMl: number
  discountPercent?: number | null
  discountStartsAt?: string | null
  discountEndsAt?: string | null
  activeDiscountPercent?: number | null
  inStock?: boolean
  category?: Category
  images: Image[]
  variants: Variant[]
}

export type GiftPackage = {
  id: number
  name: string
  description: string | null
  price: string
  image: Image | null
} & Translated<'name' | 'description'>

export type LinkTarget = { id: number; name: string; slug: string } & Translated<'name'>

export type HomeItem = {
  id: number
  eyebrow: string | null
  title: string | null
  body: string | null
  linkLabel: string | null
  linkUrl: string | null
  category: LinkTarget | null
  collection: LinkTarget | null
  image: Image | null
  secondaryImage: Image | null
  products?: Product[]
} & Translated<'eyebrow' | 'title' | 'body' | 'linkLabel'>

export type HomeSectionType =
  | 'HERO'
  | 'PRODUCT_TABS'
  | 'TILES'
  | 'FEATURED'
  | 'EDITORIAL'
  | 'GIFTS'
  | 'SERVICES'

export type HomeSection = {
  id: number
  type: HomeSectionType
  eyebrow: string | null
  title: string | null
  body: string | null
  linkLabel: string | null
  linkUrl: string | null
  category: LinkTarget | null
  collection: LinkTarget | null
  image: Image | null
  items: HomeItem[]
  products: Product[]
} & Translated<'eyebrow' | 'title' | 'body' | 'linkLabel'>

export type Announcement = { id: number; text: string; linkUrl: string | null } & Translated<'text'>

export type HomePage = {
  announcements: Announcement[]
  sections: HomeSection[]
  giftPackages: GiftPackage[]
}

export type CartLine = {
  id: number
  variantId: number
  productId: number
  productName: string
  productSlug: string
  brand: string | null
  imageUrl: string | null
  ml: number
  quantity: number
  unitPrice: string
  originalUnitPrice?: string
  discountPercent?: number | null
  lineTotal: string
  originalLineTotal?: string
  remainingToAddMl: number
  available: boolean
}

export type Cart = {
  id: number | null
  items: CartLine[]
  originalTotal?: string
  discountTotal?: string
  total: string
  hasAvailabilityIssues: boolean
}

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED'

export type Order = {
  id: number
  status: OrderStatus
  fullName: string
  phone: string
  address: string | null
  note?: string | null
  fulfillmentType: 'DELIVERY' | 'PICKUP'
  itemsTotal: string
  discountTotal?: string
  deliveryFee: string
  giftPackageId: number | null
  giftFee: string
  giftPackageName: string | null
  giftRecipient: string | null
  giftMessage: string | null
  total: string
  createdAt: string
  items: Array<{
    id: number
    productName: string
    brand: string | null
    imageUrl: string | null
    ml: number
    quantity: number
    unitPrice: string
    originalUnitPrice?: string | null
    discountPercent?: number | null
    lineTotal: string
  }>
} & Translated<'giftPackageName'>

export type User = {
  id: number
  username: string
  email: string | null
  fullName: string
  role: string
}
