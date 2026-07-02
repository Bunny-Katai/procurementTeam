import type { Order, ProductCatalogItem, SavedList } from '../types/models'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5109'

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  })

  if (!response.ok) {
    const message = await response.text()
    throw new Error(message || `Request failed with status ${response.status}`)
  }

  return (await response.json()) as T
}

export function getProducts(category = '') {
  const query = category ? `?category=${encodeURIComponent(category)}&pageSize=80` : '?pageSize=80'
  return request<ProductCatalogItem[]>(`/api/products${query}`)
}

export function createOrder(payload: {
  submittedBy: string
  notes?: string
  items: Array<{ productId: number; productName: string; quantity: number; unit: string }>
}) {
  return request<Order>('/api/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function getOrders() {
  return request<Order[]>('/api/orders')
}

export function getSavedLists() {
  return request<SavedList[]>('/api/savedlists')
}

export function createSavedList(payload: {
  name: string
  createdBy: string
  items: Array<{ productId: number; defaultQuantity: number }>
}) {
  return request<SavedList>('/api/savedlists', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function createOrderFromSavedList(savedListId: number, submittedBy: string) {
  return request<Order>(
    `/api/orders/from-saved-list/${savedListId}?submittedBy=${encodeURIComponent(submittedBy)}`,
    { method: 'POST' },
  )
}
