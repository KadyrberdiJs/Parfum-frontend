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
  type: 'REFILL' | 'SALE' | 'RETURN' | 'SPILLAGE' | 'CORRECTION' | 'PURCHASE' | 'SUPPLIER_RETURN'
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

// ───────────── Accounting (money is a string with 2 decimals, e.g. "850.00")

export type Supplier = {
  id: number
  shopId: number
  name: string
  phone: string | null
  address: string | null
  note: string | null
  isActive: boolean
  // Negative: we owe the supplier. Positive: the supplier owes us.
  balance: string
}

export type InvoiceStatus = 'DRAFT' | 'POSTED' | 'CANCELLED'

export type Invoice = {
  id: number
  shopId: number
  code: string
  status: InvoiceStatus
  supplier: { id: number; name: string }
  note: string | null
  goodsTotal: string
  expensesTotal: string
  total: string
  postedAt: string | null
  cancelledAt: string | null
  createdAt: string
  items: Array<{
    id: number
    product: { id: number; name: string; brand: string | null }
    quantityMl: number
    pricePerMl: string
    amount: string
    expenseShare: string
    landedPricePerMl: string
  }>
  expenses: Array<{ id: number; name: string; amount: string }>
}

export type Dues = { total: string; returned: string; paid: string; refunded: string; owed: string }

export type UnpaidInvoice = Dues & { id: number; code: string; postedAt: string | null }

export type CashRegisterType = 'CASH' | 'CARD'

export type CashRegister = { id: number; shopId: number; name: string; type: CashRegisterType; isActive: boolean; balance: string }

export type LedgerSource = 'INVOICE' | 'RETURN' | 'PAYMENT' | 'EXPENSE' | 'REGISTER_OPENING'

export type JournalRow = { id: number; source: LedgerSource; sourceId: number; amount: string; balanceAfter: string; note: string | null; createdAt: string }

export type Statement = {
  openingBalance: string
  closingBalance: string
  rows: Array<{ id: number; source: LedgerSource; sourceId: number; documentCode: string | null; amount: string; balanceAfter: string; createdAt: string }>
}

export type Payment = {
  id: number
  shopId: number
  direction: 'IN' | 'OUT'
  cashRegisterId: number
  amount: string
  orderId: number | null
  invoiceId: number | null
  returnId: number | null
  note: string | null
  createdAt: string
  voidedAt: string | null
  voidReason: string | null
}

export type ExpenseCategory = { id: number; shopId: number; name: string; nameTk: string | null; nameRu: string | null; isActive: boolean }

export type Expense = {
  id: number
  shopId: number
  cashRegisterId: number
  categoryId: number
  amount: string
  note: string | null
  createdAt: string
  voidedAt: string | null
  voidReason: string | null
}

export type ReturnReason = 'DEFECT' | 'NOT_FIT' | 'OUR_MISTAKE' | 'OTHER'

export type ProductReturn = {
  id: number
  shopId: number
  code: string
  kind: 'CUSTOMER' | 'SUPPLIER'
  orderId: number | null
  invoiceId: number | null
  reason: ReturnReason
  status: 'POSTED' | 'CANCELLED'
  total: string
  note: string | null
  createdAt: string
  cancelledAt: string | null
  items: Array<{ id: number; product: { id: number; name: string }; orderItemId: number | null; invoiceItemId: number | null; quantity: number; quantityMl: number; amount: string; restock: boolean }>
  refunds: Array<{ id: number; cashRegisterId: number; direction: 'IN' | 'OUT'; amount: string; createdAt: string }>
}

export type ReturnableLine = {
  lineId: number
  productId: number
  productName: string
  quantity: number
  returnedQuantity: number
  returnableQuantity: number
  lineAmount: string
  returnedAmount: string
}

export type StockCostRow = { id: number; name: string; brand: string | null; shopId: number; stockMl: number; quantityMl: number; value: string; averageCostPerMl: string }

export type StockCostMove = {
  id: number
  source: 'OPENING' | 'INVOICE' | 'ORDER' | 'RETURN' | 'ADJUSTMENT' | 'REVALUE'
  sourceId: number
  quantityMl: number
  value: string
  isVoid: boolean
  createdAt: string
  quantityAfterMl: number
  valueAfter: string
}

export type SupplierBalance = { id: number; name: string; phone: string | null; balance: string }

export type CustomerDebt = { phone: string; fullName: string; owed: string; orderIds: number[] }
