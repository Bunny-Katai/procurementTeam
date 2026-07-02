export type OrderStatus = 'Draft' | 'Submitted' | 'Approved' | 'PartiallyRejected' | 'Rejected'
export type ReviewStatus = 'Pending' | 'Approved' | 'Rejected'

export interface ProductCatalogItem {
  id: number
  sku: string
  name: string
  category: string
  unit: string
  currentPrice?: number | null
}

export interface PricePoint {
  date: string
  price: number
}

export interface OrderItem {
  id: number
  orderId: number
  externalProductId: number
  productNameAtOrder: string
  quantity: number
  unit: string
  capturedUnitPrice: number
  capturedPriceDateUtc: string
  reviewStatus: ReviewStatus
  reviewerComment?: string | null
}

export interface Order {
  id: number
  submittedBy: string
  submittedAtUtc: string
  status: OrderStatus
  notes?: string | null
  items: OrderItem[]
}

export interface SavedListItem {
  id: number
  savedListId: number
  externalProductId: number
  defaultQuantity: number
}

export interface SavedList {
  id: number
  name: string
  createdBy: string
  createdAtUtc: string
  items: SavedListItem[]
}

export interface PriceTrend {
  latestPrice: number
  average4Weeks: number
  average12Weeks: number
  changePercent: number
  points: PricePoint[]
}
